// Rewrites of older Kafka, Airflow, dbt, Docker and vector-store snippets that
// no longer ran as written. They need a broker, scheduler or warehouse, so they
// have no on-page example; each was run once against the versions listed in
// its prerequisites (Kafka 3.9 broker, Airflow 3.1, dbt-duckdb 1.11,
// chromadb 1.5, Docker with PySpark 4.3).
const updatedAt = '2026-12-14T00:00:00.000Z';

export const flagshipPlatform = {
  'kafka-exactly-once-semantics-producer': {
    title: 'Kafka Exactly-Once Consume-Transform-Produce',
    description: 'Read, transform and write Kafka records in one transaction so each input is processed exactly once',
    code: `import json

from kafka import KafkaConsumer, KafkaProducer
from kafka.errors import KafkaError, ProducerFencedError
from kafka.structs import OffsetAndMetadata

GROUP_ID = "orders-enricher"

consumer = KafkaConsumer(
    "orders",
    bootstrap_servers="localhost:9092",
    group_id=GROUP_ID,
    enable_auto_commit=False,          # offsets are committed inside the transaction
    isolation_level="read_committed",  # ignore records from aborted transactions
    auto_offset_reset="earliest",
    value_deserializer=json.loads,
)
producer = KafkaProducer(
    bootstrap_servers="localhost:9092",
    transactional_id="orders-enricher-1",  # stable per instance, unique across instances
    value_serializer=lambda v: json.dumps(v).encode(),
)
producer.init_transactions()


def rewind(consumer):
    """After an abort, go back to the last committed offsets so the batch is read again."""
    for tp in consumer.assignment():
        committed = consumer.committed(tp)
        if committed is None:
            consumer.seek_to_beginning(tp)
        else:
            consumer.seek(tp, committed)


try:
    while True:
        batch = consumer.poll(timeout_ms=1000, max_records=500)
        if not batch:
            continue
        producer.begin_transaction()
        try:
            offsets = {}
            for tp, records in batch.items():
                for record in records:
                    order = record.value
                    producer.send("orders-enriched", key=record.key,
                                  value={**order, "total": order["qty"] * order["price"]})
                offsets[tp] = OffsetAndMetadata(records[-1].offset + 1, "", -1)
            # The consumed offsets commit atomically with the output records.
            producer.send_offsets_to_transaction(offsets, GROUP_ID)
            producer.commit_transaction()
        except ProducerFencedError:
            raise  # another instance now owns this transactional_id: stop
        except KafkaError:
            producer.abort_transaction()
            rewind(consumer)
finally:
    producer.close()
    consumer.close()`,
    explanation: `A transactional producer on its own only makes a group of writes atomic. Exactly-once processing needs one more step: the consumer's offsets are committed through the producer, inside the same transaction, with send_offsets_to_transaction. Either the output records and the "I have read up to here" marker both become visible, or neither does.

If anything fails mid-batch, the transaction is aborted and rewind() moves the consumer back to the last committed offsets, so the same input is read and processed again. Records written by the aborted transaction stay in the log but are skipped by any consumer that uses isolation_level="read_committed".

init_transactions() also fences off an older producer that used the same transactional_id (for example a stuck instance from a previous deploy), so two copies of the job can't both commit.`,
    prerequisites: ['kafka-python 2.2+ (earlier versions have no transaction API) or confluent-kafka 1.9+', 'Kafka brokers 2.5+'],
    gotchas: [
      'Downstream consumers must set isolation_level="read_committed". With the default (read_uncommitted) they also see records from aborted transactions.',
      'Exactly-once only covers Kafka-to-Kafka. A write to a database or an API call inside the loop is not rolled back by abort_transaction(); make those writes idempotent instead.',
      'Give every running instance its own stable transactional_id (for example derived from the pod name). Two instances sharing one fence each other off with ProducerFencedError.',
      'A batch must finish within transaction.timeout.ms (60 seconds by default) or the broker aborts it. Lower max_records if processing is slow.',
      'A record that always fails (bad data) would be retried forever. Catch per-record errors and send those records to a dead-letter topic instead of aborting the batch.',
    ],
    tags: ['kafka', 'exactly-once', 'transactions', 'kafka-python'],
    updatedAt,
  },

  'airflow-taskflow-api-modern-pattern': {
    title: 'Airflow TaskFlow API DAG (Airflow 3)',
    description: 'A daily extract-transform-load DAG written with the @dag and @task decorators',
    code: `from datetime import timedelta

import pendulum
from airflow.sdk import dag, task  # Airflow 2.x: from airflow.decorators import dag, task


@dag(
    schedule="@daily",  # \`schedule_interval\` was removed in Airflow 3
    start_date=pendulum.datetime(2025, 1, 1, tz="UTC"),
    catchup=False,
    default_args={"retries": 2, "retry_delay": timedelta(minutes=5)},
    tags=["taskflow"],
)
def orders_daily():
    @task
    def extract(ds=None) -> list[dict]:
        # \`ds\` is the run's logical date (YYYY-MM-DD), injected by Airflow.
        # Read only that day's data so re-runs and backfills stay repeatable.
        print(f"Extracting orders for {ds}")
        return [
            {"order_id": 1, "qty": 2, "price": 9.5},
            {"order_id": 2, "qty": 1, "price": 25.0},
        ]

    @task
    def transform(orders: list[dict]) -> list[dict]:
        return [{**o, "total": o["qty"] * o["price"]} for o in orders]

    @task
    def load(rows: list[dict]) -> int:
        # Write to your warehouse here; return a small summary, not the data.
        print(f"Loading {len(rows)} rows")
        return len(rows)

    @task
    def notify(loaded: int) -> None:
        print(f"orders_daily finished: {loaded} rows loaded")

    # Passing return values wires both the dependencies and the XCom hand-off.
    notify(load(transform(extract())))


orders_daily()`,
    explanation: `With TaskFlow, a task is a plain Python function and calling one task with another's return value does two things: it sets the dependency (extract runs before transform) and it passes the value between them through XCom. The last line, notify(load(transform(extract()))), is the whole pipeline.

Airflow fills in context arguments such as ds (the logical date) when a task declares them. Using it instead of datetime.now() means a re-run of Tuesday's DAG run processes Tuesday's data, which makes retries and backfills safe.

To try the DAG without a scheduler, call orders_daily().test() in a Python shell; it runs every task in-process and prints their logs.`,
    prerequisites: ['Airflow 3.0+ (for Airflow 2.4–2.10, import from airflow.decorators; the rest is the same)'],
    gotchas: [
      'Airflow 3 removed schedule_interval and timetable; passing either raises TypeError. Use schedule= (it also accepts cron strings, timedeltas and assets).',
      'Return values go through XCom, which is stored in the metadata database. Return paths, table names or small summaries, never DataFrames or large lists.',
      'Use a timezone-aware start_date (pendulum.datetime with tz). A naive datetime is read in the configured default timezone, which may not be what you expect.',
      'With catchup=True and a start_date in the past, Airflow schedules one run for every missed interval as soon as the DAG is unpaused.',
    ],
    tags: ['airflow', 'taskflow', 'dag', 'airflow-3'],
    updatedAt,
  },

  'dbt-incremental-model-template': {
    title: 'dbt Incremental Model Template',
    description: 'Process only new and changed rows on each run, without missing rows that share the last timestamp',
    code: `{{
  config(
    materialized='incremental',
    unique_key='order_id',
    on_schema_change='append_new_columns'
  )
}}

select order_id, customer_id, status, amount, updated_at
from {{ ref('stg_orders') }}

{% if is_incremental() %}
  -- >= rather than >: rows that share the newest timestamp already loaded are
  -- read again, and unique_key turns them into updates, not duplicates.
  where updated_at >= (select coalesce(max(updated_at), '1900-01-01') from {{ this }})
{% endif %}`,
    explanation: `On the first run, or with --full-refresh, dbt builds the whole table. On later runs is_incremental() is true and the where clause limits the query to rows at or after the newest updated_at already in the table.

The comparison is >= on purpose. With >, a row that arrives late with exactly the same timestamp as the last one loaded is never picked up. With >=, those boundary rows are selected again, and because unique_key is set, dbt merges them (updates the existing row) instead of inserting duplicates.

on_schema_change='append_new_columns' adds columns that appear in the source to the target table instead of failing the run.`,
    prerequisites: ['dbt-core 1.5+ with an adapter that supports unique_key (Snowflake, BigQuery, Databricks, Postgres, Redshift, DuckDB and others)'],
    gotchas: [
      'Without unique_key, >= re-inserts the boundary rows on every run. Keep the two together.',
      'Rows that arrive late with an older timestamp than the newest loaded row are still missed. If that happens in your source, look back a fixed window (for example the last 3 days) and let unique_key de-duplicate.',
      'The default incremental strategy depends on the adapter (merge on Snowflake, BigQuery and Databricks; delete+insert on Postgres and DuckDB). Set incremental_strategy explicitly if it matters.',
      'Changing the model\'s logic does not rewrite rows already loaded. Run dbt run --full-refresh -s model_name after a logic change.',
    ],
    tags: ['incremental', 'performance', 'materialization', 'merge'],
    updatedAt,
  },

  'dockerfile-docker-multi-stage-build-for-pyspark': {
    title: 'Docker Multi-stage Build for PySpark',
    description: 'A small, non-root image for a PySpark job: dependencies built in one stage, run in another',
    code: `# --- Build stage: install Python dependencies into a virtualenv ----------
# The pyspark wheel ships Spark itself, so there is no Spark tarball to fetch.
FROM python:3.12-slim-bookworm AS builder
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# --- Runtime stage: Python + a Java runtime, no build tools -------------
FROM python:3.12-slim-bookworm
# Spark 4 runs on Java 17 or 21. Copying the JRE from the official Temurin
# image avoids apt and keeps the version explicit.
COPY --from=eclipse-temurin:21-jre /opt/java/openjdk /opt/java/openjdk
COPY --from=builder /opt/venv /opt/venv
ENV JAVA_HOME=/opt/java/openjdk \\
    PATH="/opt/venv/bin:/opt/java/openjdk/bin:$PATH" \\
    PYTHONUNBUFFERED=1

RUN useradd --create-home --uid 1000 spark
WORKDIR /app
COPY --chown=spark:spark src/ ./src/
USER spark

CMD ["spark-submit", "--master", "local[*]", "src/main.py"]

# requirements.txt:  pyspark==4.3.0  (plus your own packages)
# Build: docker build -t pyspark-job .
# Run:   docker run --rm pyspark-job`,
    explanation: `The build stage creates a virtualenv and installs everything from requirements.txt into it, including pyspark, whose wheel already contains Spark and the spark-submit command. The runtime stage starts again from the same slim Python image and copies in only that virtualenv and a Java runtime, so pip caches and build tools never reach the final image.

Both stages use the same base image on purpose: a virtualenv points at the Python interpreter it was created with, so it only works when copied to an image with Python at the same path and version.

The job runs as an unprivileged user, and src/ is the only application code copied in. Changing your code only rebuilds the last layer; changing requirements.txt rebuilds the dependency layer.`,
    prerequisites: ['Docker 20.10+ (BuildKit)', 'PySpark 4.x needs Java 17 or 21; for PySpark 3.5 use eclipse-temurin:17-jre'],
    gotchas: [
      'The old openjdk images are deprecated and their tags have been removed from Docker Hub; copy a JRE from eclipse-temurin (as here) or install one with your OS package manager.',
      'Keep the Python version identical in both stages, or the copied virtualenv will not start.',
      "The pyspark wheel is about 450 MB, so the image is large (roughly 1.4 GB). For cluster deployments, the official apache/spark images or your platform's base image are usually a better starting point.",
      'local[*] uses every CPU the container can see. Limit it with docker run --cpus, or set --master local[4].',
    ],
    tags: ['docker', 'pyspark', 'multi-stage', 'spark-4'],
    updatedAt,
  },

  'python-chromadb-local-vector-store': {
    title: 'ChromaDB Local Vector Store',
    description: 'Store documents in a persistent local Chroma collection and find the most similar ones',
    code: `import chromadb

# Data is written to ./chroma and is still there on the next run.
client = chromadb.PersistentClient(path="./chroma")

collection = client.get_or_create_collection(
    name="help_articles",
    metadata={"hnsw:space": "cosine"},  # distance used for similarity search
)

# upsert = add new ids, replace existing ones; safe to re-run.
collection.upsert(
    ids=["reset-password", "change-email", "export-data"],
    documents=[
        "To reset your password, open Settings > Security and choose Reset password.",
        "You can change the email on your account from Settings > Profile.",
        "Download all of your data as a ZIP file from Settings > Privacy > Export.",
    ],
    metadatas=[{"section": "account"}, {"section": "account"}, {"section": "privacy"}],
)

results = collection.query(
    query_texts=["I forgot my password"],
    n_results=2,
    where={"section": "account"},  # optional metadata filter
)
for doc_id, distance in zip(results["ids"][0], results["distances"][0]):
    print(f"{doc_id}: {distance:.3f}")

print("stored:", collection.count())`,
    explanation: `PersistentClient stores the collection on disk, so a second run of the script finds the same data. get_or_create_collection and upsert make the script safe to run repeatedly: the collection is created once, and documents with an existing id are replaced instead of duplicated.

When you pass documents without embeddings, Chroma embeds them with its default model (all-MiniLM-L6-v2, run locally through ONNX). query embeds the question the same way and returns the nearest documents, closest first, with their distances. With cosine distance, smaller means more similar; on the sample data the password article scores about 0.31 and the email article about 0.69.

The where filter narrows the search to documents whose metadata matches before ranking them.`,
    prerequisites: ['chromadb 0.4.0+ (PersistentClient API); checked with 1.5'],
    gotchas: [
      'The old Settings(chroma_db_impl="duckdb+parquet", persist_directory=...) configuration was removed in chromadb 0.4. Use chromadb.PersistentClient(path=...).',
      'The first run downloads the default embedding model (about 80 MB) to ~/.cache/chroma. Pass embedding_function= to use OpenAI or another model, and use the same one for every add and query.',
      'The distance function is fixed when the collection is created. Changing hnsw:space later has no effect; create a new collection instead.',
      'PersistentClient is for one process. For several processes or machines, run the Chroma server and connect with chromadb.HttpClient.',
    ],
    tags: ['chromadb', 'vector-db', 'embeddings', 'rag'],
    updatedAt,
  },
};
