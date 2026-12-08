// Flagship PySpark snippets. Each example builds a small DataFrame, runs the
// snippet and prints the result; scripts/verify.py runs them on a local
// SparkSession (`spark`) and compares the printed output.
const updatedAt = '2026-12-08T00:00:00.000Z';

const sparkPrereq = ['PySpark 3.3+ (or Databricks Runtime 11+)', 'An active SparkSession named spark'];

export const flagshipPyspark = {
  'pyspark-window-function-running-total': {
    title: 'PySpark Running Total with a Window',
    description: 'Cumulative sum per group with Window.partitionBy, orderBy and rowsBetween',
    code: `from pyspark.sql import Window
from pyspark.sql import functions as F

w = (
    Window.partitionBy("customer_id")
    .orderBy("order_date", "order_id")
    .rowsBetween(Window.unboundedPreceding, Window.currentRow)
)

result = (
    orders
    .withColumn("running_total", F.sum("amount").over(w))
    .orderBy("customer_id", "order_date", "order_id")
)`,
    explanation: `A window spec describes which rows each calculation can see. partitionBy restarts the total for each customer, orderBy sets the sequence, and rowsBetween(unboundedPreceding, currentRow) includes every earlier row plus the current one.

F.sum(...).over(w) adds the result as a new column without reducing the number of rows, unlike groupBy().agg().`,
    prerequisites: sparkPrereq,
    example: {
      setup: `orders = spark.createDataFrame(
    [(1, 101, "2025-01-01", 50), (2, 102, "2025-01-01", 20), (3, 101, "2025-01-03", 30),
     (4, 101, "2025-01-03", 10), (5, 102, "2025-01-04", 70)],
    "order_id INT, customer_id INT, order_date STRING, amount INT",
)`,
      usage: 'result.show()',
      output: `+--------+-----------+----------+------+-------------+
|order_id|customer_id|order_date|amount|running_total|
+--------+-----------+----------+------+-------------+
|       1|        101|2025-01-01|    50|           50|
|       3|        101|2025-01-03|    30|           80|
|       4|        101|2025-01-03|    10|           90|
|       2|        102|2025-01-01|    20|           20|
|       5|        102|2025-01-04|    70|           90|
+--------+-----------+----------+------+-------------+`,
    },
    gotchas: [
      'Without rowsBetween, an ordered window defaults to a RANGE frame: rows with the same order_date get the same, combined total.',
      'A window without partitionBy moves all data to a single partition. Spark warns about it, and it will not scale.',
      'Include a unique column (order_id) in orderBy so the result is deterministic when dates tie.',
    ],
    tags: ['pyspark', 'window', 'running-total', 'cumulative-sum', 'analytics'],
    updatedAt,
  },

  'pyspark-handle-null-values': {
    title: 'PySpark Handle Null Values',
    description: 'Count, fill, replace and drop nulls with fillna, coalesce and dropna',
    code: `from pyspark.sql import functions as F

# 1. How many nulls does each column have?
null_counts = df.select([
    F.sum(F.col(c).isNull().cast("int")).alias(c) for c in df.columns
])

# 2. Fill with per-column defaults, or with a value from another column
cleaned = (
    df.fillna({"country": "unknown", "visits": 0})
      .withColumn("email", F.coalesce("email", "backup_email"))
      .drop("backup_email")
)

# 3. Drop rows still missing a required field
cleaned = cleaned.dropna(subset=["email"])`,
    explanation: `isNull() gives a boolean column; casting it to int and summing counts the nulls in one pass over the data for every column.

fillna takes a dict of column → default. coalesce returns the first non-null value from its arguments, which is how you fall back to another column.

dropna(subset=[...]) only looks at the listed columns, so rows with gaps elsewhere are kept.`,
    prerequisites: sparkPrereq,
    example: {
      setup: `df = spark.createDataFrame(
    [(1, "ana@example.com", None, "PT", 3),
     (2, None, "ben@example.com", None, None),
     (3, None, None, "BR", 1)],
    "id INT, email STRING, backup_email STRING, country STRING, visits INT",
)`,
      usage: `null_counts.show()
cleaned.orderBy("id").show()`,
      output: `+---+-----+------------+-------+------+
| id|email|backup_email|country|visits|
+---+-----+------------+-------+------+
|  0|    2|           2|      1|     1|
+---+-----+------------+-------+------+

+---+---------------+-------+------+
| id|          email|country|visits|
+---+---------------+-------+------+
|  1|ana@example.com|     PT|     3|
|  2|ben@example.com|unknown|     0|
+---+---------------+-------+------+`,
    },
    gotchas: [
      'fillna only fills columns whose type matches the value: fillna(0) leaves string columns alone, and fillna("x") leaves numbers alone.',
      'In Spark, NULL == NULL is not true. Use eqNullSafe (the <=> operator in SQL) to compare nullable columns, including in join conditions.',
      'Empty strings are not nulls. Convert them first with F.when(F.col(c) == "", None).otherwise(F.col(c)) if the source uses them.',
    ],
    tags: ['pyspark', 'nulls', 'fillna', 'coalesce', 'dropna', 'data-cleaning'],
    updatedAt,
  },

  'pyspark-explode-array-column': {
    title: 'PySpark Explode Arrays into Rows',
    description: 'Turn an array column into one row per element, keeping positions and empty arrays',
    code: `from pyspark.sql import functions as F

# One row per tag; rows with an empty or null array are kept (tag = null)
tags = df.select("post_id", F.explode_outer("tags").alias("tag"))

# Keep the position of each element as well
positions = df.select("post_id", F.posexplode("tags").alias("pos", "tag"))

# And back again: collect rows into an array per key
regrouped = tags.groupBy("post_id").agg(F.sort_array(F.collect_list("tag")).alias("tags"))`,
    explanation: `explode creates one output row per array element and copies the other selected columns onto each. explode_outer does the same but still emits a single row, with null, when the array is empty or null; plain explode drops those rows.

posexplode also returns the element's index, useful when order matters.

collect_list reverses the operation. It skips nulls and does not guarantee order, so sort_array makes the result stable.`,
    prerequisites: sparkPrereq,
    example: {
      setup: `df = spark.createDataFrame(
    [(1, ["sql", "window"]), (2, []), (3, ["spark"])],
    "post_id INT, tags ARRAY<STRING>",
)`,
      usage: `tags.orderBy("post_id", "tag").show()
positions.orderBy("post_id", "pos").show()
regrouped.orderBy("post_id").show()`,
      output: `+-------+------+
|post_id|   tag|
+-------+------+
|      1|   sql|
|      1|window|
|      2|  NULL|
|      3| spark|
+-------+------+

+-------+---+------+
|post_id|pos|   tag|
+-------+---+------+
|      1|  0|   sql|
|      1|  1|window|
|      3|  0| spark|
+-------+---+------+

+-------+-------------+
|post_id|         tags|
+-------+-------------+
|      1|[sql, window]|
|      2|           []|
|      3|      [spark]|
+-------+-------------+`,
    },
    gotchas: [
      'Exploding multiplies rows. Exploding two array columns one after another gives every combination; use arrays_zip first to pair elements up.',
      'For maps, explode returns key and value columns.',
      'Filter before you explode where possible; it is cheaper to drop rows than to drop their exploded copies.',
    ],
    tags: ['pyspark', 'explode', 'arrays', 'flatten', 'collect_list'],
    updatedAt,
  },

  'pyspark-udf-with-type-hints': {
    title: 'PySpark UDF with Type Hints',
    description: 'Write a typed Python UDF that handles nulls, and know when a built-in function is the better choice',
    code: `import re
from typing import Optional

from pyspark.sql import functions as F
from pyspark.sql.types import StringType


@F.udf(returnType=StringType())
def normalize_phone(raw: Optional[str]) -> Optional[str]:
    """Keep digits only and format 10-digit numbers as 555-123-4567."""
    if raw is None:
        return None
    digits = re.sub(r"\\D", "", raw)
    if len(digits) == 11 and digits.startswith("1"):
        digits = digits[1:]
    if len(digits) != 10:
        return None
    return f"{digits[:3]}-{digits[3:6]}-{digits[6:]}"


# Simple logic is better done with built-ins: no Python round trip
digits_only = F.regexp_replace("phone", r"\\D", "")

result = df.select(
    "phone",
    normalize_phone("phone").alias("normalized"),
    digits_only.alias("digits_only"),
)`,
    explanation: `@F.udf wraps a Python function so it can be applied to a column. returnType tells Spark the type of the new column; the Python type hints document the same contract for readers and type checkers.

Spark sends each value to a Python worker process and back, so the function must handle None itself (Spark passes nulls through as None) and must return the declared type, or the value silently becomes null.

UDFs are opaque to Spark's optimiser and are slower than built-in functions. Use them for logic that the functions module can't express, as with the branching here; the digits_only column shows the built-in route for the simple part.`,
    prerequisites: sparkPrereq,
    example: {
      setup: `df = spark.createDataFrame(
    [("(555) 123-4567",), ("+1 555 987 6543",), ("12345",), (None,)],
    "phone STRING",
)`,
      usage: 'result.show(truncate=False)',
      output: `+---------------+------------+-----------+
|phone          |normalized  |digits_only|
+---------------+------------+-----------+
|(555) 123-4567 |555-123-4567|5551234567 |
|+1 555 987 6543|555-987-6543|15559876543|
|12345          |NULL        |12345      |
|NULL           |NULL        |NULL       |
+---------------+------------+-----------+`,
    },
    gotchas: [
      'If the function returns a value of a different type than returnType (an int for StringType, say), Spark stores null instead of raising an error.',
      'For numeric or vectorisable work, a pandas_udf processes whole batches through Apache Arrow and is usually much faster than a row-at-a-time UDF. It needs pyarrow on the cluster.',
      'Register the function with spark.udf.register("normalize_phone", normalize_phone) to call it from SQL.',
      'UDFs block predicate pushdown: filtering on a UDF result reads all the data first.',
    ],
    tags: ['pyspark', 'udf', 'python', 'type-hints', 'performance'],
    updatedAt,
  },

  'pyspark-json-parsing': {
    title: 'PySpark Parse a JSON String Column',
    description: 'Parse JSON text into typed columns with from_json and an explicit schema',
    code: `from pyspark.sql import functions as F
from pyspark.sql.types import (ArrayType, DoubleType, StringType,
                               StructField, StructType)

schema = StructType([
    StructField("user", StringType()),
    StructField("amount", DoubleType()),
    StructField("items", ArrayType(StringType())),
    StructField("_corrupt", StringType()),   # receives text that isn't valid JSON
])

parsed = (
    raw.withColumn("data", F.from_json("payload", schema,
                                       {"columnNameOfCorruptRecord": "_corrupt"}))
       .select(
           "event_id",
           F.col("data.user").alias("user"),
           F.col("data.amount").alias("amount"),
           F.size("data.items").alias("item_count"),
           F.col("data._corrupt").isNotNull().alias("is_invalid"),
       )
)`,
    explanation: `from_json turns a string column into a struct using the schema you give it. Fields are then read with dot notation (data.user).

An explicit schema is faster than inferring one and protects you from surprises: fields not in the schema are ignored, and missing fields become null.

When the text is not valid JSON, the default PERMISSIVE mode does not fail the job: every field comes back null. Adding a string field and naming it with columnNameOfCorruptRecord captures the original text there, so bad records are easy to count or route elsewhere.`,
    prerequisites: sparkPrereq,
    example: {
      setup: `raw = spark.createDataFrame(
    [(1, '{"user": "ana", "amount": 12.5, "items": ["a", "b"]}'),
     (2, '{"user": "ben", "extra": true}'),
     (3, 'not json')],
    "event_id INT, payload STRING",
)`,
      usage: 'parsed.orderBy("event_id").show()',
      output: `+--------+----+------+----------+----------+
|event_id|user|amount|item_count|is_invalid|
+--------+----+------+----------+----------+
|       1| ana|  12.5|         2|     false|
|       2| ben|  NULL|        -1|     false|
|       3|NULL|  NULL|        -1|      true|
+--------+----+------+----------+----------+`,
    },
    gotchas: [
      'F.size returns -1 for a null array in the default configuration, as the example shows. Wrap it in F.when if you need 0 or null instead.',
      'To get a schema from a sample, use F.schema_of_json(\'{"user": "ana"}\') or spark.read.json on a few rows, then hard-code the result.',
      'For JSON files rather than a string column, read them directly with spark.read.schema(schema).json(path).',
    ],
    tags: ['pyspark', 'json', 'from_json', 'schema', 'parsing'],
    updatedAt,
  },

  'pyspark-conditional-aggregation': {
    title: 'PySpark Conditional Aggregation',
    description: 'Count and sum by condition inside one groupBy with when and otherwise',
    code: `from pyspark.sql import functions as F

summary = (
    orders.groupBy("region")
    .agg(
        F.count("*").alias("orders"),
        F.sum(F.when(F.col("status") == "returned", 1).otherwise(0)).alias("returned"),
        F.sum(F.when(F.col("amount") >= 100, F.col("amount")).otherwise(0)).alias("large_order_revenue"),
        F.round(F.avg(F.when(F.col("status") != "returned", F.col("amount"))), 2).alias("avg_kept_order"),
    )
    .orderBy("region")
)`,
    explanation: `F.when(condition, value).otherwise(other) is SQL's CASE WHEN. Wrapping it in an aggregate function computes several filtered metrics in a single pass over the data.

Leaving out otherwise() makes non-matching rows null. avg ignores nulls, so avg_kept_order averages only the rows that weren't returned; with otherwise(0) the zeros would drag the average down.`,
    prerequisites: sparkPrereq,
    example: {
      setup: `orders = spark.createDataFrame(
    [("EU", "shipped", 120.0), ("EU", "returned", 80.0), ("EU", "shipped", 40.0),
     ("US", "shipped", 300.0), ("US", "shipped", 60.0)],
    "region STRING, status STRING, amount DOUBLE",
)`,
      usage: 'summary.show()',
      output: `+------+------+--------+-------------------+--------------+
|region|orders|returned|large_order_revenue|avg_kept_order|
+------+------+--------+-------------------+--------------+
|    EU|     3|       1|              120.0|          80.0|
|    US|     2|       0|              300.0|         180.0|
+------+------+--------+-------------------+--------------+`,
    },
    gotchas: [
      'Spark 3.5+ also has F.count_if(condition), which is shorter for plain counts.',
      'If the column you compare can be null, the condition is null too, and when() treats that as false.',
      'For one column per category value, groupBy().pivot("status").agg(...) can be simpler than writing one when() per value.',
    ],
    tags: ['pyspark', 'aggregation', 'when', 'conditional', 'groupby', 'case-when'],
    updatedAt,
  },

  'pyspark-dynamic-column-renaming': {
    title: 'PySpark Rename Columns Dynamically',
    description: 'Clean all column names to snake_case and apply a rename mapping in one step',
    code: `import re

from pyspark.sql import functions as F


def snake_case(name: str) -> str:
    name = re.sub(r"[^0-9a-zA-Z]+", "_", name.strip())
    name = re.sub(r"(?<=[a-z0-9])(?=[A-Z])", "_", name)   # camelCase -> camel_Case
    return name.strip("_").lower()


def rename_columns(df, mapping=None):
    mapping = mapping or {}
    return df.select([
        F.col(f"\`{c}\`").alias(mapping.get(c, snake_case(c))) for c in df.columns
    ])`,
    explanation: `A single select with aliases renames every column in one projection. Calling withColumnRenamed in a loop works too, but each call adds a step to the query plan, which gets slow with hundreds of columns.

Column names with spaces or dots must be wrapped in backticks when referenced, otherwise Spark reads a dot as "field of a struct".

The mapping wins over the automatic snake_case name, so you can fix the few columns the rule gets wrong.`,
    prerequisites: sparkPrereq,
    example: {
      setup: `df = spark.createDataFrame(
    [(1, "Ana", "2025-01-01", 9.5)],
    ["Customer ID", "firstName", "signup.date", "Score (%)"],
)`,
      usage: `print(rename_columns(df).columns)
print(rename_columns(df, {"Score (%)": "score_pct"}).columns)`,
      output: `['customer_id', 'first_name', 'signup_date', 'score']
['customer_id', 'first_name', 'signup_date', 'score_pct']`,
    },
    gotchas: [
      'Two source names can clean up to the same name (for example "Order ID" and "order_id"). Check len(set(new_names)) == len(new_names) before writing.',
      'Spark 3.4+ has df.withColumnsRenamed(mapping) for a plain dict rename.',
      'Delta tables reject some characters in column names (spaces, commas, ;{}()=) unless column mapping is enabled, so clean names before the first write.',
    ],
    tags: ['pyspark', 'columns', 'rename', 'snake-case', 'schema'],
    updatedAt,
  },

  'pyspark-data-quality-checks': {
    title: 'PySpark Data Quality Checks',
    description: 'Check nulls, duplicates and value ranges in one pass and fail the job on errors',
    code: `from pyspark.sql import functions as F


def run_checks(df, key, not_null=(), ranges=None):
    ranges = ranges or {}
    exprs = [F.count("*").alias("rows"),
             (F.count("*") - F.countDistinct(key)).alias(f"duplicate_{key}")]
    exprs += [F.sum(F.col(c).isNull().cast("int")).alias(f"null_{c}") for c in not_null]
    exprs += [F.sum((~F.col(c).between(lo, hi)).cast("int")).alias(f"out_of_range_{c}")
              for c, (lo, hi) in ranges.items()]

    stats = df.agg(*exprs).first().asDict()
    failures = {k: v for k, v in stats.items() if k != "rows" and v}
    return stats, failures`,
    explanation: `All checks are expressions inside a single agg() call, so Spark scans the data once no matter how many checks you add.

count("*") − countDistinct(key) is the number of extra rows that share a key. isNull().cast("int") summed counts nulls; ~between(lo, hi) counts values outside the allowed range (nulls are not counted there, because the comparison is null).

The function returns the numbers and a dict of the checks that failed, so the caller decides whether to log, alert or raise.`,
    prerequisites: sparkPrereq,
    example: {
      setup: `df = spark.createDataFrame(
    [(1, "a@x.com", 34), (2, None, 29), (2, "c@x.com", 41), (4, "d@x.com", 212)],
    "user_id INT, email STRING, age INT",
)`,
      usage: `stats, failures = run_checks(df, key="user_id", not_null=["email"], ranges={"age": (0, 120)})
print(stats)
if failures:
    print("FAILED:", failures)`,
      output: `{'rows': 4, 'duplicate_user_id': 1, 'null_email': 1, 'out_of_range_age': 1}
FAILED: {'duplicate_user_id': 1, 'null_email': 1, 'out_of_range_age': 1}`,
    },
    gotchas: [
      'countDistinct ignores nulls, so null keys count as duplicates here. Add the key to not_null to report them separately.',
      'On very large tables, approx_count_distinct is much cheaper; it is accurate enough to detect "are there duplicates at all".',
      'For many datasets and rules, look at Delta Live Tables expectations, Great Expectations or pydeequ.',
    ],
    tags: ['pyspark', 'data-quality', 'validation', 'nulls', 'duplicates', 'testing'],
    updatedAt,
  },

  'pyspark-complex-nested-json-parsing': {
    title: 'PySpark Flatten Nested JSON (Structs and Arrays)',
    description: 'Select nested struct fields and explode arrays of structs into a flat table',
    code: `from pyspark.sql import functions as F

flat = (
    orders
    .select(
        "order_id",
        F.col("customer.name").alias("customer_name"),
        F.col("customer.address.city").alias("city"),
        F.explode("lines").alias("line"),
    )
    .select(
        "order_id", "customer_name", "city",
        F.col("line.sku").alias("sku"),
        F.col("line.qty").alias("qty"),
        (F.col("line.qty") * F.col("line.price")).alias("line_total"),
    )
)`,
    explanation: `Struct fields are reached with dot paths (customer.address.city) at any depth. Arrays of structs need explode first, which turns each array element into its own row; its fields are then available through the new column (line.sku).

Doing this in two selects keeps the query readable: the first one reshapes, the second one picks and computes the final columns.`,
    prerequisites: sparkPrereq,
    example: {
      setup: `import json

docs = [
    {"order_id": 1, "customer": {"name": "Ana", "address": {"city": "Porto"}},
     "lines": [{"sku": "A1", "qty": 2, "price": 5.0}, {"sku": "B7", "qty": 1, "price": 12.5}]},
    {"order_id": 2, "customer": {"name": "Ben", "address": {"city": "Lyon"}},
     "lines": [{"sku": "A1", "qty": 4, "price": 5.0}]},
]
orders = spark.read.json(spark.sparkContext.parallelize([json.dumps(d) for d in docs]))`,
      usage: 'flat.orderBy("order_id", "sku").show()',
      output: `+--------+-------------+-----+---+---+----------+
|order_id|customer_name| city|sku|qty|line_total|
+--------+-------------+-----+---+---+----------+
|       1|          Ana|Porto| A1|  2|      10.0|
|       1|          Ana|Porto| B7|  1|      12.5|
|       2|          Ben| Lyon| A1|  4|      20.0|
+--------+-------------+-----+---+---+----------+`,
    },
    gotchas: [
      'explode drops orders whose lines array is empty or null; use explode_outer to keep them.',
      'Schema inference on JSON reads the data an extra time and may pick different types on different days. Use an explicit schema in production.',
      'F.col("customer.*") expands every field of a struct at once, but you lose control over the column names.',
    ],
    tags: ['pyspark', 'json', 'nested', 'struct', 'explode', 'flatten'],
    updatedAt,
  },

  'pyspark-broadcast-join-for-performance': {
    title: 'PySpark Broadcast Join',
    description: 'Join a large table to a small one without a shuffle using broadcast()',
    code: `from pyspark.sql import functions as F

enriched = sales.join(F.broadcast(countries), on="country_code", how="left")

# Confirm Spark chose a broadcast join
plan = enriched._jdf.queryExecution().executedPlan().toString()
print("BroadcastHashJoin" in plan)`,
    explanation: `A normal join shuffles both tables across the cluster so that matching keys end up together. When one side is small (a lookup or dimension table), broadcast() sends a full copy of it to every executor instead, and the big table is joined where it already sits, with no shuffle.

Spark broadcasts tables under spark.sql.autoBroadcastJoinThreshold (10 MB by default) on its own; the hint forces it when size estimates are wrong, such as after filters or UDFs. You can also check the physical plan with enriched.explain().`,
    prerequisites: sparkPrereq,
    example: {
      setup: `sales = spark.createDataFrame(
    [(1, "PT", 20.0), (2, "FR", 35.0), (3, "PT", 15.0), (4, "XX", 9.0)],
    "sale_id INT, country_code STRING, amount DOUBLE",
)
countries = spark.createDataFrame(
    [("PT", "Portugal", "EU"), ("FR", "France", "EU")],
    "country_code STRING, country STRING, region STRING",
)`,
      usage: 'enriched.orderBy("sale_id").show()',
      output: `True
+------------+-------+------+--------+------+
|country_code|sale_id|amount| country|region|
+------------+-------+------+--------+------+
|          PT|      1|  20.0|Portugal|    EU|
|          FR|      2|  35.0|  France|    EU|
|          PT|      3|  15.0|Portugal|    EU|
|          XX|      4|   9.0|    NULL|  NULL|
+------------+-------+------+--------+------+`,
    },
    gotchas: [
      'Broadcast only small tables: the whole table must fit in the driver’s and every executor’s memory.',
      'With a left join, only the right-hand table can be broadcast. Broadcasting the left side of a left join is ignored.',
      'Adaptive Query Execution (on by default since Spark 3.2) can switch to a broadcast join at runtime once it sees the real table sizes.',
    ],
    tags: ['pyspark', 'join', 'broadcast', 'performance', 'shuffle', 'optimization'],
    updatedAt,
  },
};
