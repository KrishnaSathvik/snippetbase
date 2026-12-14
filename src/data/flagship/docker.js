// Rewrites of the two older Docker snippets. Both were run with Docker 29 and
// Compose v5: the model image was built, passed its health check and served
// predictions; the compose stack came up, and Postgres, Kafka, Spark and
// Airflow were each exercised. The Jupyter service was only config-checked.
const updatedAt = '2026-12-14T00:00:00.000Z';

export const flagshipDocker = {
  'dockerfile-docker-container-for-ml-model': {
    title: 'Docker Container for an ML Model API',
    description: 'Package a scikit-learn model behind a FastAPI endpoint in a small, non-root image with a working health check',
    code: `# syntax=docker/dockerfile:1
# Serve a scikit-learn model with FastAPI.
# Expects next to this file: requirements.txt, app.py, model.joblib

FROM python:3.13-slim AS builder
ENV PIP_DISABLE_PIP_VERSION_CHECK=1 PIP_NO_CACHE_DIR=1
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
COPY requirements.txt .
RUN pip install -r requirements.txt

FROM python:3.13-slim
ENV PATH="/opt/venv/bin:$PATH" \\
    PYTHONDONTWRITEBYTECODE=1 \\
    PYTHONUNBUFFERED=1
COPY --from=builder /opt/venv /opt/venv
RUN useradd --create-home --uid 1000 app
WORKDIR /app
COPY --chown=app:app app.py model.joblib ./
USER app
EXPOSE 8000

# Slim images have no curl, so check health with Python itself
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \\
  CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=2)"]

CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "2"]

# requirements.txt (pin the versions you trained with):
#   fastapi==0.168.0
#   uvicorn==0.56.0
#   scikit-learn==1.10.0
#   joblib==1.6.0
#
# app.py:
#   from contextlib import asynccontextmanager
#   import joblib
#   from fastapi import FastAPI
#   from pydantic import BaseModel
#
#   models = {}
#
#   @asynccontextmanager
#   async def lifespan(app):
#       models["clf"] = joblib.load("model.joblib")
#       yield
#
#   app = FastAPI(lifespan=lifespan)
#
#   class Features(BaseModel):
#       values: list[float]
#
#   @app.get("/health")
#   def health():
#       return {"status": "ok"}
#
#   @app.post("/predict")
#   def predict(features: Features):
#       pred = models["clf"].predict([features.values])[0]
#       return {"prediction": pred.item()}
#
# Build: docker build -t ml-model:1.0 .
# Run:   docker run --rm -p 8000:8000 ml-model:1.0
# Test:  curl -X POST localhost:8000/predict -H 'Content-Type: application/json' -d '{"values": [5.1, 3.5, 1.4, 0.2]}'`,
    explanation: `The builder stage installs the requirements into a virtualenv; the final stage copies in only that virtualenv, the app and the model file, so pip's cache and build tools stay out of the image. Both stages use the same base image because a virtualenv only works with the interpreter it was created with.

The model is loaded once, in FastAPI's lifespan handler, when each worker starts, rather than on every request. Requests are validated by a Pydantic model, and the prediction is converted from a NumPy value to a plain Python number so it can be returned as JSON.

The container runs as an unprivileged user. Its health check calls /health with Python's standard library, so Docker (and anything that reads Docker's health status) can tell when the API is actually answering.`,
    prerequisites: ['Docker 20.10+ (BuildKit)', 'Python 3.13 image; scikit-learn 1.10 needs Python 3.12+', 'A model saved with joblib.dump using the same scikit-learn version as requirements.txt'],
    gotchas: [
      'Slim Python images do not include curl, so a HEALTHCHECK that calls curl always fails and the container is reported unhealthy. Use Python, as here, or install curl.',
      'Pin scikit-learn to the version the model was trained with. Loading a pickle from a different version warns at best and can fail or behave differently.',
      'Only load joblib or pickle files you created. Unpickling runs code, so never accept model files from users.',
      'Each uvicorn worker loads its own copy of the model, so memory use grows with --workers. Size workers to the model and the container memory limit.',
      '.item() turns a NumPy scalar into a Python int or float. Without it, FastAPI cannot serialise the prediction.',
    ],
    tags: ['docker', 'fastapi', 'scikit-learn', 'deployment', 'ml-serving'],
    updatedAt,
  },

  'dockerfile-docker-compose-for-local-data-stack': {
    title: 'Docker Compose for a Local Data Stack',
    description: 'Run Postgres, Kafka (KRaft), a Spark cluster, Airflow 3 and Jupyter locally with one compose file',
    code: `# compose.yaml: local data engineering stack
# (Compose v2 ignores the old top-level "version:" key, so it is left out)
name: data-stack

services:
  postgres:
    image: postgres:18
    environment:
      POSTGRES_USER: dataeng
      POSTGRES_PASSWORD: password
      POSTGRES_DB: warehouse
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql  # Postgres 18+: mount the parent dir, not .../data
      - ./init-scripts:/docker-entrypoint-initdb.d:ro
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U dataeng -d warehouse"]
      interval: 5s
      timeout: 5s
      retries: 10

  kafka:
    image: apache/kafka:4.2.0  # KRaft mode, no ZooKeeper
    ports:
      - "9092:9092"
    environment:
      KAFKA_NODE_ID: 1
      KAFKA_PROCESS_ROLES: broker,controller
      KAFKA_CONTROLLER_QUORUM_VOTERS: 1@kafka:9093
      KAFKA_LISTENERS: INTERNAL://:29092,EXTERNAL://:9092,CONTROLLER://:9093
      KAFKA_ADVERTISED_LISTENERS: INTERNAL://kafka:29092,EXTERNAL://localhost:9092
      KAFKA_LISTENER_SECURITY_PROTOCOL_MAP: INTERNAL:PLAINTEXT,EXTERNAL:PLAINTEXT,CONTROLLER:PLAINTEXT
      KAFKA_INTER_BROKER_LISTENER_NAME: INTERNAL
      KAFKA_CONTROLLER_LISTENER_NAMES: CONTROLLER
      KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR: 1
      KAFKA_TRANSACTION_STATE_LOG_REPLICATION_FACTOR: 1
      KAFKA_TRANSACTION_STATE_LOG_MIN_ISR: 1
      KAFKA_GROUP_INITIAL_REBALANCE_DELAY_MS: 0
    healthcheck:
      test: ["CMD-SHELL", "/opt/kafka/bin/kafka-broker-api-versions.sh --bootstrap-server localhost:9092 > /dev/null"]
      interval: 10s
      timeout: 10s
      retries: 10

  spark-master:
    image: apache/spark:4.0.1
    command: /opt/spark/bin/spark-class org.apache.spark.deploy.master.Master
    ports:
      - "8080:8080"  # Spark master UI
      - "7077:7077"
    volumes:
      - ./spark-apps:/opt/spark-apps

  spark-worker:
    image: apache/spark:4.0.1
    command: /opt/spark/bin/spark-class org.apache.spark.deploy.worker.Worker spark://spark-master:7077
    depends_on:
      - spark-master
    volumes:
      - ./spark-apps:/opt/spark-apps

  airflow:
    image: apache/airflow:3.1.8
    command: standalone  # dev only: runs every component in one container
    depends_on:
      postgres:
        condition: service_healthy
    environment:
      AIRFLOW__CORE__EXECUTOR: LocalExecutor
      AIRFLOW__DATABASE__SQL_ALCHEMY_CONN: postgresql+psycopg2://dataeng:password@postgres/airflow
      AIRFLOW__CORE__LOAD_EXAMPLES: "false"
    ports:
      - "8081:8080"
    volumes:
      - ./dags:/opt/airflow/dags

  jupyter:
    image: quay.io/jupyter/pyspark-notebook:latest  # Docker Hub's jupyter/* images stopped updating in 2023
    ports:
      - "8888:8888"
    volumes:
      - ./notebooks:/home/jovyan/work

volumes:
  postgres_data:

# init-scripts/01-airflow.sql (runs once, on the first start of an empty volume):
#   CREATE DATABASE airflow;
#
# Start:  docker compose up -d
# Status: docker compose ps
# Logs:   docker compose logs -f airflow
# Stop:   docker compose down        (add -v to delete the Postgres volume)
#
# From your machine:        Postgres localhost:5432, Kafka localhost:9092,
#                           Spark UI localhost:8080, Airflow localhost:8081, Jupyter localhost:8888
# From another container:   postgres:5432, kafka:29092, spark://spark-master:7077
# Airflow login: user "admin"; standalone prints the generated password in its logs
# Jupyter login: the token is in "docker compose logs jupyter"`,
    explanation: `Postgres starts first; its init script creates a second database for Airflow, and Airflow waits for the Postgres health check before starting. Airflow runs in standalone mode, which migrates its database, creates an admin user and runs every component in one container. That suits a laptop, not production.

Kafka runs in KRaft mode, so there is no ZooKeeper service. It has two client listeners because the address a client connects to must match what the broker advertises: containers on the compose network use kafka:29092, and programs on your machine use localhost:9092.

Spark runs as a standalone master and one worker from the official apache/spark image. Submit jobs to spark://spark-master:7077 from inside the network, or open the master UI on port 8080 to see the worker and running applications.`,
    prerequisites: ['Docker Compose v2 (docker compose, not docker-compose)', 'About 6 GB of free memory for every service at once', 'An init-scripts/ folder containing 01-airflow.sql'],
    gotchas: [
      'The Bitnami images the old version of this file used are no longer published on Docker Hub, and the Kafka 4 images do not support ZooKeeper. Use apache/spark and apache/kafka as shown.',
      'Postgres 18 images keep data under /var/lib/postgresql/18/docker. Mount /var/lib/postgresql; a volume mounted at the old .../data path is not used.',
      'Scripts in docker-entrypoint-initdb.d run only when the data volume is empty. To run them again, use docker compose down -v, which deletes the data.',
      'Airflow 3 reads its database URL from AIRFLOW__DATABASE__SQL_ALCHEMY_CONN; the old AIRFLOW__CORE__ name is no longer used.',
      'The passwords here are for local use only. Do not expose these ports beyond your machine.',
    ],
    tags: ['docker', 'compose', 'local-development', 'kafka', 'airflow', 'spark'],
    updatedAt,
  },
};
