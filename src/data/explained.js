// Explanations, common mistakes and corrected code for the original snippets
// that were published as code only. Same ids and URLs as before.
const updatedAt = '2026-12-25T00:00:00.000Z';

export const explained = {
  // --- sql ---
  'sql-generate-date-series': {
    description: 'Build one row per day for a calendar table or to fill gaps in a report',
    code: `-- PostgreSQL
SELECT generate_series(
  '2024-01-01'::date,
  '2024-12-31'::date,
  '1 day'::interval
)::date AS date;

-- Snowflake
SELECT DATEADD(day, SEQ4(), '2024-01-01'::date) AS date
FROM TABLE(GENERATOR(ROWCOUNT => 366));

-- BigQuery
SELECT DATE_ADD(DATE '2024-01-01', INTERVAL day_offset DAY) AS date
FROM UNNEST(GENERATE_ARRAY(0, 365)) AS day_offset;`,
    explanation: `Each version makes a list of numbers or dates and turns it into one row per day. PostgreSQL has generate_series for this. Snowflake counts rows with SEQ4() and adds them to the start date. BigQuery unnests an array of offsets.

Join your data to this list with a LEFT JOIN when a report has to show days that had no activity.`,
    gotchas: [
      '2024 was a leap year, so it has 366 days. The BigQuery offsets run from 0 to 365 and the Snowflake row count is 366. Change both when you change the year.',
      'In Snowflake, SEQ4() can skip numbers on large generators. Use ROW_NUMBER() OVER (ORDER BY SEQ4()) - 1 when every day must be present.',
    ],
    updatedAt,
  },
  'sql-slowly-changing-dimension-type-2': {
    description: 'Keep the full history of a customer by closing the old row and adding a new one',
    code: `BEGIN;

-- Close the current row
UPDATE dim_customer
SET
  end_date = CURRENT_DATE,
  is_current = FALSE
WHERE customer_id = :customer_id
  AND is_current = TRUE;

-- Add the new version
INSERT INTO dim_customer (
  customer_id,
  name,
  email,
  start_date,
  end_date,
  is_current
)
VALUES (
  :customer_id,
  :name,
  :email,
  CURRENT_DATE,
  '9999-12-31',
  TRUE
);

COMMIT;`,
    explanation: `A Type 2 dimension never overwrites a changed row. The UPDATE closes the current row by setting its end date, and the INSERT adds a new row that becomes the current one. A query for today filters on is_current, and a query for a past day looks for the row whose start and end dates surround that day.

Run both statements in one transaction, as shown here, so nobody can read the table while a customer has no current row.`,
    gotchas: [
      'Run this only when something changed. Running it for an unchanged customer adds a duplicate version every time.',
      'The old row ends on the same date the new one starts. Use start_date <= day AND day < end_date in lookups, or both rows match on the day of the change.',
    ],
    updatedAt,
  },
  'sql-advanced-window-functions': {
    description: 'Running total, moving average, rank, percentile and first or last value in one query',
    code: `SELECT
    customer_id,
    order_date,
    amount,
    -- Running total
    SUM(amount) OVER (PARTITION BY customer_id ORDER BY order_date) AS running_total,
    -- Average of the last 3 orders
    AVG(amount) OVER (
        PARTITION BY customer_id
        ORDER BY order_date
        ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
    ) AS moving_avg_3,
    -- Rank with gaps after ties
    RANK() OVER (PARTITION BY customer_id ORDER BY amount DESC) AS amount_rank,
    -- Rank without gaps
    DENSE_RANK() OVER (PARTITION BY customer_id ORDER BY amount DESC) AS amount_dense_rank,
    -- Position from 0 to 1
    PERCENT_RANK() OVER (PARTITION BY customer_id ORDER BY amount) AS percentile,
    -- First and last order
    FIRST_VALUE(amount) OVER (PARTITION BY customer_id ORDER BY order_date) AS first_order,
    LAST_VALUE(amount) OVER (
        PARTITION BY customer_id
        ORDER BY order_date
        ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
    ) AS last_order
FROM orders;`,
    explanation: `Every OVER (...) looks at the rows of the same customer without collapsing them, so each order keeps its own row and gains extra columns. PARTITION BY picks the group, ORDER BY sets the order inside it, and ROWS BETWEEN limits how many neighbouring rows are used.

RANK leaves a gap after a tie and DENSE_RANK does not. PERCENT_RANK runs from 0 for the smallest amount to 1 for the largest.`,
    gotchas: [
      'LAST_VALUE needs the full frame shown here. Without it the window stops at the current row, so it returns the current amount.',
      'The running total uses the default frame, which adds rows with the same order_date together. Add a unique column to the ORDER BY if two orders can share a date.',
    ],
    updatedAt,
  },
  'sql-complex-json-queries-postgresql': {
    description: 'Read, filter, update and expand JSONB columns in PostgreSQL',
    code: `-- Read fields
SELECT
    id,
    data->>'name' AS name,
    data->'address'->>'city' AS city,
    jsonb_array_length(data->'orders') AS order_count
FROM users;

-- Filter by a field
SELECT * FROM users
WHERE data->>'country' = 'USA'
  AND (data->>'age')::int > 25;

-- Change one field
UPDATE users
SET data = jsonb_set(data, '{address,city}', '"New York"')
WHERE id = 1;

-- Group by a field
SELECT
    data->>'country' AS country,
    COUNT(*) AS user_count,
    AVG((data->>'age')::int) AS avg_age
FROM users
GROUP BY data->>'country';

-- One row per array element
SELECT
    u.id,
    u.data->>'name' AS user_name,
    o->>'order_id' AS order_id,
    (o->>'amount')::decimal AS amount
FROM users u
CROSS JOIN LATERAL jsonb_array_elements(u.data->'orders') AS o;`,
    explanation: `The -> operator returns JSON and ->> returns text, so use -> to go deeper and ->> for the final value. Text has to be cast before you compare it as a number. jsonb_set returns a changed copy, and the UPDATE stores it back in the column.

jsonb_array_elements turns one array into one row per element. The LATERAL join at the end pairs each user with each of their orders.`,
    prerequisites: ['PostgreSQL with a jsonb column (json columns need json_array_length and json_array_elements instead)'],
    gotchas: [
      'Users with an empty or missing orders array disappear from the last query. Use LEFT JOIN LATERAL ... ON TRUE to keep them.',
      "A cast such as (data->>'age')::int fails the whole query if one row holds a value that is not a number.",
    ],
    updatedAt,
  },
  'sql-index-optimization-strategies': {
    description: 'Create multi-column, partial and covering indexes, then check which ones are used',
    code: `-- Equality column first, range or sort column second
CREATE INDEX idx_orders_customer_date ON orders (customer_id, order_date DESC);

-- Partial index: only the rows you query
CREATE INDEX idx_active_orders ON orders (customer_id)
WHERE status = 'active';

-- Covering index: extra columns stored in the index
CREATE INDEX idx_orders_covering ON orders (customer_id, order_date)
INCLUDE (amount, status);

-- How often each index is used
SELECT
    schemaname,
    relname AS table_name,
    indexrelname AS index_name,
    idx_scan,
    idx_tup_read,
    idx_tup_fetch
FROM pg_stat_user_indexes
ORDER BY idx_scan DESC;

-- Indexes that were never used
SELECT
    schemaname,
    relname AS table_name,
    indexrelname AS index_name
FROM pg_stat_user_indexes
WHERE idx_scan = 0;

-- Check which index a query uses
EXPLAIN ANALYZE
SELECT * FROM orders
WHERE customer_id = 123
  AND order_date > '2024-01-01'
ORDER BY order_date DESC;`,
    explanation: `A multi-column index works from left to right, so put the column you compare with = first and the column you compare with a range or sort by second. A partial index covers only the rows in its WHERE clause, which keeps it small. INCLUDE stores extra columns in the index, so the query may not have to read the table at all.

The two pg_stat_user_indexes queries show how often each index has been used since the statistics were last reset. EXPLAIN ANALYZE runs the query and shows whether it picked your index.`,
    prerequisites: ['PostgreSQL 11 or newer for INCLUDE'],
    gotchas: [
      'Every index slows down inserts and updates. Drop the ones that stay at zero scans, but keep unique and primary key indexes because they also enforce rules.',
      'CREATE INDEX blocks writes while it runs. Use CREATE INDEX CONCURRENTLY on a busy table.',
    ],
    updatedAt,
  },
  'sql-data-sampling-techniques': {
    description: 'Take a random, stratified, systematic or fixed-size sample from a large table',
    code: `-- 1. About 10% of rows
SELECT * FROM large_table
WHERE RANDOM() < 0.1;

-- 2. About 10% of rows, picked one by one
SELECT * FROM large_table
TABLESAMPLE BERNOULLI (10);

-- 3. About 10% of storage blocks (fastest, less random)
SELECT * FROM large_table
TABLESAMPLE SYSTEM (10);

-- 4. Stratified: 10% of each category, at least 100 rows
WITH grouped AS (
    SELECT *,
           ROW_NUMBER() OVER (PARTITION BY category ORDER BY RANDOM()) AS rn,
           COUNT(*) OVER (PARTITION BY category) AS group_size
    FROM large_table
)
SELECT * FROM grouped
WHERE rn <= GREATEST(group_size * 0.1, 100);

-- 5. Systematic: every 10th row
SELECT * FROM (
    SELECT *, ROW_NUMBER() OVER (ORDER BY id) AS rn
    FROM large_table
) AS numbered
WHERE rn % 10 = 0;

-- 6. Exactly 1000 random rows
SELECT * FROM large_table
ORDER BY RANDOM()
LIMIT 1000;`,
    explanation: `RANDOM() < 0.1 checks every row, so it reads the whole table and returns about 10% of it. TABLESAMPLE BERNOULLI also picks single rows. TABLESAMPLE SYSTEM picks whole storage blocks, which is faster but less random.

The stratified version numbers the rows of each category in random order and keeps the first part of each, so small categories are not lost. ORDER BY RANDOM() LIMIT n is the simplest way to get an exact number of rows.`,
    prerequisites: ['PostgreSQL for TABLESAMPLE as written; other databases use a different syntax'],
    gotchas: [
      'The percentage methods return a slightly different number of rows each time. Use the last query when you need an exact count.',
      'ORDER BY RANDOM() sorts the whole table. On a very large table, take a TABLESAMPLE first and sort that.',
    ],
    updatedAt,
  },
  'sql-time-series-analytics': {
    description: 'Fill missing days, smooth with moving averages, compare with last year and flag outliers',
    code: `-- 1. Fill missing days
WITH time_spine AS (
    SELECT generate_series(
        '2024-01-01'::date,
        '2024-12-31'::date,
        '1 day'::interval
    )::date AS date
)
SELECT
    t.date,
    COALESCE(d.revenue, 0) AS revenue,
    COALESCE(d.orders, 0) AS orders
FROM time_spine t
LEFT JOIN daily_metrics d ON t.date = d.date
ORDER BY t.date;

-- 2. 7-day and 30-day moving averages
SELECT
    date,
    revenue,
    AVG(revenue) OVER (
        ORDER BY date
        ROWS BETWEEN 6 PRECEDING AND CURRENT ROW
    ) AS ma_7day,
    AVG(revenue) OVER (
        ORDER BY date
        ROWS BETWEEN 29 PRECEDING AND CURRENT ROW
    ) AS ma_30day
FROM daily_metrics;

-- 3. Compare with the same day last year
SELECT
    d.date,
    d.revenue,
    ly.revenue AS revenue_last_year,
    d.revenue - ly.revenue AS yoy_change,
    ROUND(100.0 * (d.revenue - ly.revenue) / NULLIF(ly.revenue, 0), 2) AS yoy_pct
FROM daily_metrics d
LEFT JOIN daily_metrics ly ON ly.date = (d.date - INTERVAL '1 year')::date;

-- 4. Flag days far from the average
WITH stats AS (
    SELECT
        AVG(revenue) AS mean,
        STDDEV(revenue) AS stddev
    FROM daily_metrics
)
SELECT
    d.*,
    CASE
        WHEN ABS(d.revenue - s.mean) > 2 * s.stddev THEN 'anomaly'
        ELSE 'normal'
    END AS status
FROM daily_metrics d
CROSS JOIN stats s;`,
    explanation: `The first query builds a row for every day and joins the metrics to it, so days with no data show 0 instead of vanishing. The moving averages use ROWS BETWEEN to look back 6 or 29 rows from the current one.

The yearly comparison joins each day to the same date one year earlier. The last query marks any day that is more than two standard deviations away from the average.`,
    prerequisites: ['PostgreSQL for generate_series and interval arithmetic'],
    gotchas: [
      'The moving averages count rows, not days. Fill the gaps first, or a missing day stretches the window.',
      'Two standard deviations is a rough rule. Data with a trend or a weekly pattern will flag normal days, so compare with a moving average instead.',
    ],
    updatedAt,
  },
  'sql-query-optimization-best-practices': {
    description: 'Rewrite slow query patterns so the database can use an index and read less data',
    code: `-- Slow: reads every column
SELECT * FROM large_table;

-- Better: only the columns you need
SELECT id, name, email FROM large_table;

-- Slow: a function hides the column from its index
SELECT * FROM orders WHERE DATE(created_at) = '2024-01-15';

-- Better: a range on the plain column
SELECT * FROM orders
WHERE created_at >= '2024-01-15'
  AND created_at < '2024-01-16';

-- Can be slow: OR across two columns
SELECT * FROM users WHERE email = 'test@example.com' OR phone = '1234567890';

-- Often better: each half uses its own index
SELECT * FROM users WHERE email = 'test@example.com'
UNION ALL
SELECT * FROM users
WHERE phone = '1234567890'
  AND email IS DISTINCT FROM 'test@example.com';

-- Risky: returns nothing if the subquery has a NULL
SELECT * FROM orders WHERE customer_id NOT IN (SELECT id FROM deleted_customers);

-- Better: NOT EXISTS
SELECT o.* FROM orders o
WHERE NOT EXISTS (SELECT 1 FROM deleted_customers d WHERE d.id = o.customer_id);

-- Check the plan
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM orders WHERE customer_id = 123;`,
    explanation: `Selecting only the columns you need means less data to read and send. Wrapping an indexed column in a function such as DATE() hides it from a normal index, while a plain range on the column can use it.

NOT EXISTS is safer than NOT IN as well as easier to optimise, because NOT IN returns nothing when the subquery contains a NULL. Always confirm a rewrite with EXPLAIN, since the planner may already do the better thing.`,
    prerequisites: ['The EXPLAIN options and IS DISTINCT FROM are written for PostgreSQL'],
    gotchas: [
      'UNION ALL keeps duplicates, so the second half has to exclude rows the first half already returned. IS DISTINCT FROM also keeps rows where the email is NULL.',
      'Test with a realistic amount of data. On a small table the planner reads the whole table whatever you write.',
    ],
    updatedAt,
  },
  'sql-cohort-retention-analysis': {
    description: 'Group customers by first purchase month and measure how many come back',
    code: `WITH first_purchase AS (
    SELECT
        customer_id,
        MIN(DATE_TRUNC('month', order_date)) AS cohort_month
    FROM orders
    GROUP BY customer_id
),
monthly_activity AS (
    SELECT
        f.cohort_month,
        DATE_TRUNC('month', o.order_date) AS activity_month,
        COUNT(DISTINCT o.customer_id) AS active_customers
    FROM first_purchase f
    JOIN orders o ON f.customer_id = o.customer_id
    GROUP BY f.cohort_month, DATE_TRUNC('month', o.order_date)
),
cohort_size AS (
    SELECT cohort_month, COUNT(*) AS cohort_size
    FROM first_purchase
    GROUP BY cohort_month
)
SELECT
    m.cohort_month,
    m.activity_month,
    EXTRACT(YEAR FROM AGE(m.activity_month, m.cohort_month)) * 12
      + EXTRACT(MONTH FROM AGE(m.activity_month, m.cohort_month)) AS months_since_first,
    m.active_customers,
    c.cohort_size,
    ROUND(100.0 * m.active_customers / c.cohort_size, 2) AS retention_rate
FROM monthly_activity m
JOIN cohort_size c ON m.cohort_month = c.cohort_month
ORDER BY m.cohort_month, months_since_first;`,
    explanation: `first_purchase finds the month each customer first ordered, which is their cohort. monthly_activity counts how many customers of each cohort ordered in each later month, and cohort_size counts how many started. Dividing the two gives the retention rate.

Month 0 is always 100% because it is the month everyone in the cohort first bought something.`,
    prerequisites: ['PostgreSQL for DATE_TRUNC and AGE'],
    gotchas: [
      'EXTRACT(MONTH FROM AGE(...)) restarts at 0 after a year, so the years are multiplied by 12 and added.',
      'The newest month is still in progress, so its retention looks lower than it will be. Leave it out of charts.',
    ],
    updatedAt,
  },
  'sql-data-masking-for-privacy': {
    description: 'Hide emails, phone numbers and card numbers behind a view, and mask by role',
    explanation: `The view returns the same rows as the table with the sensitive parts cut out. Give people access to the view and not to the table, so they can still count and group without seeing the real values.

The function returns the full value, a short prefix or only stars, depending on the role passed in.`,
    prerequisites: ['PostgreSQL for SPLIT_PART and the PL/pgSQL function'],
    gotchas: [
      'The view protects nothing if people can still read the customers table. Revoke that access.',
      'Masked rows can still point to a person when city, state and age range are combined. Drop columns nobody needs.',
      'The function trusts the role it is given. In a real view, pass current_user or check pg_has_role() instead of a value the caller chooses.',
    ],
    updatedAt,
  },
  // --- python ---
  'python-logging-configuration-for-data-pipelines': {
    description: 'Write log messages to the screen and to a file that never grows too large',
    code: `import logging
from logging.handlers import RotatingFileHandler


def setup_logger(name, log_file, level=logging.INFO):
    logger = logging.getLogger(name)
    logger.setLevel(level)
    if logger.handlers:  # already set up
        return logger

    formatter = logging.Formatter("%(asctime)s - %(name)s - %(levelname)s - %(message)s")

    # New file at 10 MB, keep the last 5
    file_handler = RotatingFileHandler(log_file, maxBytes=10 * 1024 * 1024, backupCount=5)
    console = logging.StreamHandler()

    for handler in (file_handler, console):
        handler.setFormatter(formatter)
        logger.addHandler(handler)

    return logger


logger = setup_logger("pipeline", "pipeline.log")
logger.info("Pipeline started")`,
    explanation: `A logger can send every message to several places, called handlers. Here one writes to the screen and one to a file. RotatingFileHandler starts a new file at 10 MB and keeps the last five.

The formatter adds the time, the logger's name and the level to each line, which makes the file easy to search.`,
    gotchas: [
      'The check for existing handlers matters. Without it, calling setup_logger twice prints every message twice.',
      "Use logger.exception(\"...\") inside an except block. It adds the full error trace to the log.",
    ],
    updatedAt,
  },
  'python-data-validation-with-pydantic': {
    description: 'Check incoming records against a model and get clear errors for bad ones',
    code: `from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, ValidationError, field_validator


class OrderRecord(BaseModel):
    order_id: str
    customer_id: str
    amount: float = Field(gt=0)
    order_date: datetime
    status: Literal["pending", "completed", "cancelled"]
    items: list[str]

    @field_validator("order_id")
    @classmethod
    def check_order_id(cls, value):
        if not value.startswith("ORD"):
            raise ValueError("Order ID must start with ORD")
        return value


try:
    order = OrderRecord(
        order_id="123",
        customer_id="CUST456",
        amount=-5,
        order_date="2024-01-15T10:30:00",
        status="pending",
        items=["item1", "item2"],
    )
except ValidationError as e:
    for error in e.errors():
        print(error["loc"][0], "-", error["msg"])`,
    explanation: `The class lists each field with its type. Pydantic converts what it safely can, such as a date written as text, and rejects the rest. Field(gt=0) and Literal cover simple rules, and field_validator runs your own check.

ValidationError lists every problem at once, with the name of the field and the reason.`,
    prerequisites: ['pydantic 2'],
    gotchas: [
      "By default Pydantic converts \"99.99\" to a number. Set model_config = ConfigDict(strict=True) to refuse that.",
      'Pydantic 1 used @validator. It still runs in version 2 but is deprecated.',
    ],
    updatedAt,
  },
  'python-context-manager-for-database-connections': {
    description: 'Open a connection, commit or roll back, and always close it',
    code: `from contextlib import contextmanager
import os

import psycopg2


@contextmanager
def get_db_connection(**settings):
    conn = psycopg2.connect(**settings)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


with get_db_connection(
    host="localhost",
    dbname="mydb",
    user="app_user",
    password=os.environ["DB_PASSWORD"],
) as conn:
    with conn.cursor() as cursor:
        cursor.execute("SELECT * FROM orders WHERE customer_id = %s", (42,))
        rows = cursor.fetchall()`,
    explanation: `Everything before yield runs when the with block starts, and the rest runs when it ends. If the block finishes, the changes are committed. If anything fails inside it, they are rolled back and the error is raised again.

finally closes the connection in both cases, so a failed query never leaves one open.`,
    prerequisites: ['psycopg2 (pip install psycopg2-binary)'],
    gotchas: [
      "Using psycopg2's own connection in a with block commits or rolls back, but does not close it. That is the reason for this helper.",
      'Pass values as parameters, as in the example. Never build the SQL with an f-string.',
      'Opening a connection is slow. In a web app, take one from a pool instead.',
    ],
    updatedAt,
  },
  'python-pandas-data-profiling': {
    title: 'Python pandas Data Profile Function',
    description: 'Get size, missing values, duplicates and number ranges of a DataFrame in one call',
    code: `import json

import pandas as pd


def profile_dataframe(df):
    missing = df.isnull().sum()
    return {
        "rows": len(df),
        "columns": len(df.columns),
        "types": df.dtypes.astype(str).to_dict(),
        "missing": missing.to_dict(),
        "missing_pct": (missing / len(df) * 100).round(2).to_dict(),
        "duplicate_rows": int(df.duplicated().sum()),
        "memory_mb": round(df.memory_usage(deep=True).sum() / 1024**2, 2),
        "numbers": df.select_dtypes("number").describe().to_dict(),
    }


df = pd.read_csv("data.csv")
print(json.dumps(profile_dataframe(df), indent=2, default=str))`,
    explanation: `The function collects the first facts you want about a new file: how big it is, the type of each column, how many values are missing and how many rows repeat. describe() adds the average, spread and range of the number columns.

The result is a plain dictionary, so you can print it, save it as JSON or compare it with yesterday's.`,
    prerequisites: ['pandas'],
    gotchas: [
      "json.dumps can't write numpy numbers or pandas types. default=str turns them into text.",
      'memory_usage(deep=True) reads every text value, so it takes a while on a large frame.',
    ],
    updatedAt,
  },
  'python-ml-train-test-split-with-stratification': {
    title: 'Train, Validation and Test Split with Stratification',
    description: 'Split data so every part has the same share of each class',
    code: `from sklearn.model_selection import train_test_split

# Two parts: 80% train, 20% test
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, stratify=y, random_state=42
)

# Three parts: 70% train, 15% validation, 15% test
X_train, X_rest, y_train, y_rest = train_test_split(
    X, y, test_size=0.3, stratify=y, random_state=42
)
X_val, X_test, y_val, y_test = train_test_split(
    X_rest, y_rest, test_size=0.5, stratify=y_rest, random_state=42
)

print(f"Train: {len(X_train)}, Validation: {len(X_val)}, Test: {len(X_test)}")`,
    explanation: `stratify=y keeps the class shares the same in both parts. That matters when one class is rare, since a plain random split can leave almost none of it in the test set.

For three parts, split twice. The first split keeps 70% for training, and the second cuts the remaining 30% in half for validation and test.`,
    prerequisites: ['scikit-learn'],
    gotchas: [
      'Stratifying needs at least two rows of every class, and enough for each part.',
      "Don't split rows from the same customer or period at random. Use GroupShuffleSplit for customers and split by date for time series.",
      'Fit scalers and encoders on the training part only.',
    ],
    updatedAt,
  },
  'python-ml-pipeline-with-preprocessing': {
    description: 'Fill missing values, scale and train in one object',
    explanation: `A Pipeline runs its steps in order. fit() learns the medians and the scaling from the training data and then trains the model. predict() applies the same medians and scaling to new data, so you can't forget a step or use the wrong numbers.

You can save the whole pipeline as one file and use it in production.`,
    prerequisites: ['scikit-learn'],
    gotchas: [
      'This works for number columns only. Use a ColumnTransformer when you also have text columns.',
      "A random forest doesn't need scaling. The step is here because models such as logistic regression do.",
    ],
    updatedAt,
  },
  'python-cross-validation-for-model-evaluation': {
    description: 'Test a model on five different splits to get a score you can trust',
    explanation: `With cv=5 the data is cut into five parts. The model trains on four and is tested on the fifth, five times. The average is a steadier score than one split gives, and the spread shows how much it depends on the split.

cross_validate does the same for several measures at once.`,
    prerequisites: ['scikit-learn'],
    gotchas: [
      'precision, recall and f1 work for two classes. For more, use precision_macro, recall_macro and f1_macro.',
      'Put preprocessing in a Pipeline and pass that in. Scaling the whole data set first lets information from the test part leak into training.',
      'Use TimeSeriesSplit for data over time, so the model never trains on the future.',
    ],
    updatedAt,
  },
  'python-feature-engineering-with-pandas': {
    description: 'Make date, group, log and ratio columns for a model',
    code: `import numpy as np
import pandas as pd

# Parts of a date
df['year'] = df['date'].dt.year
df['month'] = df['date'].dt.month
df['day_of_week'] = df['date'].dt.day_of_week  # Monday = 0
df['is_weekend'] = df['day_of_week'].isin([5, 6]).astype(int)

# Groups instead of exact values
df['age_group'] = pd.cut(
    df['age'],
    bins=[0, 18, 35, 50, 100],
    labels=['youth', 'adult', 'middle', 'senior'],
)

# Make very large values less dominant (log1p also handles 0)
df['log_income'] = np.log1p(df['income'])

# A ratio of two columns
df['price_per_sqft'] = df['price'] / df['square_feet']

# One yes/no column per category
df = pd.get_dummies(df, columns=['category'], prefix='cat')`,
    explanation: `Models only see numbers, so useful facts have to become columns. The date is split into parts, age is cut into groups, and the log makes very large incomes less dominant. A ratio such as price per square foot often says more than the two numbers alone.

get_dummies turns a text column into one yes or no column per value.`,
    prerequisites: ['pandas and numpy'],
    gotchas: [
      'pd.cut leaves out the lowest edge, so an age of exactly 0 becomes missing. Pass include_lowest=True.',
      'Dividing by a square_feet of 0 gives infinity. Replace zeros with missing values first.',
      "get_dummies makes different columns for training and new data when the values differ. In a real model, use OneHotEncoder(handle_unknown=\"ignore\").",
    ],
    updatedAt,
  },
  'python-handle-imbalanced-classification': {
    description: 'Train on data where one class is rare, with SMOTE or class weights',
    code: `from imblearn.over_sampling import SMOTE
from imblearn.pipeline import Pipeline
from imblearn.under_sampling import RandomUnderSampler
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import classification_report

# Option 1: no resampling, mistakes on the rare class count more
model = RandomForestClassifier(class_weight="balanced", random_state=42)
model.fit(X_train, y_train)
print(classification_report(y_test, model.predict(X_test)))

# Option 2: add rare rows, then remove some common ones
pipeline = Pipeline([
    ("over", SMOTE(sampling_strategy=0.5, random_state=42)),    # rare = 50% of common
    ("under", RandomUnderSampler(sampling_strategy=0.8, random_state=42)),  # then 80%
    ("model", RandomForestClassifier(random_state=42)),
])
pipeline.fit(X_train, y_train)
print(classification_report(y_test, pipeline.predict(X_test)))`,
    explanation: `If only 2% of rows are fraud, a model can be 98% accurate by never finding any. SMOTE adds made-up examples of the rare class between real ones. The pipeline here adds some and then removes part of the large class.

class_weight="balanced" changes no data. It makes mistakes on the rare class count more, and it is the simplest thing to try first.`,
    prerequisites: ['scikit-learn and imbalanced-learn'],
    gotchas: [
      'Resample the training data only. The imbalanced-learn pipeline takes care of that, also during cross-validation.',
      "Don't judge the model by accuracy. Look at recall, precision or the precision-recall curve.",
      'SMOTE needs numbers without missing values, and at least six rows of the rare class with its default settings.',
    ],
    updatedAt,
  },
  'python-hyperparameter-tuning-with-gridsearch': {
    title: 'Hyperparameter Tuning with GridSearchCV',
    description: 'Try many model settings and keep the best one',
    explanation: `GridSearchCV trains the model with every combination in the list. Here that is 3 x 4 x 3 = 36 combinations, each tested on 5 splits, so 180 trainings. RandomizedSearchCV tries only 20 random combinations, which finds a good one much sooner when the list is long.

Afterwards the search object is a model trained again on all the training data with the best settings, so you can call predict on it.`,
    prerequisites: ['scikit-learn'],
    gotchas: [
      'best_score_ is a little too good, because the settings were chosen on it. Report the score on a separate test set.',
      "scoring='f1' needs two classes labelled 0 and 1. Use 'f1_macro' for more.",
      'n_jobs=-1 uses every processor core and copies the data for each one, which can fill the memory.',
    ],
    updatedAt,
  },
  'python-save-and-load-ml-models': {
    description: 'Save a trained model with its details and load it again later',
    code: `from datetime import datetime, timezone

import joblib
import sklearn

# Save the model with what you need to use it later
joblib.dump(
    {
        "model": model,
        "features": list(X_train.columns),
        "accuracy": model.score(X_test, y_test),
        "sklearn_version": sklearn.__version__,
        "trained_at": datetime.now(timezone.utc).isoformat(),
    },
    "model.joblib",
)

# Load it and predict
saved = joblib.load("model.joblib")
predictions = saved["model"].predict(X_test[saved["features"]])`,
    explanation: `joblib writes the trained model to a file, and it handles the large arrays inside scikit-learn models well. Saving a dictionary keeps the feature names, the score and the library version next to the model, so you still know later what it expects.

Selecting the columns by the saved list makes sure they are in the right order.`,
    prerequisites: ['scikit-learn and joblib'],
    gotchas: [
      'Only load files you trust. Opening a joblib or pickle file can run any code hidden in it.',
      'A model saved with one scikit-learn version may not work in another. Install the same version where you load it.',
    ],
    updatedAt,
  },
  'python-confusion-matrix-and-classification-report': {
    description: 'See which classes a model mixes up and how good it is at each',
    explanation: `In the matrix, each row is a true class and each column is what the model said. Numbers on the diagonal are right, and the others show which classes get mixed up.

The report gives precision (how many of its positives were right) and recall (how many real positives it found) for every class. The weighted scores combine them by class size.`,
    prerequisites: ['scikit-learn and matplotlib'],
    gotchas: [
      'scikit-learn puts the true class in rows. Some other tools do the opposite.',
      "Weighted averages hide a weak rare class. Look at its own line, or use average='macro'.",
    ],
    updatedAt,
  },
  'python-feature-importance-analysis': {
    description: 'Find out which columns a tree model relies on and plot the top ten',
    explanation: `A random forest records how much each column helped to separate the classes. The values add up to 1, and the chart shows the ten largest with the biggest at the top.

This tells you what the model uses. It doesn't tell you what causes the outcome.`,
    prerequisites: ['scikit-learn, pandas and matplotlib'],
    gotchas: [
      'This measure favours columns with many different values, such as an id. Check with permutation_importance on the test data.',
      'Two columns that carry the same information share the score, so both can look unimportant.',
    ],
    updatedAt,
  },
  'python-data-profiling-with-pandas-profiling': {
    title: 'pandas Profiling Report with ydata-profiling',
    description: 'Create an HTML report on every column of a DataFrame in a few lines',
    code: `import pandas as pd
from ydata_profiling import ProfileReport

df = pd.read_csv("data.csv")

# Full report as a web page
profile = ProfileReport(df, title="Data Quality Report")
profile.to_file("report.html")

# Faster, for large files
quick = ProfileReport(df, minimal=True)
quick.to_file("quick_report.html")

# Use the numbers in code
table = profile.get_description().table
print("Rows:", table["n"])
print("Missing cells:", table["n_cells_missing"])
print("Duplicate rows:", table["n_duplicates"])`,
    explanation: `ProfileReport looks at every column and writes one web page with types, missing values, ranges, most common values, correlations and warnings. It is a quick first look at a file you don't know.

minimal=True leaves out the slow parts, such as correlations. The numbers are also available in code, so a script can check them.`,
    prerequisites: ['ydata-profiling (the new name of pandas-profiling), and setuptools below 81 on newer Python versions'],
    gotchas: [
      'The package was renamed. pip install pandas-profiling gives an old version that no longer gets updates.',
      'The report shows sample rows from your data. Pass sensitive=True before you share it.',
      'The full report is slow on large files. Use minimal=True or a sample.',
    ],
    updatedAt,
  },
  'python-langchain-advanced-text-splitting': {
    title: 'LangChain Text Splitting',
    description: 'Cut documents into chunks by paragraph, by tokens or by Markdown heading',
    code: `from langchain_core.documents import Document
from langchain_text_splitters import (
    MarkdownHeaderTextSplitter,
    RecursiveCharacterTextSplitter,
)

text = open("guide.md", encoding="utf-8").read()
documents = [Document(page_content=text, metadata={"source": "guide.md"})]

# By characters: paragraphs first, then lines, then words
splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=200)
chunks = splitter.split_documents(documents)

# By tokens, to stay under a model's limit
token_splitter = RecursiveCharacterTextSplitter.from_tiktoken_encoder(
    encoding_name="o200k_base", chunk_size=512, chunk_overlap=50
)
token_chunks = token_splitter.split_documents(documents)

# By Markdown heading: the headings are kept as metadata
md_splitter = MarkdownHeaderTextSplitter([("#", "title"), ("##", "section")])
sections = md_splitter.split_text(text)

# Number the chunks so you can find them again
for i, chunk in enumerate(chunks):
    chunk.metadata["chunk_id"] = i

print(len(chunks), len(token_chunks), len(sections))`,
    explanation: `The recursive splitter tries to cut at a blank line first, then at a line break, then at a space. Paragraphs stay together where they fit. The overlap repeats the end of one chunk at the start of the next, so a sentence on the border isn't lost.

Use the token version when you must stay under a model's limit, and the Markdown version to keep the heading of each section with its text.`,
    prerequisites: ['langchain-text-splitters, and tiktoken for the token version'],
    gotchas: [
      'chunk_size counts characters in the first splitter and tokens in the second. In English, 1000 characters is about 250 tokens.',
      'Smaller chunks are found more precisely but carry less context. Try a few sizes with your own questions.',
    ],
    updatedAt,
  },
  'python-langchain-output-parsers': {
    description: "Turn a model's text answer into an object or a list",
    code: `from langchain_core.output_parsers import CommaSeparatedListOutputParser, PydanticOutputParser
from langchain_core.prompts import PromptTemplate
from langchain_openai import ChatOpenAI
from pydantic import BaseModel, Field


class Person(BaseModel):
    name: str = Field(description="person's name")
    age: int = Field(description="person's age")
    occupation: str = Field(description="person's job")


llm = ChatOpenAI(model="gpt-6-luna")

# An object with checked types
parser = PydanticOutputParser(pydantic_object=Person)
prompt = PromptTemplate.from_template(
    "Extract the person's details.\\n{format_instructions}\\n{text}",
    partial_variables={"format_instructions": parser.get_format_instructions()},
)
person = (prompt | llm | parser).invoke({"text": "John is 30 and works as an engineer"})
print(person.name, person.age, person.occupation)

# A plain list
list_parser = CommaSeparatedListOutputParser()
list_prompt = PromptTemplate.from_template(
    "List 5 {topic}.\\n{format_instructions}",
    partial_variables={"format_instructions": list_parser.get_format_instructions()},
)
print((list_prompt | llm | list_parser).invoke({"topic": "data formats"}))`,
    explanation: `A parser does two things. It writes instructions for the model that describe the format you want, and it turns the reply into Python values. PydanticOutputParser gives you an object with checked types, and the list parser splits a comma-separated reply.

If your model supports it, llm.with_structured_output(Person) is simpler and more reliable, since the model is made to follow the format.`,
    prerequisites: ['langchain-core and langchain-openai, and an OpenAI API key'],
    gotchas: [
      'A model can still reply in the wrong format. The parser then raises OutputParserException, so catch it and ask again.',
      'The instructions are added to every prompt and use up tokens.',
    ],
    updatedAt,
  },
  'python-prompt-engineering-best-practices': {
    title: 'Prompt Examples: Clear, Few-Shot, Step by Step and Role',
    description: 'Four prompt patterns you can copy and change',
    code: `# Vague: the model has to guess what you want
vague_prompt = "Tell me about data"

# Clear: task, contents and length
clear_prompt = """
Explain the difference between batch and stream processing.
Include:
1. The main idea of each
2. When to use it
3. One example tool for each

Keep it under 200 words.
"""

# Few-shot: show finished examples
few_shot_prompt = """
Turn each question into SQL.

Q: Show all customers
A: SELECT * FROM customers;

Q: Count orders by customer
A: SELECT customer_id, COUNT(*) FROM orders GROUP BY customer_id;

Q: Find customers who spent over $1000
A:"""

# Step by step: ask for the working, then the answer
steps_prompt = """
A job reads 100 GB per hour and has 600 GB left.
How long does it take after we double its speed?

Show each step, then give the answer on its own line.
"""

# Role: say who is reviewing and what to look at
role_prompt = """
You are a senior data architect. Review the design between the tags.
Look at scaling, failure handling and cost.
List the three biggest problems first.

<design>
{design}
</design>
"""`,
    explanation: `A clear prompt says what you want, what to include and how long it should be. A few-shot prompt shows two or three finished examples, and the model continues in the same style. Asking for the steps helps with sums and logic. A role with a list of what to look at gives a more focused review.

Start with a clear prompt. Add examples only when the format comes out wrong.`,
    gotchas: [
      'The model copies everything in your examples, mistakes included. Check them first.',
      "Reasoning models already think in steps, so \"step by step\" adds little there.",
      'Put text from users between clear marks and tell the model to treat it as data. It can contain instructions of its own.',
    ],
    updatedAt,
  },
  'python-openai-token-counting-and-cost-estimation': {
    description: 'Count the tokens in a text and work out what a request can cost',
    code: `import tiktoken


def count_tokens(text, encoding="o200k_base"):
    return len(tiktoken.get_encoding(encoding).encode(text))


def estimate_cost(prompt, max_output_tokens, input_price, output_price):
    """Prices are in dollars per 1 million tokens."""
    input_tokens = count_tokens(prompt)
    cost = (input_tokens * input_price + max_output_tokens * output_price) / 1_000_000
    return input_tokens, cost


tokens, cost = estimate_cost(
    "Explain PySpark in detail",
    max_output_tokens=1000,
    input_price=1.00,   # example prices: use the current ones
    output_price=4.00,
)
print(f"{tokens} input tokens, at most \${cost:.4f}")`,
    explanation: `Models charge per token, and a token is about four characters of English. tiktoken splits the text the way the model does, so the count for plain text matches. The answer's length isn't known yet, so max_output_tokens gives the most it can cost.

Prices change often, so you pass them in. Take the current ones from the OpenAI pricing page.`,
    prerequisites: ['tiktoken'],
    gotchas: [
      'A chat request adds a few tokens per message for its structure, and tools and images count too. The usage field of the response has the exact number.',
      'tiktoken downloads its word list the first time, so that run needs an internet connection.',
      'Reasoning models also charge for thinking tokens that you never see, as output.',
    ],
    updatedAt,
  },
  'python-faiss-vector-search': {
    description: 'Find the closest vectors in memory, exactly or faster with clusters',
    code: `import faiss
import numpy as np

rng = np.random.default_rng(42)
dimension = 128
vectors = rng.random((10_000, dimension), dtype="float32")
query = rng.random((1, dimension), dtype="float32")

# Exact search: compares with every vector
index = faiss.IndexFlatL2(dimension)
index.add(vectors)
distances, ids = index.search(query, 5)

for distance, i in zip(distances[0], ids[0]):
    print(f"vector {i}: distance {distance:.4f}")

# Faster search: looks only in the closest clusters
clusters = 100
quantizer = faiss.IndexFlatL2(dimension)
index_ivf = faiss.IndexIVFFlat(quantizer, dimension, clusters)
index_ivf.train(vectors)
index_ivf.add(vectors)
index_ivf.nprobe = 10
distances, ids = index_ivf.search(query, 5)`,
    explanation: `IndexFlatL2 compares your query with every vector, so the answer is exact. It is fast enough for up to a few hundred thousand vectors.

IndexIVFFlat first sorts the vectors into clusters and then searches only the closest ones. nprobe is how many clusters it looks at: a higher number finds more of the true matches but takes longer.`,
    prerequisites: ['faiss-cpu and numpy'],
    gotchas: [
      'The vectors must be float32 in a two-dimensional array.',
      'L2 distance is smaller for closer vectors. For cosine similarity, call faiss.normalize_L2 on all vectors and use IndexFlatIP, where larger is closer.',
      'Train the cluster index on real data, with at least 39 vectors per cluster, or FAISS prints a warning and the clusters are poor.',
    ],
    updatedAt,
  },
  'python-weaviate-vector-database': {
    description: 'Store text in Weaviate and search it by meaning or by meaning and keywords',
    code: `import os

import weaviate
from weaviate.classes.config import Configure, DataType, Property

headers = {"X-OpenAI-Api-Key": os.environ["OPENAI_API_KEY"]}

with weaviate.connect_to_local(headers=headers) as client:
    # Create the collection once
    if not client.collections.exists("Document"):
        client.collections.create(
            "Document",
            vector_config=Configure.Vectors.text2vec_openai(),
            properties=[
                Property(name="content", data_type=DataType.TEXT),
                Property(name="source", data_type=DataType.TEXT),
            ],
        )

    documents = client.collections.use("Document")
    documents.data.insert({"content": "PySpark is great for big data", "source": "blog.txt"})

    # Search by meaning
    result = documents.query.near_text(query="processing large files", limit=5)
    for item in result.objects:
        print(item.properties["content"])

    # Meaning and keywords together
    result = documents.query.hybrid(query="PySpark", alpha=0.5, limit=5)`,
    explanation: `A collection holds your objects. With the text2vec_openai setting Weaviate creates the vectors itself, both when you add text and when you search, so you only send text.

near_text finds objects with a similar meaning. hybrid mixes that with a normal keyword search, and alpha sets the balance: 0 is only keywords and 1 is only meaning.`,
    prerequisites: ['weaviate-client 4.16 or newer, a running Weaviate server with the OpenAI module, and an OpenAI API key'],
    gotchas: [
      "Version 4 of the client replaced weaviate.Client and its query builder. Older examples don't run any more.",
      'Close the client when you are done. The with block does it for you.',
      'Hybrid search is the better choice for names and codes, which a search by meaning often misses.',
    ],
    updatedAt,
  },
  'python-qdrant-vector-search-engine': {
    title: 'Qdrant Vector Search with a Filter',
    description: 'Store vectors with extra fields and search only the ones that match a filter',
    code: `from qdrant_client import QdrantClient
from qdrant_client.models import (
    Distance, FieldCondition, Filter, MatchValue, PointStruct, VectorParams
)

client = QdrantClient(":memory:")  # server: QdrantClient(url="http://localhost:6333")

client.create_collection(
    collection_name="documents",
    vectors_config=VectorParams(size=4, distance=Distance.COSINE),
)

client.upsert(
    collection_name="documents",
    points=[
        PointStruct(id=1, vector=[0.9, 0.1, 0.1, 0.2],
                    payload={"text": "Spark tuning", "category": "tech"}),
        PointStruct(id=2, vector=[0.1, 0.9, 0.2, 0.1],
                    payload={"text": "Cell biology", "category": "science"}),
        PointStruct(id=3, vector=[0.7, 0.3, 0.1, 0.4],
                    payload={"text": "SQL joins", "category": "tech"}),
    ],
)

# Closest points in the "tech" category
result = client.query_points(
    collection_name="documents",
    query=[0.8, 0.2, 0.1, 0.3],
    query_filter=Filter(
        must=[FieldCondition(key="category", match=MatchValue(value="tech"))]
    ),
    limit=5,
)

for point in result.points:
    print(f"{point.score:.3f} {point.payload['text']}")`,
    explanation: `A collection has a fixed vector size and a way to measure distance. Each point has an id, a vector and a payload, which holds any extra fields you want back or want to filter on.

query_points returns the closest points. The filter is applied during the search, so you still get up to five results that match it. ":memory:" runs Qdrant inside Python, which is handy for trying it out.`,
    prerequisites: ['qdrant-client 1.10 or newer'],
    gotchas: [
      'The size must match your embedding model exactly, or Qdrant refuses the points.',
      'On a server, create a payload index for the fields you filter on. Filters are slow without one on large collections.',
      'client.search was replaced by client.query_points.',
    ],
    updatedAt,
  },
  'python-vector-similarity-metrics-comparison': {
    description: 'Compare two vectors with cosine, dot product, Euclidean and Manhattan',
    code: `import numpy as np

a = np.array([1, 2, 3, 4, 5])
b = np.array([2, 3, 4, 5, 6])

# Higher = more similar
dot = np.dot(a, b)
cosine = dot / (np.linalg.norm(a) * np.linalg.norm(b))

# Lower = more similar
euclidean = np.linalg.norm(a - b)
manhattan = np.abs(a - b).sum()

print(f"Cosine similarity:  {cosine:.4f}")
print(f"Dot product:        {dot}")
print(f"Euclidean distance: {euclidean:.4f}")
print(f"Manhattan distance: {manhattan}")`,
    explanation: `Cosine similarity looks only at the direction, so a long and a short text about the same thing score high. The dot product also grows with the length of the vectors. Euclidean is the straight-line distance, and Manhattan adds up the difference in each dimension.

Use cosine or the dot product for text embeddings. When the vectors have length 1, as OpenAI's do, both rank results in the same order.`,
    prerequisites: ['numpy'],
    gotchas: [
      'Cosine similarity runs from -1 to 1, and higher is closer. For the two distances, lower is closer.',
      'Use the measure your embedding model was trained with. Its documentation says which.',
      'A vector of all zeros has no direction, so cosine divides by zero.',
    ],
    updatedAt,
  },
  'python-great-expectations-data-validation': {
    description: 'Describe what good data looks like and check a DataFrame against it',
    code: `import great_expectations as gx
import great_expectations.expectations as gxe
import pandas as pd

df = pd.read_csv("orders.csv")

# Tell Great Expectations about the DataFrame
context = gx.get_context()
batch = (
    context.data_sources.add_pandas("pandas")
    .add_dataframe_asset("orders")
    .add_batch_definition_whole_dataframe("all rows")
    .get_batch(batch_parameters={"dataframe": df})
)

# The rules
suite = gx.ExpectationSuite(
    name="orders",
    expectations=[
        gxe.ExpectTableRowCountToBeBetween(min_value=1, max_value=10_000),
        gxe.ExpectColumnValuesToNotBeNull(column="customer_id"),
        gxe.ExpectColumnValuesToBeUnique(column="order_id"),
        gxe.ExpectColumnValuesToBeInSet(
            column="status", value_set=["pending", "completed", "cancelled"]
        ),
        gxe.ExpectColumnValuesToBeBetween(column="amount", min_value=0),
    ],
)

# Check them
results = batch.validate(suite)
print("All passed:", results.success)
for r in results.results:
    if not r.success:
        print("Failed:", r.expectation_config.type, r.expectation_config.kwargs.get("column"))`,
    explanation: `Each expectation is one rule about the data, such as "customer_id is never missing". A suite groups the rules, and validating the batch checks them all. The result says which ones failed and shows some of the bad values.

You can keep the suite next to your pipeline and stop the run when success is False.`,
    prerequisites: ['great_expectations 1.x and pandas'],
    gotchas: [
      'Version 1 changed almost every function name. Code with context.sources or validator.expect_... is for the old version.',
      'Missing values are skipped by most rules. Add ExpectColumnValuesToNotBeNull where a value is required.',
    ],
    updatedAt,
  },
  'python-schema-validation-with-pandera': {
    description: 'Check column types and allowed values of a DataFrame, and list every bad row',
    code: `import pandas as pd
import pandera.pandas as pa

schema = pa.DataFrameSchema(
    {
        "customer_id": pa.Column(int, pa.Check.gt(0), unique=True),
        "email": pa.Column(str, pa.Check.str_matches(r"^[\\w.+-]+@[\\w-]+\\.[\\w.]+$")),
        "age": pa.Column(int, pa.Check.in_range(18, 120)),
        "status": pa.Column(str, pa.Check.isin(["active", "inactive", "suspended"])),
        "created_at": pa.Column(pa.DateTime, coerce=True),
    },
    strict=True,  # no extra columns
)

df = pd.read_csv("customers.csv")

try:
    df = schema.validate(df, lazy=True)
    print("All rows are valid")
except pa.errors.SchemaErrors as err:
    print(err.failure_cases[["column", "check", "failure_case", "index"]])


# Check the input of a function
@pa.check_input(schema)
def active_customers(df: pd.DataFrame) -> pd.DataFrame:
    return df[df["status"] == "active"]`,
    explanation: `The schema lists each column with its type and rules. validate returns the DataFrame when everything fits and raises an error when it doesn't. lazy=True collects all problems first, and failure_cases is a table of them with the column, the rule and the bad value.

The decorator checks the input every time the function is called.`,
    prerequisites: ["pandera with pandas (pip install \"pandera[pandas]\")"],
    gotchas: [
      'Values from a CSV file arrive as text. coerce=True converts the date column before it is checked.',
      "strict=True also rejects columns you didn't list. Leave it out if extra columns are fine.",
      'Import pandera.pandas. The older import pandera as pa gives a warning in current versions.',
    ],
    updatedAt,
  },
  'python-data-quality-monitoring-dashboard': {
    title: 'Track Data Quality Between Runs with pandas',
    description: 'Save row count, missing values and duplicates for each run and compare with the last',
    code: `from datetime import datetime, timezone
import json
from pathlib import Path

import pandas as pd

HISTORY = Path("quality_history.jsonl")


def record_quality(df, dataset):
    current = {
        "time": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "dataset": dataset,
        "rows": len(df),
        "complete_pct": round(float(df.notna().mean().mean() * 100), 2),
        "duplicate_rows": int(df.duplicated().sum()),
    }

    # Compare with the last run of the same data set
    lines = HISTORY.read_text().splitlines() if HISTORY.exists() else []
    runs = [r for r in map(json.loads, lines) if r["dataset"] == dataset]
    if runs:
        current["rows_change"] = current["rows"] - runs[-1]["rows"]
        current["complete_change"] = round(current["complete_pct"] - runs[-1]["complete_pct"], 2)

    with HISTORY.open("a") as f:
        f.write(json.dumps(current) + "\\n")
    return current


df = pd.read_csv("data.csv")
print(json.dumps(record_quality(df, "sales"), indent=2))`,
    explanation: `Each run adds one line to a small JSON file with the time, the number of rows, how complete the data is and how many rows repeat. The function then compares the new line with the previous one for the same data set.

A sudden drop in rows or in completeness is often the first sign that something upstream broke.`,
    prerequisites: ['pandas'],
    gotchas: [
      'The first run has nothing to compare with, so the change values are missing.',
      'Row counts move with weekdays and holidays. Compare with the same day last week if your data has a weekly rhythm.',
    ],
    updatedAt,
  },
  'python-sklearn-feature-engineering-pipeline': {
    description: 'Prepare number and text columns differently, then train, in one pipeline',
    explanation: `ColumnTransformer sends each group of columns through its own steps. Numbers get missing values filled with the median and are scaled. Text columns get missing values filled with a word and are turned into one yes or no column per value.

Because it all sits in one pipeline, new data is prepared exactly like the training data.`,
    prerequisites: ['scikit-learn and pandas'],
    gotchas: [
      "Columns you don't list are dropped. Pass remainder='passthrough' to keep them.",
      "handle_unknown='ignore' gives a new city all zeros. Without it, predict fails on a value it has never seen.",
      'A column such as customer_id would create thousands of new columns. Leave it out or use target encoding.',
    ],
    updatedAt,
  },
  'python-target-encoding-for-categorical-features': {
    description: 'Replace a column with many values, such as city, by the average outcome of each value',
    code: `import pandas as pd
from sklearn.preprocessing import TargetEncoder

train_df = pd.DataFrame({
    "city": ["Austin", "Austin", "Boston", "Boston", "Chicago", "Austin", "Boston", "Chicago"],
    "converted": [1, 0, 1, 1, 0, 1, 1, 0],
})
test_df = pd.DataFrame({"city": ["Austin", "Chicago", "Denver"]})  # Denver is new

encoder = TargetEncoder(cv=2)

# Training data: each row is encoded without using its own answer
train_df["city_encoded"] = encoder.fit_transform(train_df[["city"]], train_df["converted"])

# New data: uses the averages of all the training data
test_df["city_encoded"] = encoder.transform(test_df[["city"]])

print(test_df)`,
    explanation: `One column per city would be too many. Target encoding replaces each city with the average result seen for it, pulled towards the overall average when the city has few rows.

fit_transform is careful with the training data. It splits it into parts and encodes each part with averages from the others, so a row never sees its own answer. transform uses the averages of all the training data.`,
    prerequisites: ['scikit-learn 1.3 or newer'],
    gotchas: [
      'Use fit_transform on the training data, not fit followed by transform. Only fit_transform keeps the answer from leaking in.',
      'Cities that were not in the training data get the overall average.',
      'Put the encoder in a Pipeline when you use cross-validation.',
    ],
    updatedAt,
  },
  'python-feature-selection-methods': {
    description: 'Pick the most useful columns in four different ways',
    explanation: `SelectKBest scores each column on its own. f_classif looks for a difference in averages, and mutual_info_classif also finds curved relationships. RFE trains a model, removes the weakest column and repeats. SelectFromModel trains once and keeps the columns above a limit.

Start with SelectKBest because it is quick. RFE is slower but notices columns that only help together.`,
    prerequisites: ['scikit-learn and pandas'],
    gotchas: [
      'Choose the columns on the training data only, best inside a Pipeline. Choosing on all the data makes the test score too good.',
      'The first two methods look at one column at a time, so they can keep two columns that say the same thing.',
      "k can't be larger than the number of columns.",
    ],
    updatedAt,
  },
  'python-mlflow-experiment-tracking': {
    description: 'Record settings, scores and the model of every training run',
    code: `import mlflow
import pandas as pd
from sklearn.ensemble import RandomForestClassifier

mlflow.set_experiment("customer-churn")

with mlflow.start_run(run_name="random-forest-v1") as run:
    params = {"n_estimators": 100, "max_depth": 10}
    mlflow.log_params(params)

    model = RandomForestClassifier(**params, random_state=42)
    model.fit(X_train, y_train)

    mlflow.log_metric("train_accuracy", model.score(X_train, y_train))
    mlflow.log_metric("test_accuracy", model.score(X_test, y_test))

    # The model, with an example of its input
    mlflow.sklearn.log_model(
        model,
        name="model",
        input_example=X_train.head(3),
        skops_trusted_types=["sklearn.tree._tree.Tree"],  # needed for tree models
    )

    # Any other file
    pd.DataFrame({
        "feature": X_train.columns,
        "importance": model.feature_importances_,
    }).to_csv("feature_importance.csv", index=False)
    mlflow.log_artifact("feature_importance.csv")

print("Run ID:", run.info.run_id)`,
    explanation: `Everything inside the with block belongs to one run. The settings, the scores, the trained model and any files are saved together, so you can compare runs later and get back the exact model behind a score.

Run mlflow ui in the same folder and open the address it prints to see the runs in your browser.`,
    prerequisites: ['mlflow 3, scikit-learn and pandas'],
    gotchas: [
      'The run is closed when the with block ends, so keep run.info.run_id in a variable as shown. mlflow.active_run() returns None afterwards.',
      "Newer versions refuse to save types they don't trust. skops_trusted_types lists the ones a tree model needs. A linear model doesn't need it.",
      'Without a tracking server everything is saved on your own computer. Call mlflow.set_tracking_uri to share runs with a team.',
    ],
    updatedAt,
  },
  'python-model-deployment-with-fastapi': {
    description: 'Serve a saved scikit-learn model over HTTP',
    code: `import joblib
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

model = joblib.load("model.joblib")
app = FastAPI(title="Prediction API")


class PredictionInput(BaseModel):
    features: list[float]


class PredictionOutput(BaseModel):
    prediction: str
    probability: float


@app.post("/predict")
def predict(data: PredictionInput) -> PredictionOutput:
    if len(data.features) != model.n_features_in_:
        raise HTTPException(422, f"Send exactly {model.n_features_in_} numbers")

    probabilities = model.predict_proba([data.features])[0]
    best = probabilities.argmax()
    return PredictionOutput(
        prediction=str(model.classes_[best]),
        probability=float(probabilities[best]),
    )


@app.get("/health")
def health():
    return {"status": "ok"}

# Start:  uvicorn main:app
# Try it: curl -X POST http://localhost:8000/predict \\
#           -H "Content-Type: application/json" \\
#           -d '{"features": [1.0, 2.0, 3.0]}'`,
    explanation: `The model is loaded once when the app starts, not on every request. The input class makes FastAPI check the request and answer with a clear error if a number is missing. The response has the predicted class and how sure the model is.

FastAPI also creates a page at /docs where you can try the endpoint in the browser.`,
    prerequisites: ['fastapi, uvicorn, scikit-learn and joblib'],
    gotchas: [
      'The numbers must come in the same order as the training columns. Named fields in the input class are safer than a plain list.',
      "This uses def and not async def on purpose. FastAPI then runs the prediction in a separate thread, so a slow one doesn't block other requests.",
      'There is no login here. Add one before you open it to the internet.',
    ],
    updatedAt,
  },
  'python-model-versioning-and-registry': {
    title: 'MLflow Model Registry with Aliases',
    description: 'Save model versions under one name and mark which one is live',
    code: `import mlflow
from mlflow import MlflowClient

client = MlflowClient()
name = "customer-churn"

# Save the model of a training run as a new version
version = mlflow.register_model(f"runs:/{run_id}/model", name).version

client.update_model_version(
    name, version, description="Random forest trained on 2024 data"
)

# Mark this version as the live one
client.set_registered_model_alias(name, "champion", version)

# The app loads whichever version has the alias
model = mlflow.pyfunc.load_model(f"models:/{name}@champion")
predictions = model.predict(X_test)`,
    explanation: `Registering a model under a name gives it a version number, and the next one becomes version 2. An alias is a label you can move. The app always loads the version labelled champion, so putting a new model live means moving the label, with no change in the app.

To go back, point the alias at the older version again.`,
    prerequisites: ['mlflow 2.9 or newer'],
    gotchas: [
      'Aliases replaced the old Staging and Production stages, which are deprecated.',
      'An app that is already running keeps the model it loaded. Restart it or load the model again after moving the alias.',
    ],
    updatedAt,
  },
  'python-model-performance-monitoring': {
    description: 'Compare the accuracy of recent predictions with the accuracy at launch',
    code: `import pandas as pd
from sklearn.metrics import accuracy_score


class ModelMonitor:
    def __init__(self, baseline_accuracy, max_drop=0.05):
        self.baseline = baseline_accuracy
        self.max_drop = max_drop
        self.log = []

    def add(self, prediction, actual=None):
        self.log.append({"prediction": prediction, "actual": actual})

    def check(self, window=100):
        known = pd.DataFrame(self.log, columns=["prediction", "actual"]).dropna()
        if len(known) < window:
            return f"Only {len(known)} answers known, need {window}"

        recent = known.tail(window)
        accuracy = accuracy_score(recent["actual"], recent["prediction"])
        return {
            "accuracy": accuracy,
            "baseline": self.baseline,
            "worse": self.baseline - accuracy > self.max_drop,
        }


monitor = ModelMonitor(baseline_accuracy=0.90)
for i in range(200):
    monitor.add(prediction="yes", actual="yes" if i % 5 else "no")  # 80% right

print(monitor.check())`,
    explanation: `Every prediction is stored, and the true answer is added when it is known. check() takes the latest ones that have an answer, works out their accuracy and compares it with the accuracy measured before launch. A drop of more than five points is reported.

This shows that the model got worse. To find out why, compare the input values with those from training.`,
    prerequisites: ['pandas and scikit-learn'],
    gotchas: [
      'True answers often arrive days or weeks later, so a problem shows up late. Watch the inputs too.',
      '100 predictions is a small sample, and the accuracy can move a few points by chance. Use more if you can.',
      'Everything is kept in memory here. Write it to a table in a real service.',
    ],
    updatedAt,
  },
  // --- pyspark ---
  'pyspark-read-delta-table-with-time-travel': {
    description: 'Read a Delta table as it was at an earlier version or time',
    code: `from delta.tables import DeltaTable

path = "/path/to/delta/table"

# Find the version you want
DeltaTable.forPath(spark, path).history().select("version", "timestamp", "operation").show()

# Read a version
df = spark.read.format("delta").option("versionAsOf", 0).load(path)

# Read as of a time
df = (
    spark.read.format("delta")
    .option("timestampAsOf", "2024-01-01 00:00:00")
    .load(path)
)`,
    explanation: `Delta keeps a numbered version for every write. versionAsOf reads one version, and timestampAsOf reads the version that was current at that moment. The table itself does not change.

Look at the history first to find the version you want. This is useful to compare before and after a bad write, or to repeat a report on the same data.`,
    prerequisites: ['Delta Lake (delta-spark outside Databricks)'],
    gotchas: [
      'Old versions stop working once VACUUM has deleted their files, which by default covers files older than 7 days.',
      'A timestamp later than the last write gives an error, not the newest version.',
    ],
    updatedAt,
  },
  'pyspark-write-to-delta-with-partitioning': {
    description: 'Split a Delta table into folders by date and replace one part at a time',
    code: `path = "/path/to/delta/table"

# First load: one folder per month
(
    df.write.format("delta")
    .mode("overwrite")
    .partitionBy("year", "month")
    .save(path)
)

# Add new rows
new_rows.write.format("delta").mode("append").save(path)

# Replace a single month
(
    january.write.format("delta")
    .mode("overwrite")
    .option("replaceWhere", "year = 2024 AND month = 1")
    .save(path)
)`,
    explanation: `partitionBy puts the rows of each month in their own folder. A query that filters on year and month then reads only those folders.

replaceWhere swaps only the rows that match the condition. You can load one month again and leave the rest of the table alone.`,
    prerequisites: ['Delta Lake (delta-spark outside Databricks)'],
    gotchas: [
      'Partition by a column with few values, such as a month. A column with many values, such as customer_id, makes thousands of tiny files and slows everything down.',
      'Every later write to the table must use the same partition columns, or Delta raises an error.',
      "Rows that don't match replaceWhere make the write fail, which protects the other months.",
    ],
    updatedAt,
  },
  'pyspark-cache-and-persist-strategies': {
    description: 'Keep a DataFrame in memory when you use it more than once',
    code: `from pyspark import StorageLevel

# Memory first, the rest on disk
df.cache()
df.count()  # fills the cache
print(df.is_cached, df.storageLevel)

# Free it before choosing another level
df.unpersist()

# Disk only, for data that is too big for memory
df.persist(StorageLevel.DISK_ONLY)
df.count()
df.unpersist()`,
    explanation: `Spark works out a DataFrame again every time you use it. cache() stores the result after the first use, so later steps read it back. It only marks the DataFrame, and the count() here is what fills it.

cache() keeps data in memory and moves the overflow to disk. persist() lets you choose another place, and unpersist() frees the space.`,
    gotchas: [
      'Caching something you use once only costs time and memory.',
      "The level can't be changed while a DataFrame is cached. Call unpersist() first.",
      'A cached DataFrame does not see new data in its source. Unpersist it and read again.',
    ],
    updatedAt,
  },
  'pyspark-repartition-for-performance': {
    description: 'Change how many pieces a DataFrame is split into, and by which column',
    code: `# How many partitions there are now
print(df.rdd.getNumPartitions())

# More partitions, evenly filled
df_even = df.repartition(200)

# Rows with the same customer_id in the same partition
df_by_customer = df.repartition(200, "customer_id")

# Fewer partitions without a full shuffle, for example before writing
df_small = df.coalesce(10)`,
    explanation: `Spark runs one task per partition. repartition(200) spreads the rows evenly over 200 partitions, and repartition with a column puts rows with the same value together, which helps a later join or group by on it. Both move data between machines.

coalesce joins existing partitions together without moving everything, so it is the cheaper way to end up with fewer output files.`,
    gotchas: [
      'coalesce can only lower the number. Use repartition to raise it.',
      'coalesce(1) makes one task do all the work of the step before it. On large data, repartition(1) can be faster.',
      'With adaptive query execution on, which is the default, Spark already joins small partitions after a shuffle. Measure before adding this.',
    ],
    updatedAt,
  },
  'pyspark-optimize-delta-table-with-z-order': {
    description: 'Join small files and sort a Delta table so filters read less data',
    code: `from delta.tables import DeltaTable

table = DeltaTable.forPath(spark, "/path/to/delta/table")

# Join small files into larger ones
table.optimize().executeCompaction()

# Or join them and sort by the columns you filter on
table.optimize().executeZOrderBy("customer_id", "order_date")

# Delete unused files older than 7 days
table.vacuum(168)`,
    explanation: `Many small writes leave many small files, which are slow to open. executeCompaction rewrites them into larger ones. executeZOrderBy does the same and also stores similar values close together, so a filter on those columns can skip files.

vacuum deletes files that are no longer part of the table and are older than the number of hours given.`,
    prerequisites: ['Delta Lake 2.0 or newer (delta-spark outside Databricks)'],
    gotchas: [
      'Z-order by one to three columns you filter on often. Each extra column makes the sorting less useful.',
      "After vacuum you can't read versions older than the time you kept.",
    ],
    updatedAt,
  },
  'pyspark-read-multiple-file-formats': {
    description: 'Read CSV, Parquet, JSON, Delta and Excel files into DataFrames',
    explanation: `Parquet and Delta store the column names and types in the file, so there is nothing to set. CSV stores only text. With inferSchema Spark reads the data once more to guess the types.

JSON normally means one object per line. Use multiline when a file holds one large object or array.`,
    gotchas: [
      'Give CSV and JSON a schema in real jobs. Guessing costs an extra read, and the types can change from one file to the next.',
      'Delta needs the delta-spark package outside Databricks, and Excel needs the spark-excel library.',
    ],
    updatedAt,
  },
  'pyspark-sampling-and-statistical-functions': {
    description: 'Take a random sample and get averages, correlations and percentiles',
    code: `# About 10% of the rows
sample_df = df.sample(fraction=0.1, seed=42)

# The same row can be picked more than once
sample_df = df.sample(withReplacement=True, fraction=0.1, seed=42)

# Count, average, spread, min and max
df.describe().show()

# How two columns move together
print("correlation:", df.stat.corr("price", "quantity"))
print("covariance:", df.stat.cov("price", "quantity"))

# 25th, 50th and 75th percentile, within 1%
print(df.stat.approxQuantile("price", [0.25, 0.5, 0.75], 0.01))`,
    explanation: `sample keeps each row with the chance you give, so 0.1 returns about 10% of the rows. A seed makes the result repeatable on the same data. describe() shows the count, average, spread, minimum and maximum of each column.

approxQuantile finds percentiles without sorting everything. The last number is the allowed error, and 0 asks for the exact answer.`,
    gotchas: [
      'The fraction is not exact. Use orderBy(rand()).limit(n) when you need a fixed number of rows.',
      'corr and cov return a plain number, so print or store it. They need numeric columns.',
    ],
    updatedAt,
  },
  'pyspark-schema-enforcement-and-evolution': {
    description: 'Read with fixed column types, check them, and let a Delta table gain new columns',
    code: `from pyspark.sql.types import IntegerType, StringType, StructField, StructType, TimestampType

schema = StructType([
    StructField("id", IntegerType()),
    StructField("name", StringType()),
    StructField("email", StringType()),
    StructField("created_at", TimestampType()),
])

# Read with fixed types
df = spark.read.schema(schema).json("data.json")

# Check any DataFrame against it
expected = dict(df.dtypes)


def check_columns(other):
    if dict(other.dtypes) != expected:
        raise ValueError(f"Expected {expected}, got {dict(other.dtypes)}")


check_columns(spark.read.parquet("new_data.parquet"))

# Allow new columns when writing to Delta
(
    df.write.format("delta")
    .mode("append")
    .option("mergeSchema", "true")
    .save("/path/to/delta/table")
)`,
    explanation: `Passing a schema stops Spark from guessing types. The check compares column names and types with what you expect, so a changed file fails early with a clear message.

mergeSchema lets a write add new columns to the Delta table. Without it, Delta refuses a write that has extra columns.`,
    prerequisites: ['Delta Lake for the mergeSchema write'],
    gotchas: [
      "When a value doesn't fit its type, Spark reads it as NULL and carries on. Set the option mode to FAILFAST to stop on the first bad row.",
      'Files are always read with nullable columns, even if the schema says False. Compare names and types, as here, not the whole schema.',
    ],
    updatedAt,
  },
  'pyspark-dynamic-partitioning-strategy': {
    description: 'Write files into date folders and overwrite only the days you loaded',
    code: `from pyspark.sql.functions import col, dayofmonth, month, year

# Replace only the folders present in the new data
spark.conf.set("spark.sql.sources.partitionOverwriteMode", "dynamic")

path = "s3://bucket/events"

df_with_parts = (
    df.withColumn("year", year("date"))
    .withColumn("month", month("date"))
    .withColumn("day", dayofmonth("date"))
)

# One file per day: bring the rows of a day together first
(
    df_with_parts.repartition("year", "month", "day")
    .write.mode("overwrite")
    .partitionBy("year", "month", "day")
    .parquet(path)
)

# Reads only the March 2024 folders
march = spark.read.parquet(path).filter((col("year") == 2024) & (col("month") == 3))

# Rows per month
df_with_parts.groupBy("year", "month").count().orderBy("year", "month").show()`,
    explanation: `partitionBy creates folders such as year=2024/month=3/day=15. A filter on those columns makes Spark open only the matching folders.

The setting at the top matters for daily jobs. By default, overwrite deletes everything at the path first. In dynamic mode it replaces only the folders that appear in the new data.`,
    gotchas: [
      'Without the dynamic setting, loading one day again deletes all the other days.',
      'Folder values are read back as numbers or text that Spark guesses, so 03 can come back as 3.',
      'The setting is for Parquet and similar files. Delta tables use replaceWhere for the same job.',
    ],
    updatedAt,
  },
  'pyspark-memory-management': {
    description: 'Free cached data, find uneven partitions and shorten a long plan',
    code: `from pyspark.sql.functions import spark_partition_id

# Free everything that is cached
spark.catalog.clearCache()

# Rows in each partition, largest first
(
    df.groupBy(spark_partition_id().alias("partition"))
    .count()
    .orderBy("count", ascending=False)
    .show(10)
)

# Smaller tasks: split the data into more partitions
df = df.repartition(400)

# Save progress and forget the steps before it
spark.sparkContext.setCheckpointDir("/tmp/checkpoints")
df = df.checkpoint()`,
    explanation: `Most memory problems come from data that stays cached or from one partition that is much larger than the rest. clearCache drops everything that is cached. The partition count shows how many rows each task has to handle.

A job that builds on itself many times ends up with a very long plan. checkpoint() saves the result to disk and starts again from there.`,
    gotchas: [
      "More partitions make each task smaller, which is usually a better first step than more memory. It doesn't help when one key holds most of the rows. Use salting for that.",
      'collect() and toPandas() bring everything to one machine. Use limit() or write the result to a file.',
      'checkpoint() returns a new DataFrame. Keep the result, or nothing changes.',
    ],
    updatedAt,
  },
  'pyspark-salting-for-data-skew': {
    description: 'Speed up a join where one key has far more rows than the others',
    code: `from pyspark.sql.functions import col, explode, floor, lit, rand, sequence

SALTS = 10

# Large table: give every row a random salt from 0 to 9
large_salted = large.withColumn("salt", floor(rand() * SALTS).cast("int"))

# Small table: one copy of every row for each salt
small_salted = small.withColumn("salt", explode(sequence(lit(0), lit(SALTS - 1))))

# Same result as joining on join_key alone
result = large_salted.join(small_salted, ["join_key", "salt"]).drop("salt")`,
    explanation: `In a join, all rows with the same key go to one task. If one customer has most of the rows, that task runs long after the others have finished. Salting splits each key into several: the large table gets a random number from 0 to 9, and the small table is copied once for each number.

Joining on the key and the salt gives the same rows as before, spread over ten tasks per key.`,
    gotchas: [
      'The small table becomes ten times larger. Keep the number low, and salt only when a few keys are really much bigger.',
      "Try a broadcast join first if the small table fits in memory. Spark's adaptive execution also splits skewed joins by itself in many cases.",
    ],
    updatedAt,
  },
  'pyspark-incremental-processing-pattern': {
    description: 'Process only the rows that changed since the last run and merge them into a table',
    code: `from delta.tables import DeltaTable
from pyspark.sql import Window
from pyspark.sql.functions import col, lit, max as max_, row_number

# Newest change already processed (None on the first run)
last_done = (
    spark.table("job_runs")
    .filter(col("job_name") == "daily_etl")
    .agg(max_("processed_until"))
    .first()[0]
)

changes = spark.read.parquet("/data/source")
if last_done is not None:
    changes = changes.filter(col("updated_at") > lit(last_done))

# Keep the latest row for each id
latest = Window.partitionBy("id").orderBy(col("updated_at").desc())
changes = changes.withColumn("rn", row_number().over(latest)).filter("rn = 1").drop("rn")

processed_until = changes.agg(max_("updated_at")).first()[0]

if processed_until is not None:
    (
        DeltaTable.forPath(spark, "/data/target").alias("t")
        .merge(changes.alias("s"), "t.id = s.id")
        .whenMatchedUpdateAll()
        .whenNotMatchedInsertAll()
        .execute()
    )

    # Save the position only after the merge worked
    (
        spark.createDataFrame([("daily_etl", processed_until)], ["job_name", "processed_until"])
        .write.format("delta").mode("append").saveAsTable("job_runs")
    )`,
    explanation: `The job looks up the newest updated_at it has already processed, reads only later rows, and merges them into the target. MERGE updates rows whose id exists and inserts the others, so running it twice gives the same result.

The position is saved only after the merge worked. If the job fails, the next run picks up the same rows again.`,
    prerequisites: ['Delta Lake for the merge'],
    gotchas: [
      'Save the newest updated_at of the data, not the time of the run. Rows that arrive during the run would be missed otherwise.',
      'MERGE fails if the new rows contain the same id twice. Keep only the latest one, as shown.',
      'Rows that were deleted in the source are not noticed.',
    ],
    updatedAt,
  },
  'pyspark-custom-aggregation-functions': {
    description: 'Write your own aggregate with pandas, and use built-in ones for medians and lists',
    code: `import pandas as pd
from pyspark.sql.functions import collect_list, max as max_, pandas_udf, percentile_approx, size


@pandas_udf("double")
def weighted_average(values: pd.Series, weights: pd.Series) -> float:
    return float((values * weights).sum() / weights.sum())


# Your own aggregate
df.groupBy("category").agg(
    weighted_average("price", "quantity").alias("weighted_avg"),
).show()

# Median and quartiles are built in
df.groupBy("category").agg(
    percentile_approx("price", 0.5).alias("median_price"),
    percentile_approx("price", [0.25, 0.75]).alias("quartiles"),
).show()

# Collect the values of a group into a list
df.groupBy("category").agg(
    collect_list("product_id").alias("products"),
    size(collect_list("product_id")).alias("num_products"),
    max_("price").alias("max_price"),
).show()`,
    explanation: `A pandas UDF that takes Series and returns one number works as an aggregate. Spark sends it all the values of a group and puts the answer in the result. The type hints tell Spark that it is an aggregate.

Use the built-in functions where they exist, such as percentile_approx for the median, because they are faster.`,
    prerequisites: ['pandas and pyarrow'],
    gotchas: [
      'Spark refuses to mix your own aggregate with built-in ones in the same agg() call. Run them separately and join on the group.',
      'Each group has to fit in the memory of one worker. Very large groups fail.',
      "A weighted average can be written without a UDF as sum(price * quantity) / sum(quantity), and that runs faster. Keep the UDF for logic that SQL can't express.",
    ],
    updatedAt,
  },
  'pyspark-dataframe-to-pandas-conversion': {
    description: 'Move data between Spark and pandas without running out of memory',
    code: `# Faster copies between Spark and pandas
spark.conf.set("spark.sql.execution.arrow.pyspark.enabled", "true")

# Only the columns and rows you need
pandas_df = spark_df.select("id", "price").limit(10_000).toPandas()

# About 1% of a large table
pandas_sample = spark_df.sample(0.01, seed=42).toPandas()

# pandas back to Spark
spark_df_new = spark.createDataFrame(pandas_df)


# Too big for one machine: run pandas code on the workers
def add_tax(batches):
    for pdf in batches:
        pdf["price_with_tax"] = pdf["price"] * 1.2
        yield pdf


result = spark_df.select("id", "price").mapInPandas(
    add_tax, schema="id long, price double, price_with_tax double"
)`,
    explanation: `toPandas() copies every row to the driver, which is one machine. Turn on Arrow first because it makes the copy much faster, then cut the data down with select, limit or sample.

mapInPandas goes the other way. It runs pandas code on the workers, one batch at a time, so the full data never has to fit on one machine.`,
    prerequisites: ['pandas and pyarrow'],
    gotchas: [
      'toPandas() on a large table can crash the driver. Filter or aggregate in Spark first.',
      'Integer columns with missing values become decimals in pandas, because it has no missing value for plain integers.',
    ],
    updatedAt,
  },
  'pyspark-structured-streaming-watermarks': {
    description: 'Count events in time windows and decide how long to wait for late ones',
    explanation: `Events can arrive late. The watermark tells Spark to wait 10 minutes past the newest event time it has seen, then close older windows and forget them. That keeps the memory use of a long-running stream under control.

In append mode a window is written once, after it has closed. An event that comes later than the watermark allows is dropped.`,
    prerequisites: ['The Spark Kafka connector, and Delta Lake for the output'],
    gotchas: [
      'The watermark must be on the same column you use in window(), and it has to be set before the groupBy.',
      'Results appear only after a window closes, here at least 10 minutes after it ends. Use update mode to see counts earlier, with an output that supports it.',
      'Without new events the watermark does not move, so the last window can stay open.',
    ],
    updatedAt,
  },
  // --- dbt ---
  'dbt-data-quality-tests': {
    description: 'Check keys, required values, allowed values and ranges in a schema file',
    code: `# models/schema.yml
version: 2

models:
  - name: customers
    columns:
      - name: customer_id
        tests:
          - unique
          - not_null

      - name: email
        tests:
          - unique
          - not_null

      - name: status
        tests:
          - accepted_values:
              values: ['active', 'inactive', 'suspended']

      - name: created_at
        tests:
          - not_null
          - dbt_utils.expression_is_true:
              expression: ">= '2020-01-01'"

      - name: lifetime_value
        tests:
          - not_null
          - dbt_utils.expression_is_true:
              expression: ">= 0"`,
    explanation: `Tests sit next to the column they check. dbt turns each one into a query that looks for bad rows, and the test fails if it finds any. unique, not_null and accepted_values are built in, and expression_is_true from dbt_utils checks any SQL condition.

Run them with dbt test, or use dbt build to test each model right after it is built.`,
    prerequisites: ['The dbt_utils package for expression_is_true'],
    gotchas: [
      'Every test except not_null ignores NULLs. Add not_null as well when a value is required.',
      'Since dbt 1.8 the key is also called data_tests. The older tests key still works.',
      'Recent versions warn that settings like values and expression should sit under an extra arguments key. The form here still runs.',
    ],
    updatedAt,
  },
  'dbt-macro-for-safe-column-selection': {
    description: 'Select every column of a model except the sensitive ones',
    code: `{# macros/get_columns_except.sql #}
{% macro get_columns_except(relation, except_list) %}
  {%- set relation_columns = adapter.get_columns_in_relation(relation) -%}
  {%- set column_names = relation_columns | map(attribute='name') | list -%}
  {{ return(column_names | reject('in', except_list) | list) }}
{% endmacro %}

{# In a model #}
SELECT
  {% for col in get_columns_except(ref('customers'), ['password', 'ssn']) %}
  {{ col }}{{ "," if not loop.last }}
  {% endfor %}
FROM {{ ref('customers') }}`,
    explanation: `The macro asks the database which columns the model has, removes the ones you name and returns the rest. The loop in the model writes them out with commas. When a column is added upstream, it appears here without a code change.

dbt_utils.star(from=ref('...'), except=[...]) does the same job if you already use that package.`,
    gotchas: [
      'This is a list of what to hide, so a new sensitive column gets through until you add it. For private data, list the columns you allow.',
      "Names must match the case stored in the database. Snowflake stores them in capitals, so use 'PASSWORD' there.",
      'The upstream model has to exist already, because the macro reads its columns from the database.',
    ],
    updatedAt,
  },
  'dbt-surrogate-key-generation': {
    description: 'Build one stable key from several columns and use it for incremental updates',
    code: `{{
  config(
    materialized='incremental',
    unique_key='order_key'
  )
}}

SELECT
  {{ dbt_utils.generate_surrogate_key(['customer_id', 'order_date']) }} AS order_key,
  customer_id,
  order_date,
  amount,
  status,
  updated_at
FROM {{ ref('staging_orders') }}

{% if is_incremental() %}
WHERE updated_at > (SELECT MAX(updated_at) FROM {{ this }})
{% endif %}`,
    explanation: `generate_surrogate_key joins the listed columns into one text value and hashes it. The same customer and date always give the same key, so the incremental model can find the existing row and update it.

The filter at the end reads only rows that changed since the last run. updated_at has to be in the model's own output for that to work.`,
    prerequisites: ['The dbt_utils package'],
    gotchas: [
      "The listed columns must be unique together. If they aren't, two rows get the same key and one replaces the other, or the merge fails.",
      'Changing the column list changes every key. Rebuild with dbt run --full-refresh afterwards.',
    ],
    updatedAt,
  },
  'dbt-custom-schema-tests': {
    title: 'dbt Custom Test for Email Format',
    description: 'Write your own test and use it on any column',
    code: `{# tests/generic/test_valid_email.sql #}
{% test valid_email(model, column_name) %}

SELECT {{ column_name }}
FROM {{ model }}
WHERE {{ column_name }} IS NOT NULL
  AND {{ column_name }} !~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$'

{% endtest %}

{# models/schema.yml #}
version: 2
models:
  - name: customers
    columns:
      - name: email
        tests:
          - valid_email`,
    explanation: `A generic test is a query that returns the rows that break the rule. dbt fills in the model and the column when you list the test in a schema file, and the test passes when the query returns nothing.

NULLs are skipped here, so add not_null if the email is required.`,
    prerequisites: ['PostgreSQL or Redshift for !~ (use NOT RLIKE in Snowflake and Databricks, NOT REGEXP_CONTAINS in BigQuery)'],
    gotchas: [
      "The file has to be in tests/generic or in the macros folder, or dbt won't find it.",
      "A pattern only checks the shape. It can't tell whether the address exists.",
    ],
    updatedAt,
  },
  'dbt-snapshot-for-scd-type-2': {
    description: 'Keep every past version of a row with a dbt snapshot',
    explanation: `Each time you run dbt snapshot, dbt compares the source with what it saved before. If updated_at is newer, it closes the old row by filling dbt_valid_to and inserts the new version. The current version is the one where dbt_valid_to is NULL.

invalidate_hard_deletes also closes rows that are no longer in the source.`,
    gotchas: [
      'A snapshot only sees the state at the moment it runs. Two changes between runs are saved as one, so schedule it often enough.',
      "Never use --full-refresh or drop the table to fix a problem. The history can't be rebuilt from the source.",
      "From dbt 1.9, hard_deletes='invalidate' replaces invalidate_hard_deletes=True.",
    ],
    updatedAt,
  },
  'dbt-union-multiple-sources': {
    description: 'Stack yearly tables into one view with a loop',
    code: `{{ config(materialized='view') }}

{% set tables = [
    {'name': 'orders_2022', 'year': 2022},
    {'name': 'orders_2023', 'year': 2023},
    {'name': 'orders_2024', 'year': 2024}
] %}

{% for table in tables %}
SELECT
  order_id,
  customer_id,
  amount,
  {{ table.year }} AS year,
  order_date
FROM {{ source('raw', table.name) }}
{% if not loop.last %}UNION ALL{% endif %}
{% endfor %}`,
    explanation: `The list at the top names each table and its year. The loop writes one SELECT per entry and puts UNION ALL between them, but not after the last. Adding a year means adding one line.

All tables need the same columns in the same order, since UNION ALL matches them by position.`,
    gotchas: [
      "Don't name the loop variable source. It would hide dbt's own source() function and the model would fail.",
      'If the tables have different columns, dbt_utils.union_relations lines them up by name and fills the missing ones with NULL.',
    ],
    updatedAt,
  },
  'dbt-incremental-model-with-delete-logic': {
    description: 'Add new rows and mark the ones that disappeared from the source as deleted',
    code: `{{
  config(
    materialized='incremental',
    unique_key='id'
  )
}}

WITH source_data AS (
    SELECT id, name, updated_at
    FROM {{ source('raw', 'customers') }}
)

-- New and changed rows
SELECT s.id, s.name, s.updated_at, FALSE AS is_deleted
FROM source_data s

{% if is_incremental() %}
WHERE s.updated_at > (SELECT MAX(updated_at) FROM {{ this }})

UNION ALL

-- Rows that are gone from the source
SELECT t.id, t.name, t.updated_at, TRUE AS is_deleted
FROM {{ this }} t
WHERE t.is_deleted = FALSE
  AND NOT EXISTS (SELECT 1 FROM source_data s WHERE s.id = t.id)
{% endif %}`,
    explanation: `The first SELECT brings in new and changed rows. On later runs, the second SELECT finds rows in the existing table that are no longer in the source and returns them with is_deleted set to TRUE. The unique key makes dbt update those rows in place.

The check compares against every id in the source, not only the recent ones. Otherwise every row that simply had not changed would be marked as deleted.`,
    gotchas: [
      'This needs a source that holds all current rows. With a source that only sends changes, a missing id means nothing.',
      'If the source is empty because a load failed, every row is marked as deleted. Test that the source has rows before this model runs.',
    ],
    updatedAt,
  },
  'dbt-dynamic-schema-based-on-environment': {
    description: 'Use clean schema names in production and personal ones in development',
    code: `# dbt_project.yml
models:
  my_project:
    staging:
      +schema: staging
    marts:
      +schema: analytics

-- macros/generate_schema_name.sql
{% macro generate_schema_name(custom_schema_name, node) -%}
    {%- if custom_schema_name is none -%}
        {{ target.schema }}
    {%- elif target.name == 'prod' -%}
        {{ custom_schema_name | trim }}
    {%- else -%}
        {{ target.schema }}_{{ custom_schema_name | trim }}
    {%- endif -%}
{%- endmacro %}

-- In one model: choose the database too
{{
  config(
    schema='analytics',
    database=('prod_db' if target.name == 'prod' else 'dev_db'),
    tags=[target.name]
  )
}}

SELECT * FROM {{ source('raw', 'data') }}`,
    explanation: `dbt calls generate_schema_name for every model to decide where it goes. This version uses the plain name, such as analytics, when the target is prod. Anywhere else it puts your own schema in front, such as dbt_ann_analytics, so people don't overwrite each other's tables.

The project file then only needs the plain names. The last example picks a database in the same way for one model.`,
    gotchas: [
      'Keep the check for none. Models without a custom schema pass none, and the build would create a schema called None.',
      'Inside config() you are already in Jinja, so write target.name without extra curly brackets.',
    ],
    updatedAt,
  },
  'dbt-generic-test-for-business-logic': {
    description: 'Write reusable tests for working hours and for a ratio between two columns',
    code: `-- tests/generic/test_valid_business_hours.sql
{% test valid_business_hours(model, column_name, start_hour=9, end_hour=17) %}

SELECT {{ column_name }}
FROM {{ model }}
WHERE EXTRACT(HOUR FROM {{ column_name }}) < {{ start_hour }}
   OR EXTRACT(HOUR FROM {{ column_name }}) >= {{ end_hour }}

{% endtest %}

-- tests/generic/test_ratio_between.sql
{% test ratio_between(model, numerator, denominator, min_value=0, max_value=1) %}

WITH ratio_calc AS (
    SELECT
        CAST({{ numerator }} AS FLOAT) / NULLIF({{ denominator }}, 0) AS ratio
    FROM {{ model }}
)

SELECT *
FROM ratio_calc
WHERE ratio < {{ min_value }} OR ratio > {{ max_value }}

{% endtest %}

# models/schema.yml
version: 2
models:
  - name: fct_orders
    tests:
      - ratio_between:
          numerator: discount_amount
          denominator: order_amount
          max_value: 0.5
    columns:
      - name: order_timestamp
        tests:
          - valid_business_hours:
              start_hour: 8
              end_hour: 18`,
    explanation: `Both tests return the rows that break a rule, and dbt fails the test when any come back. Settings such as start_hour have a default and can be changed where the test is used.

valid_business_hours checks one column, so it is listed under that column. ratio_between needs two columns, so it is listed on the model itself.`,
    gotchas: [
      "A test listed under a column always receives column_name. A test that doesn't accept it, like ratio_between, has to go on the model.",
      'The hour depends on the time zone the timestamp is stored in. Convert it first if your data is in UTC.',
    ],
    updatedAt,
  },
  'dbt-macro-for-dynamic-column-pivoting': {
    description: 'Turn the values of one column into columns without listing them',
    code: `-- macros/pivot_column.sql
{% macro pivot_column(relation, pivot_column, value_column, agg_function='SUM', prefix='') %}
    {% set query %}
        SELECT DISTINCT {{ pivot_column }}
        FROM {{ relation }}
        WHERE {{ pivot_column }} IS NOT NULL
        ORDER BY 1
    {% endset %}

    {% if execute %}
        {% set pivot_values = run_query(query).columns[0].values() %}
    {% else %}
        {% set pivot_values = [] %}
    {% endif %}

    {% for value in pivot_values %}
    {{ agg_function }}(
        CASE WHEN {{ pivot_column }} = '{{ value }}' THEN {{ value_column }} END
    ) AS {{ prefix }}{{ value | replace(' ', '_') | replace('-', '_') | lower }}
    {%- if not loop.last %},{% endif %}
    {% endfor %}
{% endmacro %}

-- In a model
SELECT
    customer_id,
    order_date,
    {{ pivot_column(
        relation=ref('stg_orders'),
        pivot_column='product_category',
        value_column='amount',
        prefix='revenue_'
    ) }}
FROM {{ ref('stg_orders') }}
GROUP BY customer_id, order_date`,
    explanation: `The macro first asks the database for the distinct values, then writes one SUM(CASE WHEN ...) per value. The model adds the columns it groups by. A new product category becomes a new column on the next run.

The execute check matters because dbt reads every file once without a database connection. During that pass the list is empty.`,
    gotchas: [
      'Column names come from your data. Values with spaces and hyphens are cleaned here, but other characters or a value that starts with a digit still need care.',
      'Columns can appear and disappear as the data changes, which can break a dashboard. Pass a fixed list if others depend on the names.',
    ],
    updatedAt,
  },
  'dbt-slowly-changing-dimension-type-3': {
    description: 'Keep the current value and the one before it in the same row',
    code: `{{
  config(
    materialized='incremental',
    unique_key='customer_id'
  )
}}

WITH source_data AS (
    SELECT customer_id, email, address
    FROM {{ source('raw', 'customers') }}
)

{% if is_incremental() %}

SELECT
    s.customer_id,
    s.email AS current_email,
    s.address AS current_address,
    CASE WHEN s.email <> e.current_email
         THEN e.current_email ELSE e.previous_email END AS previous_email,
    CASE WHEN s.address <> e.current_address
         THEN e.current_address ELSE e.previous_address END AS previous_address,
    CASE WHEN s.email <> e.current_email
         THEN CURRENT_TIMESTAMP ELSE e.email_changed_at END AS email_changed_at,
    CASE WHEN s.address <> e.current_address
         THEN CURRENT_TIMESTAMP ELSE e.address_changed_at END AS address_changed_at
FROM source_data s
LEFT JOIN {{ this }} e ON e.customer_id = s.customer_id

{% else %}

SELECT
    customer_id,
    email AS current_email,
    address AS current_address,
    CAST(NULL AS VARCHAR) AS previous_email,
    CAST(NULL AS VARCHAR) AS previous_address,
    CAST(NULL AS TIMESTAMP) AS email_changed_at,
    CAST(NULL AS TIMESTAMP) AS address_changed_at
FROM source_data

{% endif %}`,
    explanation: `A Type 3 dimension stores one step of history in extra columns. On the first run the previous columns are empty. On later runs the model compares the source with the existing row. If the email changed, the old one moves to previous_email and the time is saved.

Use it when people only ask what the value was before the last change. For the full history, use a snapshot.`,
    gotchas: [
      'Only the last change is kept. A second change overwrites the first one.',
      'A change to or from NULL is not noticed, because <> returns NULL there. Use IS DISTINCT FROM if your database has it.',
    ],
    updatedAt,
  },
  'dbt-audit-columns-macro': {
    description: 'Add created, updated and run id columns to a model with one macro',
    code: `-- macros/audit_columns.sql
{% macro audit_columns(created_at='CURRENT_TIMESTAMP') %}
    {{ created_at }} AS dbt_created_at,
    CURRENT_TIMESTAMP AS dbt_updated_at,
    '{{ invocation_id }}' AS dbt_invocation_id
{% endmacro %}

-- In an incremental model
{{
  config(
    materialized='incremental',
    unique_key='id'
  )
}}

SELECT
    u.id,
    u.name,
    u.email,
    u.updated_at,
    {% if is_incremental() %}
    {{ audit_columns('COALESCE(t.dbt_created_at, CURRENT_TIMESTAMP)') }}
    {% else %}
    {{ audit_columns() }}
    {% endif %}
FROM {{ source('raw', 'users') }} u

{% if is_incremental() %}
LEFT JOIN {{ this }} t ON t.id = u.id
WHERE u.updated_at > (SELECT MAX(updated_at) FROM {{ this }})
{% endif %}`,
    explanation: `The macro writes the same three columns wherever you call it, so every model names them the same way. On the first run both times are now. On later runs the model joins to its own table and passes in the old created time, so only the updated time moves.

invocation_id is the id of the dbt run, which helps you find the run that wrote a row.`,
    gotchas: [
      'Without the join to the existing table, every update would reset dbt_created_at.',
      'A full refresh rebuilds the table, so all created times start again.',
    ],
    updatedAt,
  },
  'dbt-source-freshness-monitoring': {
    description: 'Get a warning or an error when source tables stop receiving new data',
    code: `# models/staging/sources.yml
version: 2

sources:
  - name: raw
    schema: raw_data
    loaded_at_field: _loaded_at
    freshness:
      warn_after: {count: 12, period: hour}
      error_after: {count: 24, period: hour}

    tables:
      - name: orders
        freshness:
          warn_after: {count: 1, period: hour}
          error_after: {count: 2, period: hour}

      - name: customers

# Run it: dbt source freshness

-- macros/check_custom_freshness.sql
{% macro check_custom_freshness(source_name, table_name, max_age_hours=24) %}
    {% set query %}
        SELECT EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - MAX(_loaded_at))) / 3600
        FROM {{ source(source_name, table_name) }}
    {% endset %}

    {% if execute %}
        {% set hours_old = run_query(query).columns[0].values()[0] %}
        {% if hours_old is none or hours_old > max_age_hours %}
            {% do exceptions.raise_compiler_error(
                table_name ~ " is stale: last load was " ~ hours_old ~ " hours ago"
            ) %}
        {% endif %}
    {% endif %}
{% endmacro %}`,
    explanation: `dbt source freshness looks at the newest value in loaded_at_field for each table and compares its age with your limits. The limits at the top apply to every table, and a table can set its own.

The macro does the same check inside a run, so you can stop before building models on old data. Call it with dbt run-operation check_custom_freshness --args '{source_name: raw, table_name: orders}'.`,
    prerequisites: ['PostgreSQL or Redshift for the macro (other databases calculate the hours with DATEDIFF)'],
    gotchas: [
      "Freshness is a separate command. dbt run and dbt test don't check it, so add dbt source freshness to the start of your job.",
      'loaded_at_field should be the time the row was loaded, not the time of the event. Quiet weekends look like a failure otherwise.',
    ],
    updatedAt,
  },
  'dbt-pre-post-hooks-for-data-quality': {
    description: 'Check the row count and grant access right after a model is built',
    code: `# dbt_project.yml
models:
  my_project:
    +post-hook:
      - "{{ validate_row_count() }}"
      - "{{ grant_select_to_role() }}"

-- macros/validate_row_count.sql
{% macro validate_row_count(min_rows=1) %}
    {% if execute %}
        {% set row_count = run_query("SELECT COUNT(*) FROM " ~ this).columns[0].values()[0] %}
        {% if row_count < min_rows %}
            {% do exceptions.raise_compiler_error(
                this ~ " has " ~ row_count ~ " rows, expected at least " ~ min_rows
            ) %}
        {% endif %}
    {% endif %}
{% endmacro %}

-- macros/grant_select_to_role.sql
{% macro grant_select_to_role(role='analyst_role') %}
    {% if target.name == 'prod' %}
        GRANT SELECT ON {{ this }} TO {{ role }}
    {% endif %}
{% endmacro %}

-- In one model
{{ config(post_hook="{{ validate_row_count(min_rows=1000) }}") }}

SELECT * FROM {{ ref('stg_orders') }}`,
    explanation: `A post-hook runs after dbt builds a model. This one counts the rows and stops the run if there are too few, and the second gives a role read access in production. The project file applies both to every model, and a single model can use its own.

this is the table that was just built.`,
    gotchas: [
      "The table is already replaced when the check fails, so it stops later models but doesn't undo this one. Use a test with dbt build when you want to block downstream models without a macro.",
      "dbt has a grants setting, for example +grants: {select: ['analyst_role']}. Prefer it to a hook if access is all you need.",
    ],
    updatedAt,
  },
  // --- databricks ---
  'databricks-autoloader-cloudfiles': {
    title: 'Databricks Auto Loader (cloudFiles)',
    description: 'Load new files from cloud storage into a Delta table, each file once',
    code: `from pyspark.sql.functions import current_timestamp

# Read new files as they arrive
df = (
    spark.readStream
    .format("cloudFiles")
    .option("cloudFiles.format", "json")
    .option("cloudFiles.schemaLocation", "/Volumes/main/bronze/_schemas/raw_data")
    .option("cloudFiles.inferColumnTypes", "true")
    .option("cloudFiles.schemaHints", "id INT, name STRING")
    .load("/Volumes/main/landing/input/")
)

# Write them to a Delta table
(
    df.withColumn("ingestion_time", current_timestamp())
    .writeStream
    .option("checkpointLocation", "/Volumes/main/bronze/_checkpoints/raw_data")
    .option("mergeSchema", "true")
    .trigger(availableNow=True)  # read what is waiting, then stop
    .toTable("main.bronze.raw_data")
)

# Keep it running instead:
# .trigger(processingTime="1 minute")`,
    explanation: `Auto Loader is the cloudFiles stream format. It keeps a list of the files it has already read in the checkpoint folder, so each run picks up only new ones. schemaLocation is where it saves the columns it found, and schemaHints sets the type of columns you already know.

With availableNow=True the stream reads everything that is waiting and then stops, so you can run it as a scheduled job. Use a processingTime trigger to keep it running.`,
    prerequisites: ['Databricks (cloudFiles is not part of open source Spark)'],
    gotchas: [
      'Never share or delete the checkpoint folder. A new checkpoint makes Auto Loader read every file again.',
      'When a new column appears, the stream stops once with an error and picks the column up on the next start. Set the job to retry.',
      "To leave files out, add .option(\"pathGlobFilter\", \"*.json\"). It matches the file name, so it works together with any folder path.",
    ],
    updatedAt,
  },
  'databricks-widgets-for-parameterized-notebooks': {
    description: 'Add input boxes and dropdowns to a notebook and use their values in a query',
    code: `# Create widgets
dbutils.widgets.text("date", "2024-01-01", "Processing date")
dbutils.widgets.dropdown("env", "dev", ["dev", "staging", "prod"], "Environment")
dbutils.widgets.multiselect("tables", "orders", ["orders", "customers", "products"])

# Read their values
processing_date = dbutils.widgets.get("date")
environment = dbutils.widgets.get("env")
tables = dbutils.widgets.get("tables").split(",")

print(processing_date, environment, tables)

# Use them in a query
df = spark.sql(
    f"SELECT * FROM {environment}.orders WHERE date = :date",
    args={"date": processing_date},
)

# Remove the widgets when you no longer need them
# dbutils.widgets.removeAll()`,
    explanation: `Each widgets call adds a control at the top of the notebook. get() returns what is selected, always as text, and a multiselect returns its choices joined by commas. When the notebook runs as a job, the job's parameters fill the same widgets.

The date is passed with args, so Spark treats it as a value and not as part of the query.`,
    prerequisites: ['A Databricks notebook (dbutils and spark are already there)'],
    gotchas: [
      "Don't put free text from a widget straight into the SQL string. Someone could change the query. The dropdown is safer for table names because only the listed values are allowed.",
      'Every value is text. Convert numbers and dates yourself.',
    ],
    updatedAt,
  },
  'databricks-secrets-management': {
    description: 'Read passwords and API keys from a secret scope and keep them out of your code',
    code: `# Create the secrets once, in a terminal:
#   databricks secrets create-scope my-scope
#   databricks secrets put-secret my-scope db-password
#   databricks secrets put-secret my-scope api-key

import requests

db_password = dbutils.secrets.get(scope="my-scope", key="db-password")
api_key = dbutils.secrets.get(scope="my-scope", key="api-key")

# In a database connection
df = spark.read.jdbc(
    url="jdbc:postgresql://hostname:5432/database",
    table="public.customers",
    properties={
        "user": "app_user",
        "password": db_password,
        "driver": "org.postgresql.Driver",
    },
)

# In an API call
response = requests.get(
    "https://api.example.com/data",
    headers={"Authorization": f"Bearer {api_key}"},
    timeout=30,
)

# List the names, never the values
for secret in dbutils.secrets.list(scope="my-scope"):
    print(secret.key)`,
    explanation: `A secret scope is a named group of secrets. You create it once from the command line, and notebooks read a value with dbutils.secrets.get. Databricks replaces the value with [REDACTED] if you print it.

The same value can then be used for a database connection or an API call without appearing in the notebook.`,
    prerequisites: ['Databricks, and the Databricks CLI to create the secrets'],
    gotchas: [
      'The redaction only catches the exact value. Printing it letter by letter or encoded shows it, so give the scope only to people who may see its secrets.',
      'The older CLI used --scope and --key options with secrets put. The current one uses put-secret as shown.',
    ],
    updatedAt,
  },
  'databricks-unity-catalog-table-management': {
    description: 'Create a catalog, schema and tables, then decide who can read and change them',
    code: `# Catalog and schema
spark.sql("CREATE CATALOG IF NOT EXISTS prod_catalog")
spark.sql("CREATE SCHEMA IF NOT EXISTS prod_catalog.sales")

# Managed table: Databricks looks after the files
spark.sql("""
    CREATE TABLE IF NOT EXISTS prod_catalog.sales.orders (
        order_id STRING,
        customer_id STRING,
        amount DECIMAL(10,2),
        order_date DATE
    )
    TBLPROPERTIES ('delta.enableChangeDataFeed' = 'true')
""")

# External table: the files stay where they are
spark.sql("""
    CREATE TABLE IF NOT EXISTS prod_catalog.sales.external_orders
    USING DELTA
    LOCATION 's3://bucket/orders/'
""")

# Who can use it
spark.sql("GRANT USE CATALOG ON CATALOG prod_catalog TO \`analysts\`")
spark.sql("GRANT USE SCHEMA ON SCHEMA prod_catalog.sales TO \`analysts\`")
spark.sql("GRANT SELECT ON TABLE prod_catalog.sales.orders TO \`analysts\`")
spark.sql("GRANT MODIFY ON TABLE prod_catalog.sales.orders TO \`engineers\`")

# Owner, details and permissions
spark.sql("ALTER TABLE prod_catalog.sales.orders SET OWNER TO \`data-team\`")
display(spark.sql("DESCRIBE EXTENDED prod_catalog.sales.orders"))
display(spark.sql("SHOW GRANTS ON TABLE prod_catalog.sales.orders"))`,
    explanation: `Unity Catalog names have three parts: catalog, schema and table. A managed table lets Databricks choose where the files live. An external table points to files you already have, and dropping it leaves those files alone.

GRANT gives a group access. People also need USE CATALOG and USE SCHEMA on the levels above before they can read the table.`,
    prerequisites: ['A Databricks workspace with Unity Catalog, and permission to create catalogs'],
    gotchas: [
      'A SELECT grant alone is not enough. Without USE CATALOG and USE SCHEMA the query still fails.',
      'An external table needs an external location that covers its path, set up by an admin.',
      'Partition only large tables. Databricks suggests no partitions below about 1 TB.',
    ],
    updatedAt,
  },
  'databricks-optimize-and-vacuum-automation': {
    description: 'Compact small files, sort data for faster filters and delete old files',
    code: `# Compact files and sort by the columns you filter on
spark.sql("OPTIMIZE prod_catalog.sales.orders ZORDER BY (customer_id)")

# Only recent partitions (order_date must be a partition column)
spark.sql("""
    OPTIMIZE prod_catalog.sales.orders
    WHERE order_date >= '2024-01-01'
    ZORDER BY (customer_id)
""")

# Delete files the table no longer uses, older than 7 days
spark.sql("VACUUM prod_catalog.sales.orders RETAIN 168 HOURS")


def optimize_schema(schema_name):
    for row in spark.sql(f"SHOW TABLES IN {schema_name}").collect():
        table = f"{schema_name}.{row.tableName}"
        try:
            spark.sql(f"OPTIMIZE {table}")
            spark.sql(f"VACUUM {table} RETAIN 168 HOURS")
            print(f"Done: {table}")
        except Exception as e:
            print(f"Failed: {table}: {e}")


optimize_schema("prod_catalog.sales")

# Number of files and total size
spark.sql("DESCRIBE DETAIL prod_catalog.sales.orders").select("numFiles", "sizeInBytes").show()`,
    explanation: `OPTIMIZE rewrites many small files into fewer large ones. ZORDER BY also places rows with similar values together, so a filter on customer_id can skip most files. VACUUM deletes files that the table stopped using more than 7 days ago.

The function does both for every table in a schema and carries on if one of them fails.`,
    prerequisites: ['Databricks, or Spark with Delta Lake'],
    gotchas: [
      "After VACUUM you can't go back to versions older than the retention time. Don't go below 168 hours while other jobs may still be reading.",
      'The WHERE clause of OPTIMIZE only accepts partition columns.',
      "Tables that use liquid clustering don't accept ZORDER BY. Plain OPTIMIZE is enough there.",
    ],
    updatedAt,
  },
  'databricks-delta-live-tables-pipeline': {
    description: 'Build raw, cleaned and summary tables in one pipeline',
    code: `import dlt
from pyspark.sql.functions import col, count, countDistinct, sum, to_date


# Raw data, as it arrives
@dlt.table(comment="Raw orders from the source system")
def orders_bronze():
    return (
        spark.readStream
        .format("cloudFiles")
        .option("cloudFiles.format", "json")
        .load("/Volumes/main/landing/orders")
    )


# Cleaned: bad rows are dropped
@dlt.table(comment="Orders with a valid id and amount")
@dlt.expect_or_drop("valid_order_id", "order_id IS NOT NULL")
@dlt.expect_or_drop("valid_amount", "amount > 0")
def orders_silver():
    return (
        dlt.read_stream("orders_bronze")
        .select(
            "order_id",
            "customer_id",
            col("amount").cast("decimal(10,2)").alias("amount"),
            to_date("order_date").alias("order_date"),
        )
        .dropDuplicates(["order_id"])
    )


# Summary for reports
@dlt.table(comment="Orders per day")
def daily_order_summary():
    return (
        dlt.read("orders_silver")
        .groupBy("order_date")
        .agg(
            count("order_id").alias("total_orders"),
            sum("amount").alias("total_revenue"),
            countDistinct("customer_id").alias("unique_customers"),
        )
    )`,
    explanation: `Each function describes one table and returns the DataFrame that fills it. Databricks works out the order from the table names you read, so silver runs after bronze and gold after silver.

expect_or_drop removes rows that break the rule and counts them on the pipeline page. The first two tables are streams that process only new data, and the summary is worked out from the full silver table.`,
    prerequisites: ["A Databricks pipeline (dlt can't be used in a normal notebook run)"],
    gotchas: [
      "dropDuplicates on a stream remembers every id it has seen. On a long-running stream, add a watermark so the memory doesn't keep growing.",
      'Databricks now calls this Lakeflow Spark Declarative Pipelines. Code that imports dlt still runs.',
    ],
    updatedAt,
  },
  'databricks-photon-acceleration-tips': {
    description: 'Write queries that Photon can run and check that it is being used',
    code: `from pyspark.sql.functions import broadcast, col, udf

df = spark.read.table("main.sales.orders")

# Good for Photon: built-in functions, few columns, early filter
result = (
    df.filter(col("order_date") >= "2024-01-01")
    .select("product_id", (col("price") * col("quantity")).alias("total"))
)

# Good for Photon: broadcast a small table in a join
products = spark.read.table("main.sales.products")
joined = result.join(broadcast(products), "product_id")


# Not supported by Photon: a Python UDF
@udf("double")
def calculate_total(price, quantity):
    return price * quantity


slower = df.withColumn("total", calculate_total("price", "quantity"))

# Look for steps that start with "Photon"
joined.explain()`,
    explanation: `Photon is Databricks' faster engine for SQL and DataFrame work. You turn it on for the cluster, and it takes over the parts of a query it supports. Built-in functions, joins and aggregations on Delta or Parquet data are supported. Python UDFs are not, so a query that uses one falls back to normal Spark for that step.

explain() shows which steps use Photon, because their names start with Photon.`,
    prerequisites: ['A Databricks cluster or SQL warehouse with Photon turned on'],
    gotchas: [
      'Photon costs more per hour. Compare the total cost of a job, not only the time.',
      'Very short queries gain little. The benefit shows on large scans, joins and aggregations.',
    ],
    updatedAt,
  },
  'databricks-cluster-configuration-best-practices': {
    title: 'Databricks Cluster Configuration with the Python SDK',
    description: 'Create a cluster that grows with the work and switches itself off',
    code: `from databricks.sdk import WorkspaceClient
from databricks.sdk.service.compute import AutoScale, RuntimeEngine

w = WorkspaceClient()

cluster = w.clusters.create(
    cluster_name="etl",
    spark_version=w.clusters.select_spark_version(long_term_support=True),
    node_type_id=w.clusters.select_node_type(local_disk=True, min_memory_gb=32),
    autoscale=AutoScale(min_workers=2, max_workers=8),
    autotermination_minutes=30,
    runtime_engine=RuntimeEngine.PHOTON,
    spark_conf={"spark.sql.shuffle.partitions": "auto"},
).result()

print(cluster.cluster_id, cluster.state)

# What happened to the cluster
for event in w.clusters.events(cluster_id=cluster.cluster_id):
    print(event.timestamp, event.type)`,
    explanation: `With autoscale the cluster starts at two workers and adds more when jobs are waiting. autotermination_minutes switches it off after 30 idle minutes, which is the setting that saves the most money. select_spark_version picks the current long-term support runtime, so the code doesn't go out of date.

create() waits until the cluster is running because of result(). The last call prints what happened to it, such as resizing or errors.`,
    prerequisites: ['databricks-sdk, and a login set up for your workspace'],
    gotchas: [
      'Set either autoscale or num_workers, not both.',
      'Node types differ between AWS, Azure and Google Cloud. select_node_type finds one that fits instead of naming it.',
      'Use a job cluster for scheduled work. It starts for the job, stops after it and costs less per hour.',
    ],
    updatedAt,
  },
  // --- kafka ---
  'kafka-producer-with-error-handling': {
    description: 'Send JSON messages to Kafka, wait for confirmation and log failures',
    explanation: `acks='all' makes the broker confirm a message only after all in-sync replicas have it. send() returns at once with a future, and future.get() waits for the confirmation or raises the error, which is caught and logged.

Allowing one request in flight at a time keeps messages in order when a send is retried. flush() at the end waits for anything still in the buffer.`,
    prerequisites: ['kafka-python'],
    gotchas: [
      'Waiting for every message is slow. For high volume, attach add_callback and add_errback to the future and flush at the end.',
      'A retry after a lost confirmation can write the same message twice, so consumers should be able to handle a duplicate.',
    ],
    updatedAt,
  },
  'kafka-consumer-with-commit-strategy': {
    description: 'Commit an offset only after the message has been processed',
    code: `from kafka import KafkaConsumer
import json
import logging

consumer = KafkaConsumer(
    'user-events',
    bootstrap_servers=['localhost:9092'],
    auto_offset_reset='earliest',
    enable_auto_commit=False,  # commit by hand, after the work is done
    group_id='my-consumer-group',
    value_deserializer=lambda m: json.loads(m.decode('utf-8'))
)

def process_message(message):
    print(f"Processing: {message.value}")
    # Your processing logic here

try:
    for message in consumer:
        process_message(message)
        consumer.commit()  # only reached if processing succeeded
except KeyboardInterrupt:
    logging.info("Consumer stopped")
except Exception:
    # Not committed, so this message is read again on the next start
    logging.exception("Processing failed")
    raise
finally:
    consumer.close(autocommit=False)`,
    explanation: `Automatic commits are off, so Kafka only records your position when commit() is called. Because that happens after the work is done, a crash means the message is read again and not lost.

The offset is per partition. The commit saves the position after the last message read, which is why a failed message has to be dealt with before moving on.`,
    prerequisites: ['kafka-python'],
    gotchas: [
      'Skipping a failed message and committing the next one also marks the failed one as done. This version stops instead. Send it to a dead letter topic if you want to keep going.',
      'A message can be processed twice if the consumer crashes between the work and the commit. Make the processing safe to repeat.',
    ],
    updatedAt,
  },
  'kafka-consumer-with-manual-partition-assignment': {
    description: 'Read chosen partitions and start from the offset you want',
    explanation: `assign() gives this consumer exactly the partitions you list. Kafka does no balancing between consumers, which is what you want for replaying data or for one worker per partition.

seek_to_beginning, seek and seek_to_end move the read position. position() shows the offset that will be read next.`,
    prerequisites: ['kafka-python'],
    gotchas: [
      "assign() and subscribe() can't be used on the same consumer.",
      'Nothing takes over a partition if this consumer stops. Use subscribe() with a group when you need that.',
      'This always seeks to the beginning, so the committed offsets are ignored on a restart. Remove the seek to continue where you left off.',
    ],
    updatedAt,
  },
  'kafka-schema-registry-integration-avro': {
    description: 'Send and read Avro messages checked against a Schema Registry',
    code: `from confluent_kafka import Consumer, Producer
from confluent_kafka.schema_registry import SchemaRegistryClient
from confluent_kafka.schema_registry.avro import AvroDeserializer, AvroSerializer
from confluent_kafka.serialization import MessageField, SerializationContext

SCHEMA = """
{
  "type": "record",
  "name": "User",
  "fields": [
    {"name": "id", "type": "int"},
    {"name": "name", "type": "string"},
    {"name": "email", "type": ["null", "string"], "default": null}
  ]
}
"""

registry = SchemaRegistryClient({"url": "http://localhost:8081"})
value_context = SerializationContext("users", MessageField.VALUE)

# Produce
serialize = AvroSerializer(registry, SCHEMA)
producer = Producer({"bootstrap.servers": "localhost:9092"})
user = {"id": 1, "name": "Ann", "email": "ann@example.com"}
producer.produce("users", value=serialize(user, value_context))
producer.flush()

# Consume
deserialize = AvroDeserializer(registry)
consumer = Consumer({
    "bootstrap.servers": "localhost:9092",
    "group.id": "avro-consumer-group",
    "auto.offset.reset": "earliest",
})
consumer.subscribe(["users"])

try:
    while True:
        msg = consumer.poll(1.0)
        if msg is None:
            continue
        if msg.error():
            print(f"Error: {msg.error()}")
            continue
        print(deserialize(msg.value(), value_context))
except KeyboardInterrupt:
    pass
finally:
    consumer.close()`,
    explanation: `The serializer registers the schema the first time and puts its id in front of every message. A consumer reads that id, fetches the schema from the registry and turns the bytes back into a dictionary. Messages stay small because the schema itself is not sent.

The registry also refuses a new schema that breaks the compatibility rule set for the topic, so a producer can't quietly break its consumers.`,
    prerequisites: ["confluent-kafka with its Avro extras (pip install \"confluent-kafka[avro,schemaregistry]\")"],
    gotchas: [
      'Give every new field a default value. Without one, the registry rejects the change under the usual backward compatibility rule.',
      'The older AvroProducer and AvroConsumer classes are deprecated. Use the serializer classes shown here.',
    ],
    updatedAt,
  },
  'kafka-streams-stateful-processing': {
    title: 'Kafka Stateful Processing in Python',
    description: 'Keep a running total per user while reading a topic',
    explanation: `Kafka Streams is a Java library, so this shows the same idea in plain Python. The processor keeps a dictionary for each user, updates it with every event, and sends the event on with the totals added.

It is fine for a small job or for learning the pattern.`,
    prerequisites: ['kafka-python'],
    gotchas: [
      'The totals live in memory and are lost on a restart. Save them to a database or a compacted topic if they matter.',
      'With several consumers, give the messages a key of user_id so one user always goes to the same consumer. Otherwise each holds part of the total.',
    ],
    updatedAt,
  },
  'kafka-dead-letter-queue-pattern': {
    description: 'Move messages that fail to a separate topic so the rest keep flowing',
    code: `from datetime import datetime, timezone
import json
import logging

from kafka import KafkaConsumer, KafkaProducer

consumer = KafkaConsumer(
    'main-topic',
    bootstrap_servers=['localhost:9092'],
    group_id='main-topic-worker',
    enable_auto_commit=False
)

dlq_producer = KafkaProducer(
    bootstrap_servers=['localhost:9092'],
    value_serializer=lambda v: json.dumps(v).encode('utf-8')
)

def process_message(data):
    if 'required_field' not in data:
        raise ValueError("Missing required field")
    # Your processing logic here

for message in consumer:
    try:
        process_message(json.loads(message.value))
    except Exception as error:
        logging.error(f"Sending to dead letter queue: {error}")
        dlq_producer.send('dead-letter-queue', value={
            'original_message': message.value.decode('utf-8', errors='replace'),
            'error': str(error),
            'topic': message.topic,
            'partition': message.partition,
            'offset': message.offset,
            'failed_at': datetime.now(timezone.utc).isoformat()
        }).get(timeout=10)

    # Processed or stored in the dead letter queue: safe to move on
    consumer.commit()`,
    explanation: `Each message is processed inside a try block. If it fails, the original message goes to the dead letter topic together with the error and where it came from, and the consumer moves on. One bad message no longer blocks the partition.

The offset is committed only after the message was processed or safely stored in the dead letter topic. That is why the send is confirmed with get() first.`,
    prerequisites: ['kafka-python'],
    gotchas: [
      'A dead letter topic is only useful if someone looks at it. Alert on new messages there.',
      "Don't send temporary failures such as a timeout straight there. Retry those a few times first.",
      'Invalid JSON fails before process_message is called, so the value is decoded inside the try block and not in a deserializer.',
    ],
    updatedAt,
  },
  // --- airflow ---
  'airflow-xcom-for-task-communication': {
    description: 'Pass a small result from one task to the next with XCom',
    code: `from datetime import datetime

from airflow.sdk import DAG
from airflow.providers.standard.operators.python import PythonOperator
# Airflow 2.x: from airflow import DAG
#              from airflow.operators.python import PythonOperator


def extract_data(ti):
    ti.xcom_push(key="extract_result", value={"records": 1000})


def transform_data(ti):
    data = ti.xcom_pull(task_ids="extract", key="extract_result")
    print(f"Received {data['records']} records")
    ti.xcom_push(key="transform_result", value={"processed_records": data["records"]})


def load_data(ti):
    data = ti.xcom_pull(task_ids="transform", key="transform_result")
    print(f"Loading {data['processed_records']} records")


with DAG(
    "xcom_example",
    schedule="@daily",
    start_date=datetime(2024, 1, 1),
    catchup=False,
) as dag:
    extract = PythonOperator(task_id="extract", python_callable=extract_data)
    transform = PythonOperator(task_id="transform", python_callable=transform_data)
    load = PythonOperator(task_id="load", python_callable=load_data)

    extract >> transform >> load`,
    explanation: `XCom stores small values in the Airflow database under a task id and a key. extract pushes a dictionary, transform pulls it by naming the task and the key, and load does the same with the next result.

A task's return value is also saved as an XCom, under the key return_value. That is why these functions push only once and return nothing else.`,
    prerequisites: ['Airflow 3 (the import path for Airflow 2 is in the comment)'],
    gotchas: [
      'XCom is for small values such as counts, dates and file paths. Save large data to storage and pass its path.',
      'xcom_pull returns None when the other task has not run or used a different key. The order set at the bottom makes sure extract finishes first.',
    ],
    updatedAt,
  },
  'airflow-dynamic-dag-generation': {
    description: 'Create several similar DAGs from one list of settings',
    code: `from datetime import datetime, timedelta

from airflow.sdk import DAG
from airflow.providers.standard.operators.python import PythonOperator
# Airflow 2.x: from airflow import DAG
#              from airflow.operators.python import PythonOperator

CONFIGS = [
    {"name": "sales", "schedule": "0 2 * * *", "tables": ["orders", "customers"]},
    {"name": "marketing", "schedule": "0 3 * * *", "tables": ["campaigns", "leads"]},
    {"name": "finance", "schedule": "0 4 * * *", "tables": ["transactions", "invoices"]},
]


def process_table(table_name):
    print(f"Processing {table_name}")


def create_dag(config):
    with DAG(
        dag_id=f"etl_{config['name']}",
        description=f"ETL pipeline for {config['name']}",
        schedule=config["schedule"],
        start_date=datetime(2024, 1, 1),
        catchup=False,
        default_args={"retries": 2, "retry_delay": timedelta(minutes=5)},
        tags=[config["name"], "dynamic"],
    ) as dag:
        for table in config["tables"]:
            PythonOperator(
                task_id=f"process_{table}",
                python_callable=process_table,
                op_kwargs={"table_name": table},
            )
    return dag


for config in CONFIGS:
    globals()[f"etl_{config['name']}"] = create_dag(config)`,
    explanation: `create_dag builds one DAG from one settings dictionary, and the loop at the bottom calls it for every entry. Airflow finds DAGs by looking at the global variables of the file, so each one is stored in globals() under its own name.

To add a pipeline, add a line to CONFIGS. The tasks, retries and schedule all come from that line.`,
    prerequisites: ['Airflow 3 (the import path for Airflow 2 is in the comment)'],
    gotchas: [
      "Airflow runs this file again and again to look for changes. Keep the settings in the file or a local YAML file, and don't call an API or a database at the top level.",
      'Removing an entry removes its DAG from the list, and its old runs become hard to find. Pause it first if you still need the history.',
    ],
    updatedAt,
  },
};
