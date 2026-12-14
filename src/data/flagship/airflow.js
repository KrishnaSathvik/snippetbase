// Rewrites of older Airflow snippets that no longer ran on Airflow 3 (undefined
// callables, apply_defaults, provide_context, schedule_interval, SLAs). They
// need a scheduler, so they have no on-page example; each DAG was loaded with
// DagBag and run with dag.test() on Airflow 3.1.8, and the deadline alert and
// backfill were also run through a local scheduler and triggerer.
const updatedAt = '2026-12-14T00:00:00.000Z';

export const flagshipAirflow = {
  'airflow-dag-with-taskgroups': {
    title: 'Airflow Task Groups with @task_group (Airflow 3)',
    description: 'Group the extract and transform steps of a DAG with the @task_group decorator so the graph stays readable',
    code: `from datetime import timedelta

import pendulum
from airflow.sdk import dag, task, task_group  # Airflow 2.x: from airflow.decorators import ...


@dag(
    schedule="0 2 * * *",
    start_date=pendulum.datetime(2025, 1, 1, tz="UTC"),
    catchup=False,
    default_args={"retries": 2, "retry_delay": timedelta(minutes=5)},
    tags=["task-groups"],
)
def pipeline_with_task_groups():
    @task_group
    def extract():
        # Tasks in a group with no dependency between them run in parallel.
        @task
        def from_api() -> list[dict]:
            return [{"id": 1, "amount": 120.0}, {"id": 2, "amount": None}]

        @task
        def from_db() -> list[dict]:
            return [{"id": 3, "amount": 80.5}]

        # The group's return value is what downstream tasks receive.
        return {"api": from_api(), "db": from_db()}

    @task_group
    def transform(sources: dict):
        @task
        def clean(sources: dict) -> list[dict]:
            rows = sources["api"] + sources["db"]
            return [r for r in rows if r["amount"] is not None]

        @task
        def aggregate(rows: list[dict]) -> dict:
            return {"rows": len(rows), "total": sum(r["amount"] for r in rows)}

        return aggregate(clean(sources))

    @task
    def load(summary: dict) -> None:
        print(f"Loading summary: {summary}")

    # Task ids get the group id as a prefix: extract.from_api, transform.clean, ...
    load(transform(extract()))


pipeline_with_task_groups()`,
    explanation: `A task group is a container for display and naming. Tasks defined inside extract get ids such as extract.from_api, and the Graph view can collapse the group into a single node. Scheduling is unchanged: every task is still its own task instance with its own retries and logs.

With @task_group, the function body creates the tasks and its return value is what the next step receives. extract returns a dict holding the outputs of from_api and from_db; passing that dict to clean makes clean depend on both, and the two extract tasks run in parallel. transform returns the output of aggregate, so load(transform(extract())) wires the whole pipeline.

The context-manager form, with TaskGroup("extract") as extract_group:, still works (from airflow.sdk import TaskGroup) and suits classic operators; there you set dependencies with >> on the group object, for example extract_group >> transform_group.`,
    prerequisites: ['Airflow 3.0+ (for Airflow 2.x, import dag, task and task_group from airflow.decorators; the rest is the same)'],
    gotchas: [
      'Task ids get the group id as a prefix (extract.from_api). Anything that refers to a task by id, such as xcom_pull(task_ids=...) or airflow tasks test, needs the full prefixed id.',
      'Groups do not share settings automatically. To apply retries, pools or timeouts to every task in a group, pass default_args to @task_group (or TaskGroup).',
      'Return values go through XCom, which is stored in the metadata database. Return paths, ids or small summaries, not full datasets.',
      'Tasks inside a group with no dependency between them run in parallel. If from_db must wait for from_api, set it explicitly inside the group.',
    ],
    tags: ['airflow', 'dag', 'taskgroups', 'airflow-3'],
    updatedAt,
  },

  'airflow-sensor-for-file-arrival': {
    title: 'Airflow FileSensor: Wait for a Daily File (Airflow 3)',
    description: "Wait for each day's input file with FileSensor in reschedule mode, then read it in a TaskFlow task",
    code: `import csv
import os
from datetime import timedelta

import pendulum
from airflow.providers.standard.sensors.filesystem import FileSensor
from airflow.sdk import dag, task

# Airflow 2.x: from airflow.sensors.filesystem import FileSensor
INPUT_DIR = os.environ.get("ORDERS_INPUT_DIR", "/data/incoming")
# Templated: {{ ds }} becomes the run's logical date, e.g. orders_2025-06-01.csv
DATA_FILE = INPUT_DIR + "/orders_{{ ds }}.csv"


@dag(
    schedule="@daily",
    start_date=pendulum.datetime(2025, 1, 1, tz="UTC"),
    catchup=False,
    default_args={"retries": 1, "retry_delay": timedelta(minutes=5)},
    tags=["sensor"],
)
def orders_file_sensor():
    wait_for_file = FileSensor(
        task_id="wait_for_file",
        filepath=DATA_FILE,
        fs_conn_id="fs_default",  # an "fs" connection; must exist
        poke_interval=60,  # seconds between checks
        timeout=60 * 60 * 6,  # fail if the file has not arrived after 6 hours
        mode="reschedule",  # free the worker slot between checks
    )

    @task
    def process_file(path: str) -> dict:
        # Arguments to @task functions are rendered as templates, so \`path\`
        # arrives with {{ ds }} already replaced.
        with open(path, newline="") as f:
            rows = list(csv.DictReader(f))
        print(f"Read {len(rows)} rows from {path}")
        return {"path": path, "rows": len(rows)}

    wait_for_file >> process_file(DATA_FILE)


orders_file_sensor()`,
    explanation: `Each daily run waits for orders_<ds>.csv, where ds is the run's logical date, so every run looks for its own file and re-running an old date checks for that date's file. The same templated path is passed to process_file: arguments to @task functions are rendered with Jinja before the function is called.

mode="reschedule" makes the sensor release its worker slot between checks. If the file is not there, the task goes to up_for_reschedule and is scheduled again poke_interval seconds later. In the default poke mode the task holds a worker slot for the whole wait, which can starve other tasks when many sensors are waiting.

If the file has not appeared before timeout (6 hours here), the sensor fails with AirflowSensorTimeout and process_file is marked upstream_failed. With soft_fail=True the sensor and process_file are skipped instead and the run ends as success.`,
    prerequisites: ['Airflow 3.0+ with apache-airflow-providers-standard (installed with apache-airflow)', 'A connection of type fs, named fs_default'],
    gotchas: [
      'FileSensor reads the fs connection (fs_default by default). If it does not exist, the task fails with "The conn_id `fs_default` isn\'t defined". Create it with: airflow connections add fs_default --conn-type fs --conn-extra \'{"path": "/"}\'. A relative filepath is joined to that path.',
      'The file is checked on the machine that runs the sensor. With several workers (Celery, Kubernetes), all of them must see the same filesystem; for files in object storage use a provider sensor such as S3KeySensor or GCSObjectExistenceSensor.',
      'filepath accepts glob patterns such as orders_*.csv. The sensor succeeds on the first matching file, and a matching directory counts only if it contains at least one file.',
      'Every reschedule goes back through the scheduler, so a very short poke_interval in reschedule mode adds scheduler load. deferrable=True moves the wait to the triggerer instead, which must be running.',
    ],
    tags: ['airflow', 'sensor', 'file-processing', 'airflow-3'],
    updatedAt,
  },

  'airflow-custom-operator-for-api-calls': {
    title: 'Airflow Custom Operator for HTTP API Calls (Airflow 3)',
    description: 'A small BaseOperator subclass that calls a JSON API, with the base URL and token taken from an Airflow connection',
    code: `from datetime import timedelta

import pendulum
import requests
from airflow.sdk import BaseHook, BaseOperator, dag

# Airflow 2.x: from airflow.models import BaseOperator
#              from airflow.hooks.base import BaseHook


class HttpApiOperator(BaseOperator):
    """Call a JSON API and push the decoded response to XCom.

    The base URL and token come from an Airflow connection:
    host = "https://api.example.com", password = the API token.
    """

    # Rendered with Jinja before execute() runs, so "{{ ds }}" etc. work here.
    template_fields = ("endpoint", "payload")

    def __init__(
        self,
        *,
        endpoint: str,
        method: str = "GET",
        payload: dict | None = None,
        expected_status: tuple[int, ...] = (200,),
        conn_id: str = "example_api",
        timeout: float = 30,
        **kwargs,
    ):
        super().__init__(**kwargs)
        self.endpoint = endpoint
        self.method = method
        self.payload = payload
        self.expected_status = expected_status
        self.conn_id = conn_id
        self.timeout = timeout

    def execute(self, context):
        conn = BaseHook.get_connection(self.conn_id)
        url = f"{conn.host.rstrip('/')}/{self.endpoint.lstrip('/')}"
        headers = {"Accept": "application/json"}
        if conn.password:
            headers["Authorization"] = f"Bearer {conn.password}"

        self.log.info("%s %s", self.method, url)
        response = requests.request(
            self.method, url, headers=headers, json=self.payload, timeout=self.timeout
        )
        if response.status_code not in self.expected_status:
            # Raising fails the task; Airflow then applies the task's retries.
            raise RuntimeError(
                f"{self.method} {url} returned {response.status_code}: {response.text[:500]}"
            )
        # The return value is pushed to XCom, so keep it small.
        return response.json() if response.content else None


@dag(
    schedule="@daily",
    start_date=pendulum.datetime(2025, 1, 1, tz="UTC"),
    catchup=False,
    default_args={"retries": 3, "retry_delay": timedelta(minutes=2)},
    tags=["api"],
)
def api_operator_example():
    fetch_users = HttpApiOperator(
        task_id="fetch_users",
        endpoint="users?updated_since={{ ds }}",
    )

    create_report = HttpApiOperator(
        task_id="create_report",
        endpoint="reports",
        method="POST",
        payload={
            "date": "{{ ds }}",
            "user_count": "{{ ti.xcom_pull(task_ids='fetch_users') | length }}",
        },
        expected_status=(200, 201),
    )

    fetch_users >> create_report


api_operator_example()`,
    explanation: `The operator reads the base URL and token from an Airflow connection instead of taking them as arguments, so the token stays out of DAG code and the same DAG can call a test or production API by changing the connection. endpoint and payload are listed in template_fields, so Jinja such as {{ ds }} or an xcom_pull is rendered before execute() runs.

execute() returns the decoded JSON, which Airflow pushes to XCom. create_report reads it back in its payload with ti.xcom_pull. A status code outside expected_status raises an exception, which fails the task and lets Airflow's retries (3 here) handle temporary errors.

The @apply_defaults decorator from older examples is not needed: since Airflow 2.0 BaseOperator applies default_args itself, and the decorator no longer exists in Airflow 3. Accept **kwargs and pass them to super().__init__(). Keep network calls out of __init__, because it runs every time the DAG file is parsed.`,
    prerequisites: ['Airflow 3.0+ (requests is installed with Airflow)', 'A connection example_api: host = base URL including https://, password = API token'],
    gotchas: [
      'Templated values are rendered as strings: user_count arrives at the API as "3", not 3. Set render_template_as_native_obj=True on the DAG if you need native types.',
      'Whatever execute() returns is stored in the metadata database as XCom. Return ids, counts or a short summary, and write large responses to object storage.',
      'Retries and re-runs call the API again. Make POST requests idempotent, for example with an idempotency key or a check before creating.',
      'Always pass a timeout to requests. Without one, a hung connection keeps the task running until its execution_timeout, if it has one.',
      'For standard HTTP calls, the apache-airflow-providers-http package has HttpOperator and HttpHook. A custom operator is worth it when you need logic they do not cover.',
    ],
    tags: ['airflow', 'custom-operator', 'api', 'airflow-3'],
    updatedAt,
  },

  'airflow-sla-monitoring-and-alerts': {
    title: 'Airflow 3 Timeouts, Failure Alerts and Deadline Alerts (SLA Replacement)',
    description: 'Replace the removed SLA feature with execution_timeout, dagrun_timeout, on_failure_callback and a Deadline Alert',
    code: `import time
from datetime import timedelta

import pendulum
from airflow.providers.smtp.notifications.smtp import SmtpNotifier
from airflow.sdk import dag, task
from airflow.sdk.definitions.deadline import AsyncCallback, DeadlineAlert, DeadlineReference

ALERT_TO = ["data-team@example.com"]
ALERT_FROM = "airflow@example.com"


@dag(
    schedule="0 1 * * *",
    start_date=pendulum.datetime(2025, 1, 1, tz="UTC"),
    catchup=False,
    # Hard limit: the scheduler fails the whole run after 4 hours.
    dagrun_timeout=timedelta(hours=4),
    # Soft limit (Airflow 3.1+): alert if the run has not finished 3 hours after
    # its logical date (01:00 + 3h = 04:00 UTC). The run keeps going.
    deadline=DeadlineAlert(
        reference=DeadlineReference.DAGRUN_LOGICAL_DATE,
        interval=timedelta(hours=3),
        callback=AsyncCallback(
            SmtpNotifier,
            kwargs={
                "to": ALERT_TO,
                "from_email": ALERT_FROM,
                "subject": "Deadline missed: {{ dag_run.dag_id }}",
                "html_content": "Run {{ dag_run.dag_run_id }} was not finished by {{ deadline.deadline_time }}.",
            },
        ),
    ),
    default_args={
        "retries": 2,
        "retry_delay": timedelta(minutes=5),
        # Each try of a task is killed and marked failed after 1 hour.
        "execution_timeout": timedelta(hours=1),
        # Runs once a task has failed for the last time (after its retries).
        "on_failure_callback": SmtpNotifier(
            to=ALERT_TO,
            from_email=ALERT_FROM,
            subject="Task failed: {{ ti.dag_id }}.{{ ti.task_id }}",
        ),
    },
    tags=["monitoring"],
)
def nightly_with_deadline():
    @task(execution_timeout=timedelta(minutes=30))  # overrides the default above
    def critical_processing(seconds: float = 1) -> int:
        time.sleep(seconds)  # stands in for the real work
        return 42

    @task
    def normal_processing(value: int) -> None:
        print(f"Got {value} from critical_processing")

    normal_processing(critical_processing())


nightly_with_deadline()`,
    explanation: `Airflow 3 removed SLAs: the sla argument, sla_miss_callback and the SlaMiss model are gone. This DAG covers the same needs with separate settings. execution_timeout limits one try of a task; when it is exceeded the task is stopped and fails, and is retried if it has retries left. dagrun_timeout limits the whole run: the scheduler marks the run failed and its unfinished tasks skipped. on_failure_callback sends an email when a task fails for the last time.

The deadline is the closest replacement for an SLA miss. When a run is created, Airflow stores a deadline time, here the run's logical date plus 3 hours, which is 04:00 UTC for the 01:00 schedule. If the run has not finished by then, the scheduler hands the callback to the triggerer, which sends the email through SmtpNotifier. The run is not stopped. If it finishes before the deadline, the deadline is deleted and nothing is sent.

Deadline callbacks run in the triggerer, not on a worker, and in Airflow 3.1 they must be awaitable (AsyncCallback). Notifier classes with an async_notify method, such as SmtpNotifier, can be passed directly. Their kwargs are rendered with a small context that has dag_run (dag_id, dag_run_id, logical_date and the other run fields) and deadline (deadline_time), not the full task context.`,
    prerequisites: ['Airflow 3.1+ for Deadline Alerts (execution_timeout, dagrun_timeout and on_failure_callback also work on 3.0)', 'apache-airflow-providers-smtp and an smtp_default connection', 'A running triggerer (deadline callbacks run there)'],
    gotchas: [
      'In 3.1, DeadlineAlert, DeadlineReference and AsyncCallback are imported from airflow.sdk.definitions.deadline; airflow.sdk does not export them. DeadlineAlert accepts only an AsyncCallback and raises ValueError for a SyncCallback.',
      "The callback is stored as an import path and imported again in the triggerer. An async function defined in the DAG file gets a generated module name that the triggerer cannot import. Put your own callbacks in a module on the triggerer's Python path, or use a notifier class from a provider as here.",
      'In Airflow 3.1.8, dag.test() does not work with a DAG-run deadline: with DAGRUN_LOGICAL_DATE it raises TypeError when the run finishes (after all tasks have run), and with DAGRUN_QUEUED_AT it fails before any task runs. Runs created by the scheduler are not affected. Remove the deadline argument when testing locally with dag.test().',
      'on_failure_callback runs only after the last retry has failed. Use on_retry_callback to be told about each failed try.',
    ],
    tags: ['airflow', 'monitoring', 'alerts', 'deadline-alerts', 'airflow-3'],
    updatedAt,
  },

  'airflow-backfill-strategy-pattern': {
    title: 'Airflow 3 Backfill-Aware DAG',
    description: 'Process one data interval per run and detect backfill runs from dag_run.run_type',
    code: `from datetime import timedelta

import pendulum
from airflow.sdk import dag, task
from airflow.timetables.interval import CronDataIntervalTimetable


@dag(
    # \`schedule_interval\` was removed in Airflow 3. A plain "@daily" now gives a
    # zero-length data interval; this timetable gives each run the full day
    # [00:00, next 00:00) and runs it once that day is over.
    schedule=CronDataIntervalTimetable("0 0 * * *", timezone="UTC"),
    start_date=pendulum.datetime(2025, 1, 1, tz="UTC"),
    catchup=False,  # backfills are started explicitly (see the commands below)
    max_active_runs=3,  # scheduled runs only; a backfill has its own --max-active-runs
    default_args={"retries": 1, "retry_delay": timedelta(minutes=5)},
    tags=["backfill"],
)
def backfill_friendly():
    @task
    def process_partition(data_interval_start=None, data_interval_end=None, dag_run=None) -> dict:
        # Context values are injected by name; \`provide_context\` is gone.
        # \`execution_date\` was removed in Airflow 3: use the data interval
        # (or \`logical_date\`) to decide which slice of data to process.
        is_backfill = dag_run.run_type == "backfill"
        batch_size = 10_000 if is_backfill else 1_000

        print(
            f"Processing [{data_interval_start}, {data_interval_end}) "
            f"backfill={is_backfill} batch_size={batch_size}"
        )
        # Overwrite this interval's output (e.g. DELETE + INSERT for the range)
        # so re-running the same date gives the same result.
        return {"start": str(data_interval_start), "batch_size": batch_size}

    @task
    def notify(summary: dict, dag_run=None) -> None:
        if dag_run.run_type == "backfill":
            print("Backfill run: skipping notification")
            return
        print(f"Processed partition {summary['start']}")

    notify(process_partition())


backfill_friendly()

# Backfills in Airflow 3 are created by the scheduler, not run by the CLI process:
#   airflow backfill create --dag-id backfill_friendly \\
#       --from-date 2025-01-01 --to-date 2025-01-31 \\
#       --max-active-runs 3 --reprocess-behavior failed
# The same is available as POST /api/v2/backfills and as the Backfill option
# in the UI's Trigger dialog.`,
    explanation: `Each run processes exactly one data interval, [data_interval_start, data_interval_end), and should overwrite that interval's output. That is what makes backfills safe: running January 5 again replaces January 5 instead of adding to it. CronDataIntervalTimetable gives each daily run the full day that has just ended. With a plain "@daily" schedule, Airflow 3 starts the run at midnight with data_interval_start equal to data_interval_end, so there is no interval to read.

In Airflow 3 a backfill is managed by the scheduler. airflow backfill create (or the REST API, or the UI) stores the date range, and the scheduler creates one run per interval with run_type "backfill". The tasks read dag_run.run_type to use a larger batch size and to skip notifications for old dates.

The previous version used provide_context=True, execution_date and dag_run.is_backfill, none of which exist in Airflow 3. Context values are passed to any task argument with a matching name (dag_run, data_interval_start, logical_date, ds and others), and backfill runs are identified by run_type.`,
    prerequisites: ['Airflow 3.0+ (airflow backfill create replaced airflow dags backfill)', "A running scheduler, which creates and runs the backfill's DAG runs"],
    gotchas: [
      'airflow dags backfill was removed. airflow backfill create only records the backfill and returns; the scheduler creates and runs the DAG runs, and it does not start them while the DAG is paused.',
      '--reprocess-behavior controls dates that already have a finished run: none (the default) skips them, failed re-runs only failed ones, completed re-runs all of them. Dates with a run still in progress are always skipped.',
      "A backfill is limited by its own --max-active-runs. The DAG's max_active_runs limits only regular (non-backfill) runs.",
      'If any task has depends_on_past=True, the backfill cannot use --run-backwards and must set --reprocess-behavior to failed or completed.',
      'catchup defaults to False in Airflow 3 (it was True in Airflow 2). It only controls whether the scheduler fills in missed intervals on its own; backfill create works either way.',
    ],
    tags: ['airflow', 'backfill', 'strategy', 'airflow-3'],
    updatedAt,
  },
};
