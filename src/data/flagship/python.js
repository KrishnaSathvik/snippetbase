// Flagship Python snippets: self-contained, runnable, with a usage example and
// the exact output it prints. scripts/verify.py runs each one.
const updatedAt = '2026-12-08T00:00:00.000Z';

export const flagshipPython = {
  'python-retry-decorator-with-exponential-backoff': {
    title: 'Python Retry Decorator with Exponential Backoff',
    description: 'Retry a flaky function with growing, capped delays and optional jitter',
    code: `import functools
import random
import time


def retry(attempts=4, base_delay=0.5, max_delay=10.0, jitter=0.1,
          exceptions=(Exception,), sleep=time.sleep):
    """Retry the decorated function when it raises one of \`exceptions\`.

    The delay doubles after each failure (0.5s, 1s, 2s, ...), is capped at
    max_delay, and gets up to \`jitter\` x delay of random noise so many clients
    don't retry in lockstep. The last exception is re-raised.
    """
    def decorator(func):
        @functools.wraps(func)
        def wrapper(*args, **kwargs):
            for attempt in range(1, attempts + 1):
                try:
                    return func(*args, **kwargs)
                except exceptions as exc:
                    if attempt == attempts:
                        raise
                    delay = min(base_delay * 2 ** (attempt - 1), max_delay)
                    delay += random.uniform(0, jitter * delay)
                    print(f"{func.__name__} failed ({exc}); retry {attempt} in {delay:.2f}s")
                    sleep(delay)
        return wrapper
    return decorator`,
    explanation: `retry(...) returns a decorator. Wrapping a function with it replaces each call with a loop that catches the listed exceptions and tries again.

The wait doubles every time (exponential backoff), which gives a struggling service room to recover, and max_delay keeps it from growing without limit. functools.wraps keeps the original function's name and docstring.

sleep is a parameter so tests can pass a fake one instead of actually waiting, as the example does.`,
    prerequisites: ['Python 3.8+', 'No third-party packages'],
    example: {
      usage: `calls = {"n": 0}

@retry(attempts=4, base_delay=0.5, jitter=0, exceptions=(ConnectionError,),
       sleep=lambda s: None)
def fetch_report():
    calls["n"] += 1
    if calls["n"] < 3:
        raise ConnectionError("timeout")
    return "report.csv"

print(fetch_report(), "after", calls["n"], "calls")`,
      output: `fetch_report failed (timeout); retry 1 in 0.50s
fetch_report failed (timeout); retry 2 in 1.00s
report.csv after 3 calls`,
    },
    gotchas: [
      'Only retry errors that can succeed on a second try (timeouts, HTTP 429/503). Retrying a ValueError or a 400 response just repeats the failure more slowly.',
      'Make sure the operation is safe to repeat. Retrying a payment or a non-idempotent POST can do it twice.',
      'Keep jitter on in production; the example turns it off only so its output is predictable.',
      'For async code, use asyncio.sleep in an async wrapper. The tenacity package offers the same features with more options.',
    ],
    tags: ['retry', 'backoff', 'decorator', 'resilience', 'error-handling'],
    updatedAt,
  },

  'python-dataclass-for-data-validation': {
    title: 'Python Dataclass with Validation',
    description: 'Validate and normalise fields when a dataclass is created',
    code: `from dataclasses import dataclass, field
from datetime import date


@dataclass(frozen=True)
class Order:
    order_id: str
    amount: float
    currency: str = "USD"
    order_date: date = field(default_factory=date.today)

    def __post_init__(self):
        if not self.order_id.strip():
            raise ValueError("order_id must not be empty")
        if self.amount < 0:
            raise ValueError(f"amount must be >= 0, got {self.amount}")
        if len(self.currency) != 3:
            raise ValueError(f"currency must be a 3-letter code, got {self.currency!r}")
        # frozen=True blocks normal assignment, so normalise via object.__setattr__
        object.__setattr__(self, "currency", self.currency.upper())

    @classmethod
    def from_dict(cls, raw: dict) -> "Order":
        return cls(
            order_id=str(raw["order_id"]),
            amount=float(raw["amount"]),
            currency=raw.get("currency", "USD"),
            order_date=date.fromisoformat(raw["order_date"]),
        )`,
    explanation: `@dataclass writes __init__, __repr__ and __eq__ for you from the annotated fields. __post_init__ runs right after the generated __init__, which makes it the place to check values and clean them up.

frozen=True makes instances read-only (and hashable), so an Order can't be changed into an invalid state after it passes validation.

from_dict converts loose input (strings from JSON or CSV) into the right types before validation runs.`,
    prerequisites: ['Python 3.8+', 'No third-party packages'],
    example: {
      usage: `order = Order.from_dict({"order_id": 42, "amount": "19.90", "currency": "eur",
                         "order_date": "2025-02-01"})
print(order)

for bad in ({"order_id": "43", "amount": -5, "order_date": "2025-02-01"},
            {"order_id": "44", "amount": 5, "currency": "euro", "order_date": "2025-02-01"}):
    try:
        Order.from_dict(bad)
    except ValueError as exc:
        print("rejected:", exc)`,
      output: `Order(order_id='42', amount=19.9, currency='EUR', order_date=datetime.date(2025, 2, 1))
rejected: amount must be >= 0, got -5.0
rejected: currency must be a 3-letter code, got 'euro'`,
    },
    gotchas: [
      'Type hints are not checked at runtime: Order("1", "abc") is accepted unless you convert or check the type yourself.',
      'Never use a mutable default such as items: list = []; use field(default_factory=list).',
      'For nested data, many fields or JSON schemas, pydantic does conversion and validation for you.',
    ],
    tags: ['dataclass', 'validation', 'post-init', 'data-model', 'types'],
    updatedAt,
  },

  'python-environment-variables-and-secrets': {
    title: 'Python Read Typed Settings from Environment Variables',
    description: 'Load required and optional config from environment variables with types and clear errors',
    code: `import os
from dataclasses import dataclass


class ConfigError(RuntimeError):
    pass


def env(name, default=None, cast=str, required=False, environ=os.environ):
    raw = environ.get(name)
    if raw is None or raw == "":
        if required:
            raise ConfigError(f"missing required environment variable {name}")
        return default
    if cast is bool:
        if raw.lower() in ("1", "true", "yes", "on"):
            return True
        if raw.lower() in ("0", "false", "no", "off"):
            return False
        raise ConfigError(f"{name} must be true or false, got {raw!r}")
    try:
        return cast(raw)
    except ValueError:
        raise ConfigError(f"{name} must be {cast.__name__}, got {raw!r}") from None


@dataclass(frozen=True)
class Settings:
    database_url: str
    batch_size: int
    debug: bool

    @classmethod
    def load(cls, environ=os.environ):
        return cls(
            database_url=env("DATABASE_URL", required=True, environ=environ),
            batch_size=env("BATCH_SIZE", 500, int, environ=environ),
            debug=env("DEBUG", False, bool, environ=environ),
        )

    def __repr__(self):  # never print secrets in logs
        return f"Settings(database_url='***', batch_size={self.batch_size}, debug={self.debug})"`,
    explanation: `Environment variables are always strings, so env() converts them (int, float, bool) and fails with a message that names the variable. bool needs its own rule because bool("false") is True in Python.

Loading everything into one frozen Settings object at startup means a missing or malformed value stops the program immediately, not halfway through a job.

The custom __repr__ keeps the connection string, which often contains a password, out of logs.`,
    prerequisites: ['Python 3.8+', 'No third-party packages'],
    example: {
      usage: `print(Settings.load({"DATABASE_URL": "postgresql://app:s3cret@db/prod",
                     "BATCH_SIZE": "1000", "DEBUG": "yes"}))

for broken in ({}, {"DATABASE_URL": "x", "BATCH_SIZE": "lots"}):
    try:
        Settings.load(broken)
    except ConfigError as exc:
        print("config error:", exc)`,
      output: `Settings(database_url='***', batch_size=1000, debug=True)
config error: missing required environment variable DATABASE_URL
config error: BATCH_SIZE must be int, got 'lots'`,
    },
    gotchas: [
      'Keep .env files out of version control (add them to .gitignore). Use python-dotenv to load one during local development only.',
      'Environment variables are visible to child processes and sometimes in crash reports. Prefer a secret manager for production credentials.',
      'Read settings once at startup and pass the object around, rather than calling os.environ all over the code.',
    ],
    tags: ['environment-variables', 'config', 'settings', 'secrets', 'dotenv'],
    updatedAt,
  },

  'python-parallel-processing-with-threadpoolexecutor': {
    title: 'Python Parallel I/O with ThreadPoolExecutor',
    description: 'Run many I/O-bound tasks concurrently, keep results in order and collect failures',
    code: `from concurrent.futures import ThreadPoolExecutor, as_completed


def run_parallel(func, items, max_workers=8):
    """Call func(item) for every item using a thread pool.

    Returns (results, errors): results in the same order as items (None where
    the call failed) and a dict mapping each failed item to its exception.
    """
    results = [None] * len(items)
    errors = {}
    with ThreadPoolExecutor(max_workers=max_workers) as pool:
        futures = {pool.submit(func, item): i for i, item in enumerate(items)}
        for future in as_completed(futures):
            i = futures[future]
            try:
                results[i] = future.result()
            except Exception as exc:
                errors[items[i]] = exc
    return results, errors`,
    explanation: `Threads help when work spends most of its time waiting: HTTP requests, database queries, reading from cloud storage. While one thread waits, the others run.

submit() schedules each call and returns a Future. as_completed() yields futures as they finish, so one slow item doesn't hold up handling the rest. The futures dict remembers each item's position, which puts the results back in input order.

An exception inside a task is stored on its future and raised again by future.result(), so one bad item is recorded instead of stopping the whole batch.`,
    prerequisites: ['Python 3.8+', 'No third-party packages'],
    example: {
      usage: `import time

def fetch(path):
    time.sleep(0.2)                # stands in for a network call
    if path.endswith(".tmp"):
        raise ValueError("temporary file")
    return len(path)

paths = ["a.csv", "bb.csv", "c.tmp", "dddd.csv"]
start = time.perf_counter()
results, errors = run_parallel(fetch, paths, max_workers=4)
elapsed = time.perf_counter() - start

print(results)
print({k: str(v) for k, v in errors.items()})
print("parallel:", elapsed < 0.6)`,
      output: `[5, 6, None, 8]
{'c.tmp': 'temporary file'}
parallel: True`,
    },
    gotchas: [
      'Threads do not speed up CPU-heavy pure-Python work because of the GIL. Use ProcessPoolExecutor (same API) for that.',
      'Keep max_workers modest for remote services; 100 threads hitting one API is a good way to get rate-limited.',
      'pool.map(func, items) is shorter and keeps order too, but it raises the first exception when you reach that result and you lose the remaining results.',
    ],
    tags: ['threading', 'concurrency', 'parallel', 'threadpoolexecutor', 'performance', 'io'],
    updatedAt,
  },

  'python-date-and-time-utilities': {
    title: 'Python Date and Time Utilities',
    description: 'Time-zone-aware parsing, conversion, date ranges and month boundaries with the standard library',
    code: `from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo


def parse_utc(text: str) -> datetime:
    """Parse an ISO 8601 timestamp; naive values are assumed to be UTC."""
    dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def to_local(dt: datetime, tz: str) -> datetime:
    return dt.astimezone(ZoneInfo(tz))


def date_range(start: date, end: date, step_days: int = 1):
    """Dates from start to end, inclusive."""
    current = start
    while current <= end:
        yield current
        current += timedelta(days=step_days)


def month_bounds(day: date) -> tuple[date, date]:
    first = day.replace(day=1)
    next_month = (first + timedelta(days=32)).replace(day=1)
    return first, next_month - timedelta(days=1)`,
    explanation: `Keep timestamps in UTC inside your system and convert to a local zone only for display. parse_utc accepts the common forms (with Z, with an offset, or with none) and always returns an aware UTC datetime.

zoneinfo (Python 3.9+) uses the IANA time zone database, so daylight-saving changes are handled for you.

month_bounds jumps 32 days past the first of the month, which always lands in the next month, then steps back one day to get the last day of the current one.`,
    prerequisites: ['Python 3.9+ (zoneinfo)', 'On Windows, pip install tzdata for the time zone database'],
    example: {
      usage: `ts = parse_utc("2025-03-30T00:30:00Z")
print(ts.isoformat())
print(to_local(ts, "Europe/Berlin").isoformat())
print(to_local(ts + timedelta(hours=1), "Europe/Berlin").isoformat())
print([d.isoformat() for d in date_range(date(2025, 2, 27), date(2025, 3, 2))])
print(month_bounds(date(2024, 2, 10)))`,
      output: `2025-03-30T00:30:00+00:00
2025-03-30T01:30:00+01:00
2025-03-30T03:30:00+02:00
['2025-02-27', '2025-02-28', '2025-03-01', '2025-03-02']
(datetime.date(2024, 2, 1), datetime.date(2024, 2, 29))`,
    },
    gotchas: [
      'datetime.utcnow() returns a naive datetime and is deprecated since Python 3.12; use datetime.now(timezone.utc).',
      'Comparing a naive datetime with an aware one raises TypeError. Decide at the edges of your program which one you have.',
      'Adding timedelta(days=1) to a local time across a daylight-saving change gives 23 or 25 real hours. Do the arithmetic in UTC when durations matter.',
      'Before Python 3.11, fromisoformat does not accept a trailing Z, which is why parse_utc replaces it.',
    ],
    tags: ['datetime', 'timezone', 'zoneinfo', 'utc', 'date-range', 'dates'],
    updatedAt,
  },

  'python-json-handling-and-pretty-printing': {
    title: 'Python JSON: Custom Types, Pretty Printing and JSON Lines',
    description: 'Serialise dates, decimals and sets, pretty-print JSON, and read and write JSON Lines',
    code: `import json
from dataclasses import asdict, is_dataclass
from datetime import date, datetime
from decimal import Decimal


class AppJSONEncoder(json.JSONEncoder):
    """json.dumps() support for types the standard encoder rejects."""

    def default(self, obj):
        if isinstance(obj, (datetime, date)):
            return obj.isoformat()
        if isinstance(obj, Decimal):
            return str(obj)            # keep exact value; float() would round
        if isinstance(obj, set):
            return sorted(obj)
        if is_dataclass(obj):
            return asdict(obj)
        return super().default(obj)


def dumps_pretty(data) -> str:
    return json.dumps(data, cls=AppJSONEncoder, indent=2, sort_keys=True, ensure_ascii=False)


def write_jsonl(records, fh):
    for record in records:
        fh.write(json.dumps(record, cls=AppJSONEncoder, ensure_ascii=False) + "\\n")


def read_jsonl(fh):
    for line_no, line in enumerate(fh, start=1):
        if line.strip():
            try:
                yield json.loads(line)
            except json.JSONDecodeError as exc:
                raise ValueError(f"line {line_no}: {exc.msg}") from None`,
    explanation: `json.dumps only knows dicts, lists, strings, numbers, booleans and None. Anything else is passed to the encoder's default() method; overriding it lets you decide how dates, decimals and sets are written.

indent=2 with sort_keys=True gives stable, diff-friendly output. ensure_ascii=False writes characters like é as-is instead of \\u00e9.

JSON Lines stores one JSON document per line, so large files can be streamed record by record instead of loaded whole.`,
    prerequisites: ['Python 3.8+', 'No third-party packages'],
    example: {
      usage: `import io

order = {"id": 7, "placed": datetime(2025, 4, 1, 9, 30), "total": Decimal("19.99"),
         "tags": {"gift", "express"}, "city": "Zürich"}
print(dumps_pretty(order))

buf = io.StringIO()
write_jsonl([{"id": 1}, {"id": 2, "on": date(2025, 4, 2)}], buf)
buf.write("{not json}\\n")
buf.seek(0)
try:
    for record in read_jsonl(buf):
        print(record)
except ValueError as exc:
    print("bad input:", exc)`,
      output: `{
  "city": "Zürich",
  "id": 7,
  "placed": "2025-04-01T09:30:00",
  "tags": [
    "express",
    "gift"
  ],
  "total": "19.99"
}
{'id': 1}
{'id': 2, 'on': '2025-04-02'}
bad input: line 3: Expecting property name enclosed in double quotes`,
    },
    gotchas: [
      'Decoding does not reverse the encoder: dates and decimals come back as strings. Convert them when you read, or use a schema library such as pydantic.',
      'Open files with encoding="utf-8" when writing with ensure_ascii=False; the platform default is not UTF-8 everywhere.',
      'json.loads(s, parse_float=Decimal) reads numbers as Decimal when float rounding is not acceptable, for example for money.',
    ],
    tags: ['json', 'jsonl', 'serialization', 'encoder', 'pretty-print'],
    updatedAt,
  },

  'python-pandas-data-quality-checks': {
    title: 'pandas Data Quality Checks',
    description: 'Run declarative checks (nulls, uniqueness, ranges, allowed values) on a DataFrame and report failures',
    code: `import pandas as pd


def check_quality(df: pd.DataFrame, rules: dict) -> pd.DataFrame:
    """Return one row per check with the number of failing rows.

    rules = {column: {"not_null": True, "unique": True,
                      "min": 0, "max": 100, "allowed": {...}}}
    """
    report = []
    for column, checks in rules.items():
        s = df[column]
        for check, arg in checks.items():
            if check == "not_null":
                failed = s.isna()
            elif check == "unique":
                failed = s.duplicated(keep=False) & s.notna()
            elif check == "min":
                failed = s < arg
            elif check == "max":
                failed = s > arg
            elif check == "allowed":
                failed = ~s.isin(arg) & s.notna()
            else:
                raise ValueError(f"unknown check {check!r}")
            report.append({
                "column": column,
                "check": check,
                "failed": int(failed.sum()),
                "examples": s[failed].head(3).tolist(),
            })
    return pd.DataFrame(report)`,
    explanation: `Each rule produces a boolean Series that is True for rows that break it. Summing that Series counts the failures, and indexing with it shows a few example values to make the problem easy to find.

Keeping rules as data (a dict) means you can store them next to the table definition, reuse the function across datasets and fail a pipeline when report["failed"].sum() > 0.`,
    prerequisites: ['Python 3.9+', 'pandas 1.5+'],
    example: {
      usage: `df = pd.DataFrame({
    "order_id": [1, 2, 2, 4, 5],
    "status": ["paid", "paid", "refunded", "lost", None],
    "amount": [20.0, -3.0, 15.5, 99.0, 1200.0],
})
report = check_quality(df, {
    "order_id": {"not_null": True, "unique": True},
    "status": {"not_null": True, "allowed": {"paid", "refunded", "pending"}},
    "amount": {"min": 0, "max": 1000},
})
print(report.to_string(index=False))
print("passed" if report["failed"].sum() == 0 else "FAILED")`,
      output: `  column    check  failed examples
order_id not_null       0       []
order_id   unique       2   [2, 2]
  status not_null       1    [nan]
  status  allowed       1   [lost]
  amount      min       1   [-3.0]
  amount      max       1 [1200.0]
FAILED`,
    },
    gotchas: [
      'Comparisons with NaN are always False, so the min and max checks never flag missing values. Add not_null where a value is required.',
      'duplicated(keep=False) marks every copy of a duplicate, which is what you want when reporting; use keep="first" when you want to drop extras.',
      'For larger rule sets, schema validation across many tables or HTML reports, look at pandera or Great Expectations.',
    ],
    tags: ['pandas', 'data-quality', 'validation', 'nulls', 'duplicates', 'testing'],
    updatedAt,
  },

  'python-time-based-feature-engineering': {
    title: 'pandas Time-based Feature Engineering',
    description: 'Derive calendar, cyclical and time-since features from a timestamp column',
    code: `import numpy as np
import pandas as pd


def add_time_features(df: pd.DataFrame, col: str) -> pd.DataFrame:
    ts = pd.to_datetime(df[col])
    out = df.copy()
    out["hour"] = ts.dt.hour
    out["day_of_week"] = ts.dt.dayofweek          # Monday = 0
    out["is_weekend"] = ts.dt.dayofweek >= 5
    out["month"] = ts.dt.month
    # Cyclical encoding: 23:00 and 00:00 end up close together
    out["hour_sin"] = np.sin(2 * np.pi * out["hour"] / 24).round(3)
    out["hour_cos"] = np.cos(2 * np.pi * out["hour"] / 24).round(3)
    # Time since the same entity's previous event, in hours
    if "user_id" in df.columns:
        prev = ts.groupby(df["user_id"]).shift()
        out["hours_since_prev"] = ((ts - prev).dt.total_seconds() / 3600).round(1)
    return out`,
    explanation: `The .dt accessor exposes the parts of a timestamp as columns. Models can't see that hour 23 and hour 0 are neighbours, so the hour is also mapped onto a circle with sine and cosine.

groupby(...).shift() moves each user's timestamps down by one row within that user only, giving the time of their previous event. The first event per user has no previous one and gets NaN.`,
    prerequisites: ['Python 3.9+', 'pandas 1.5+', 'numpy'],
    example: {
      usage: `events = pd.DataFrame({
    "user_id": [1, 1, 2, 1],
    "event_time": ["2025-06-06 23:00", "2025-06-07 01:30",
                   "2025-06-07 12:00", "2025-06-09 08:00"],
})
features = add_time_features(events, "event_time")
print(features.drop(columns="event_time").to_string(index=False))`,
      output: ` user_id  hour  day_of_week  is_weekend  month  hour_sin  hour_cos  hours_since_prev
       1    23            4       False      6    -0.259     0.966               NaN
       1     1            5        True      6     0.259     0.966               2.5
       2    12            5        True      6     0.000    -1.000               NaN
       1     8            0       False      6     0.866    -0.500              54.5`,
    },
    gotchas: [
      'shift() follows row order. Sort by entity and timestamp first if the data is not already in time order.',
      'Convert to the time zone that matters for behaviour (usually the user’s local time) before taking hour or day of week.',
      'For model training, compute features only from information available at prediction time; anything from later events leaks the answer.',
    ],
    tags: ['pandas', 'feature-engineering', 'datetime', 'cyclical-encoding', 'machine-learning'],
    updatedAt,
  },

  'python-aggregate-features-from-related-tables': {
    title: 'pandas Aggregate Features from a Related Table',
    description: 'Summarise a child table (orders) into per-customer features and join them back',
    code: `import pandas as pd


def customer_features(customers: pd.DataFrame, orders: pd.DataFrame,
                      as_of: str) -> pd.DataFrame:
    cutoff = pd.Timestamp(as_of)
    orders = orders[pd.to_datetime(orders["order_date"]) < cutoff]

    agg = orders.groupby("customer_id").agg(
        order_count=("order_id", "count"),
        total_spent=("amount", "sum"),
        avg_order=("amount", "mean"),
        last_order=("order_date", "max"),
    )
    agg["days_since_last"] = (cutoff - pd.to_datetime(agg["last_order"])).dt.days
    agg = agg.drop(columns="last_order").round(2)

    out = customers.merge(agg, on="customer_id", how="left")
    # Customers with no orders: counts and totals are 0, recency stays missing
    return out.fillna({"order_count": 0, "total_spent": 0}).astype({"order_count": int})`,
    explanation: `groupby().agg() with named aggregations (new_column=(source_column, function)) collapses many orders per customer into one row of features.

The cutoff date matters: only orders before it are used, so a model trained on these features never sees information from the future it is supposed to predict.

A left merge keeps customers without orders; their counts become 0 while avg_order and days_since_last stay NaN, because "no orders" is not the same as an average of 0.`,
    prerequisites: ['Python 3.9+', 'pandas 1.5+'],
    example: {
      usage: `customers = pd.DataFrame({"customer_id": [1, 2, 3], "segment": ["retail", "retail", "b2b"]})
orders = pd.DataFrame({
    "order_id": [10, 11, 12, 13, 14],
    "customer_id": [1, 1, 2, 1, 2],
    "order_date": ["2025-01-05", "2025-02-10", "2025-02-20", "2025-03-15", "2025-01-30"],
    "amount": [30.0, 45.5, 12.0, 99.0, 80.0],
})
print(customer_features(customers, orders, as_of="2025-03-01").to_string(index=False))`,
      output: ` customer_id segment  order_count  total_spent  avg_order  days_since_last
           1  retail            2         75.5      37.75             19.0
           2  retail            2         92.0      46.00              9.0
           3     b2b            0          0.0        NaN              NaN`,
    },
    gotchas: [
      'Filter the related table to the cutoff before aggregating. Using all orders when training on past labels is the most common source of target leakage.',
      'After a left merge, integer columns with missing values become floats; cast back after filling, as done for order_count.',
      'For many tables and windows (last 7, 30, 90 days), build the features in SQL or a feature store rather than repeating pandas merges.',
    ],
    tags: ['pandas', 'feature-engineering', 'groupby', 'aggregation', 'merge', 'machine-learning'],
    updatedAt,
  },

  'python-detect-data-anomalies': {
    title: 'pandas Detect Outliers with IQR and Robust Z-score',
    description: 'Flag unusual values with the interquartile range and a median-based z-score',
    code: `import pandas as pd


def flag_outliers(s: pd.Series, iqr_k: float = 1.5, z_threshold: float = 3.5) -> pd.DataFrame:
    q1, q3 = s.quantile([0.25, 0.75])
    iqr = q3 - q1
    low, high = q1 - iqr_k * iqr, q3 + iqr_k * iqr

    median = s.median()
    mad = (s - median).abs().median()          # median absolute deviation
    robust_z = 0.6745 * (s - median) / mad if mad else pd.Series(0.0, index=s.index)

    return pd.DataFrame({
        "value": s,
        "iqr_outlier": (s < low) | (s > high),
        "robust_z": robust_z.round(2),
        "z_outlier": robust_z.abs() > z_threshold,
    })`,
    explanation: `The IQR rule flags values more than 1.5 × IQR below the first quartile or above the third. Quartiles barely move when a few extreme values appear, so the rule isn't fooled by the outliers it is looking for.

The robust z-score does the same with the median and the median absolute deviation (MAD) in place of the mean and standard deviation. The constant 0.6745 scales it to be comparable to an ordinary z-score, and 3.5 is the commonly used cut-off.

An ordinary z-score works poorly on small samples: one huge value inflates the standard deviation enough to hide itself.`,
    prerequisites: ['Python 3.9+', 'pandas 1.5+'],
    example: {
      usage: `daily_orders = pd.Series([102, 98, 105, 99, 101, 97, 340, 100, 12, 103],
                         index=pd.date_range("2025-07-01", periods=10).strftime("%m-%d"))
result = flag_outliers(daily_orders)
print(result[result.iqr_outlier | result.z_outlier].to_string())`,
      output: `       value  iqr_outlier  robust_z  z_outlier
07-07    340         True     64.62       True
07-09     12         True    -23.88       True`,
    },
    gotchas: [
      'If more than half the values are identical, MAD is 0 and the z-score is undefined; the function then returns 0 for every row, so rely on the IQR flag.',
      'Both methods assume one "normal" range. For data with trends or weekly seasonality, compare each value with a rolling median or with the same weekday instead.',
      'An outlier is a value to investigate, not automatically an error. Check before deleting it.',
    ],
    tags: ['pandas', 'outliers', 'anomaly-detection', 'iqr', 'z-score', 'data-quality', 'statistics'],
    updatedAt,
  },
};
