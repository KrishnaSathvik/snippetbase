// Reviewed snippets added after the original library. Permanent ids, same
// shape as the seed: explanation, a runnable example, and gotchas.
const updatedAt = new Date('2026-12-08').toISOString();

export const additions = [
  {
    id: 'sql-anti-join-with-not-exists',
    slug: 'anti-join-with-not-exists',
    title: 'SQL Anti-Join with NOT EXISTS',
    language: 'sql',
    code: `SELECT c.customer_id, c.name
FROM customers c
WHERE NOT EXISTS (
  SELECT 1
  FROM orders o
  WHERE o.customer_id = c.customer_id
)
ORDER BY c.customer_id;`,
    description: 'Find the rows in one table that have no match in another',
    explanation: `NOT EXISTS keeps a customer only when the inner query finds no order for that customer. It is an anti-join: the rows you want are the ones that do not match.

The inner SELECT 1 does not return data you use. It only answers "is there at least one row?". As soon as the engine finds one matching order, that customer is rejected.

This is safer than NOT IN when the other table can contain NULL. NOT IN becomes unknown for every row if the compared column has a NULL, so the query can return nothing. NOT EXISTS does not have that problem.`,
    example: {
      setup: `CREATE TABLE customers (customer_id INTEGER, name TEXT);
CREATE TABLE orders (order_id INTEGER, customer_id INTEGER, amount INTEGER);
INSERT INTO customers VALUES (1, 'Ann'), (2, 'Bo'), (3, 'Cy');
INSERT INTO orders VALUES (10, 1, 40), (11, 3, 15), (12, 1, 20);`,
      output: {
        columns: ['customer_id', 'name'],
        rows: [[2, 'Bo']],
      },
    },
    gotchas: [
      'A LEFT JOIN ... WHERE right.id IS NULL does the same job, but a NULL in the join key can look like a non-match. NOT EXISTS compares with the WHERE inside the subquery, so a NULL key simply fails to match.',
      'NOT IN (SELECT customer_id FROM orders) returns no rows at all if any customer_id in orders is NULL. Prefer NOT EXISTS when the column is nullable.',
    ],
    expectedCompatibility: ['PostgreSQL', 'MySQL', 'SQL Server', 'Snowflake', 'BigQuery', 'DuckDB', 'Spark SQL'],
    tags: ['anti-join', 'not-exists', 'join', 'filtering'],
    createdAt: updatedAt,
    updatedAt,
  },

  {
    id: 'sql-moving-average',
    slug: 'moving-average',
    title: 'SQL Moving Average of Recent Rows',
    language: 'sql',
    code: `SELECT
  day,
  amount,
  AVG(amount) OVER (
    ORDER BY day
    ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
  ) AS moving_avg
FROM sales
ORDER BY day;`,
    description: 'Average each row with the two rows that come before it',
    explanation: `AVG() with OVER (...) computes the average without collapsing the table into one row per group. Each output row still shows that day's amount, plus the average of a small slice of the table.

ROWS BETWEEN 2 PRECEDING AND CURRENT ROW means "this row and up to two rows earlier in ORDER BY day order". The first day has no earlier rows, so its average is just itself. The second day averages two values. From the third day on, the window is always three rows.

Leave out PARTITION BY for one series. Add PARTITION BY product when each product should have its own moving average.`,
    example: {
      setup: `CREATE TABLE sales (day TEXT, amount INTEGER);
INSERT INTO sales VALUES
  ('2025-01-01', 10),
  ('2025-01-02', 20),
  ('2025-01-03', 30),
  ('2025-01-04', 40);`,
      output: {
        columns: ['day', 'amount', 'moving_avg'],
        rows: [
          ['2025-01-01', 10, 10],
          ['2025-01-02', 20, 15],
          ['2025-01-03', 30, 20],
          ['2025-01-04', 40, 30],
        ],
      },
    },
    gotchas: [
      'The first rows have a shorter window. Day one averages 1 value, day two averages 2, and only later rows average 3. That is what ROWS BETWEEN does, not a bug.',
      'Without the ROWS clause, an ordered window defaults to a RANGE frame. Rows that share the same ORDER BY value are treated as peers and can pull extra rows into the average.',
      'AVG returns a fractional number. If you need a fixed number of decimal places, round it in the query that displays the result.',
    ],
    expectedCompatibility: ['PostgreSQL', 'MySQL 8+', 'SQL Server', 'Snowflake', 'BigQuery', 'DuckDB', 'Spark SQL'],
    tags: ['moving-average', 'analytics', 'rows'],
    createdAt: updatedAt,
    updatedAt,
  },

  {
    id: 'sql-rank-and-dense-rank',
    slug: 'rank-and-dense-rank',
    title: 'SQL RANK and DENSE_RANK for Ties',
    language: 'sql',
    code: `SELECT
  name,
  score,
  RANK() OVER (ORDER BY score DESC) AS rank,
  DENSE_RANK() OVER (ORDER BY score DESC) AS dense_rank
FROM scores
ORDER BY score DESC, name;`,
    description: 'Number tied rows the same, with or without a gap before the next place',
    explanation: `RANK and DENSE_RANK both give the same number to rows that tie on ORDER BY. They differ on what number comes next.

RANK skips. Two people tied for 1st means the next person is 3rd, because two places were taken. DENSE_RANK does not skip, so the next person is 2nd.

Use RANK for a competition-style place ("two people are first, the next is third"). Use DENSE_RANK when you want the next distinct value, such as the top 3 scores even if several people share a score.`,
    example: {
      setup: `CREATE TABLE scores (name TEXT, score INTEGER);
INSERT INTO scores VALUES ('Ann', 100), ('Bo', 100), ('Cy', 90);`,
      output: {
        columns: ['name', 'score', 'rank', 'dense_rank'],
        rows: [
          ['Ann', 100, 1, 1],
          ['Bo', 100, 1, 1],
          ['Cy', 90, 3, 2],
        ],
      },
    },
    gotchas: [
      'A tie is defined only by the window ORDER BY. Ann and Bo tie because both have score 100. The outer ORDER BY name only decides how those tied rows are printed.',
      'ROW_NUMBER() never ties: it would give Ann and Bo 1 and 2 in an arbitrary order unless you add a unique tie-breaker.',
      'To keep everyone tied for the top score, filter DENSE_RANK() = 1 in an outer query. A window result cannot be filtered in the same SELECT\'s WHERE.',
    ],
    expectedCompatibility: ['PostgreSQL', 'MySQL 8+', 'SQL Server', 'Snowflake', 'BigQuery', 'DuckDB', 'Spark SQL'],
    tags: ['rank', 'dense-rank', 'ties', 'analytics'],
    createdAt: updatedAt,
    updatedAt,
  },

  {
    id: 'sql-replace-nulls-with-coalesce',
    slug: 'replace-nulls-with-coalesce',
    title: 'SQL Replace NULLs with COALESCE',
    language: 'sql',
    code: `SELECT
  product,
  COALESCE(units, 0) AS units,
  COALESCE(note, 'unknown') AS note
FROM inventory
ORDER BY product;`,
    description: 'Fill in a missing value with the first argument that is not NULL',
    explanation: `COALESCE returns the first argument that is not NULL. COALESCE(units, 0) leaves a real count alone and turns a missing count into 0, so later sums and comparisons do not drop the row.

It can take more than two arguments and walks them left to right. COALESCE(preferred, fallback, 'unknown') uses preferred when it is present, otherwise fallback, otherwise the literal.

COALESCE does not treat an empty string as missing. An empty string is a value, so it is returned as-is. Use NULLIF(note, '') first if blanks should count as missing.`,
    example: {
      setup: `CREATE TABLE inventory (product TEXT, units INTEGER, note TEXT);
INSERT INTO inventory VALUES
  ('A', 5, NULL),
  ('B', NULL, 'backorder'),
  ('C', NULL, NULL);`,
      output: {
        columns: ['product', 'units', 'note'],
        rows: [
          ['A', 5, 'unknown'],
          ['B', 0, 'backorder'],
          ['C', 0, 'unknown'],
        ],
      },
    },
    gotchas: [
      "COALESCE(units, 0) hides the difference between 'we counted zero' and 'we have no count'. Keep the NULL if that difference matters, and only fill it in the report query.",
      "An empty string is not NULL. COALESCE of an empty string returns the empty string. NULLIF(note, '') turns a blank into NULL before COALESCE sees it.",
      'SUM skips NULL and still returns a total. You do not need COALESCE on every row just to make SUM work. You need it when a missing value should display as 0.',
    ],
    expectedCompatibility: ['PostgreSQL', 'MySQL', 'SQL Server', 'Snowflake', 'BigQuery', 'DuckDB', 'Spark SQL'],
    tags: ['coalesce', 'null', 'missing-values'],
    createdAt: updatedAt,
    updatedAt,
  },

  {
    id: 'sql-filter-groups-with-having',
    slug: 'filter-groups-with-having',
    title: 'SQL Filter Groups with HAVING',
    language: 'sql',
    code: `SELECT
  customer_id,
  COUNT(*) AS orders,
  SUM(amount) AS total
FROM orders
GROUP BY customer_id
HAVING SUM(amount) >= 100
ORDER BY customer_id;`,
    description: 'Keep only the groups whose combined value passes a test',
    explanation: `WHERE filters rows before they are grouped. HAVING filters the groups after COUNT and SUM have been computed. A condition on SUM(amount) cannot go in WHERE, because that sum does not exist yet.

Here each customer is one group. Customers whose orders add up to less than 100 are dropped. The customers who remain still show their order count and total.

You can repeat the aggregate in HAVING, or, in engines that allow it, refer to the SELECT alias. Repeating the expression is the form that works everywhere.`,
    example: {
      setup: `CREATE TABLE orders (order_id INTEGER, customer_id INTEGER, amount INTEGER);
INSERT INTO orders VALUES
  (1, 101, 40),
  (2, 101, 70),
  (3, 102, 30),
  (4, 103, 80),
  (5, 103, 25);`,
      output: {
        columns: ['customer_id', 'orders', 'total'],
        rows: [
          [101, 2, 110],
          [103, 2, 105],
        ],
      },
    },
    gotchas: [
      'WHERE customer_id = 101 removes rows first. HAVING SUM(amount) >= 100 removes groups. Putting the sum test in WHERE is a syntax error.',
      'HAVING without GROUP BY treats the whole table as one group, so the query returns one row or none.',
      'Filter raw rows in WHERE when you can. HAVING runs after the grouping, so a WHERE that drops cancelled orders first is cheaper than grouping them and throwing the group away.',
    ],
    expectedCompatibility: ['PostgreSQL', 'MySQL', 'SQL Server', 'Snowflake', 'BigQuery', 'DuckDB', 'Spark SQL'],
    tags: ['having', 'group-by', 'aggregation', 'filtering'],
    createdAt: updatedAt,
    updatedAt,
  },

  {
    id: 'python-count-values-with-counter',
    slug: 'count-values-with-counter',
    title: 'Python Count Values with Counter',
    language: 'python',
    code: `from collections import Counter


def top_counts(values, n=3):
    """Return the n most common values as (value, count) pairs.

    Ties keep the value that appeared first.
    """
    return Counter(values).most_common(n)`,
    description: 'Count how often each value appears and keep the most common ones',
    explanation: `Counter is a dict that starts every missing key at zero and adds one for each item you give it. most_common(n) returns the n largest counts as a list of pairs, highest first.

The input can be any iterable: a list of tags, a column of statuses, or a string of characters. You do not need to sort it first.

When two values share a count, most_common keeps the one that was seen first. That order is stable for a given input, which makes the result easy to test.`,
    example: {
      usage: `tags = ["sql", "python", "sql", "sql", "python", "spark"]
for name, count in top_counts(tags, n=2):
    print(f"{name} {count}")`,
      output: `sql 3
python 2`,
    },
    gotchas: [
      'most_common ties are broken by first-seen order, not alphabetically. If you need a stable alphabetical tie-break, sort the pairs yourself.',
      "Counter counts items as they compare equal. 1 and '1' are different keys, and 'SQL' and 'sql' are different keys.",
      'Passing a string counts characters, not words. Split the string first if you meant to count words.',
    ],
    tags: ['counter', 'frequency', 'collections'],
    createdAt: updatedAt,
    updatedAt,
  },

  {
    id: 'python-read-csv-rows',
    slug: 'read-csv-rows',
    title: 'Python Read CSV Rows by Column Name',
    language: 'python',
    code: `import csv
import io


def read_amounts(text):
    """Read CSV text into (id, amount) pairs, using the header names.

    Amounts are integers. A blank amount becomes 0.
    """
    reader = csv.DictReader(io.StringIO(text))
    rows = []
    for row in reader:
        amount = int(row["amount"]) if row["amount"] else 0
        rows.append((row["id"], amount))
    return rows`,
    description: 'Parse CSV text into rows keyed by the header, not by column position',
    explanation: `csv.DictReader uses the first line as the field names. Each later line becomes a dict, so row["amount"] still works if someone inserts a column before it.

io.StringIO lets the same function read a string in a test or an API response. For a file on disk, pass the open file handle to DictReader instead of StringIO.

A blank cell arrives as an empty string, not as None. The function treats that blank as 0 and parses every other amount with int.`,
    example: {
      usage: `text = "id,amount\\nA,10\\nB,\\nC,4\\n"
for row_id, amount in read_amounts(text):
    print(row_id, amount)`,
      output: `A 10
B 0
C 4`,
    },
    gotchas: [
      "DictReader does not convert types. Amounts arrive as strings, so int(row['amount']) is required before you add them.",
      "A blank cell is '', not None. int('') raises ValueError. Check for the blank before converting.",
      "The header names must match exactly, including case. 'Amount' and 'amount' are different keys.",
    ],
    tags: ['csv', 'parsing', 'files'],
    createdAt: updatedAt,
    updatedAt,
  },

  {
    id: 'python-group-sorted-rows',
    slug: 'group-sorted-rows',
    title: 'Python Group Sorted Rows',
    language: 'python',
    code: `from itertools import groupby


def totals_by_day(rows):
    """Sum amounts for each day.

    rows are (day, amount) pairs. Days do not have to be sorted yet.
    """
    ordered = sorted(rows, key=lambda row: row[0])
    totals = []
    for day, group in groupby(ordered, key=lambda row: row[0]):
        totals.append((day, sum(amount for _, amount in group)))
    return totals`,
    description: 'Sum a list of rows by day after sorting them into groups',
    explanation: `itertools.groupby only groups items that are already next to each other. If Monday, Tuesday, Monday is the input, you get three groups, not two. Sorting by the same key first puts equal days together, which is what groupby expects.

Each group is an iterator of the rows for that day. Summing it consumes the iterator, so read what you need before the loop moves on.

A dict works too and does not need a sort. groupby is the better fit when the rows are already ordered, or when you want the groups in sorted-key order without a second pass.`,
    example: {
      usage: `rows = [("2025-01-02", 5), ("2025-01-01", 10), ("2025-01-01", 3)]
for day, total in totals_by_day(rows):
    print(day, total)`,
      output: `2025-01-01 13
2025-01-02 5`,
    },
    gotchas: [
      'groupby does not look ahead or behind. Unsorted input splits one day into several groups. Sort with the same key you group by.',
      'The group iterator is single-use. Storing the group object and reading it later, after the loop has moved on, yields nothing.',
      'The sort key and the group key must agree. Sorting by amount and grouping by day does not put the same days together.',
    ],
    tags: ['groupby', 'itertools', 'aggregation'],
    createdAt: updatedAt,
    updatedAt,
  },

  {
    id: 'python-split-text-into-overlapping-chunks',
    slug: 'split-text-into-overlapping-chunks',
    title: 'Split a Document into Overlapping Word Chunks',
    language: 'python',
    code: `def chunk_words(text, size, overlap):
    """Split text into word windows.

    size is how many words each chunk holds.
    overlap is how many words the next chunk reuses.
    """
    words = text.split()
    if size <= 0:
        raise ValueError("size must be positive")
    if overlap < 0 or overlap >= size:
        raise ValueError("overlap must be smaller than size")
    step = size - overlap
    chunks = []
    for start in range(0, len(words), step):
        window = words[start:start + size]
        if not window:
            break
        chunks.append(" ".join(window))
        if start + size >= len(words):
            break
    return chunks`,
    description: 'Break a long document into word windows that share a few words with the next window',
    explanation: `A model has a limited amount of text it can read at once. Chunking cuts a document into pieces that fit, and a small overlap keeps a sentence that lands on the boundary from being split away from its neighbors.

The function splits on whitespace, then walks forward by size minus overlap. With size 4 and overlap 2, the step is 2 words: the next window starts two words later and repeats the last two words of the previous window.

The last window is shorter when the document runs out of words. That is expected. Dropping it would throw away the ending.`,
    example: {
      usage: `for chunk in chunk_words("one two three four five six", size=4, overlap=2):
    print(chunk)`,
      output: `one two three four
three four five six`,
    },
    gotchas: [
      'overlap must be smaller than size. An overlap equal to size makes the step 0, and the loop would never move forward.',
      'split() treats punctuation as part of the word. "fish." and "fish" are different words. Strip punctuation first if you need them to match.',
      'This counts words, not model tokens. A word window of 200 can still be too long or too short for a given model.',
    ],
    tags: ['chunks', 'overlap', 'documents'],
    createdAt: updatedAt,
    updatedAt,
  },

  {
    id: 'python-cosine-similarity',
    slug: 'cosine-similarity',
    title: 'Cosine Similarity of Two Score Vectors',
    language: 'python',
    code: `import math


def cosine_similarity(left, right):
    """Similarity of two equal-length vectors, from -1 to 1.

    1 means the same direction. 0 means a right angle.
    """
    if len(left) != len(right) or not left:
        raise ValueError("vectors must be the same non-empty length")
    dot = sum(a * b for a, b in zip(left, right))
    left_norm = math.sqrt(sum(a * a for a in left))
    right_norm = math.sqrt(sum(b * b for b in right))
    if left_norm == 0 or right_norm == 0:
        raise ValueError("a zero vector has no direction")
    return dot / (left_norm * right_norm)`,
    description: 'Compare two lists of numbers by the angle between them, ignoring their length',
    explanation: `Cosine similarity divides the dot product by the length of each vector. Two vectors that point the same way score 1 even when one list has bigger numbers. Two vectors at a right angle score 0.

That is why it is used to compare embeddings and other score lists: a longer document should not automatically look more similar just because it has more words.

Both lists must be the same length and built from the same column order. Swapping two positions in only one list compares different features and the score is meaningless.`,
    example: {
      usage: `pairs = [([1, 0], [1, 0]), ([1, 0], [0, 1]), ([1, 1], [1, 0])]
for left, right in pairs:
    print(f"{cosine_similarity(left, right):.3f}")`,
      output: `1.000
0.000
0.707`,
    },
    gotchas: [
      'A vector of all zeros has no direction. The function raises instead of returning 0, because 0 would look like "unrelated" rather than "undefined".',
      'Cosine ignores magnitude. If the size of the numbers is the signal you care about, use the dot product or a distance that keeps magnitude.',
      'The lists must line up. Comparing [cats, dogs] with [dogs, cats] is a different question from comparing them in the same order.',
    ],
    tags: ['cosine', 'similarity', 'vectors'],
    createdAt: updatedAt,
    updatedAt,
  },

  {
    id: 'python-softmax-probabilities',
    slug: 'softmax-probabilities',
    title: 'Turn Scores into Probabilities',
    language: 'python',
    code: `import math


def softmax(scores):
    """Turn raw scores into probabilities that add up to 1.

    Subtracting the largest score keeps exp() from overflowing.
    """
    if not scores:
        raise ValueError("scores must not be empty")
    peak = max(scores)
    weights = [math.exp(score - peak) for score in scores]
    total = sum(weights)
    return [weight / total for weight in weights]`,
    description: 'Convert a list of raw scores into probabilities that add up to 1',
    explanation: `Softmax runs each score through exp and divides by the total, so the results are positive and sum to 1. A higher score gets a larger share. The gap between scores matters: scores of 1, 2 and 3 put most of the mass on 3, but not all of it.

Subtracting the largest score before exp does not change the probabilities. It keeps the powers from growing so large that they overflow. The largest shifted score is 0, and exp(0) is 1.

The order of the output matches the order of the input. Pair it back up with the labels before you show it.`,
    example: {
      usage: `for value in softmax([1, 2, 3]):
    print(f"{value:.3f}")`,
      output: `0.090
0.245
0.665`,
    },
    gotchas: [
      'Softmax always spreads some probability onto the smaller scores. The largest score is the most likely label, not a certain one.',
      'Adding the same number to every score does not change the result. Multiplying every score by a constant does. A larger multiplier makes the top score more extreme.',
      'An empty list has no probabilities. The function raises instead of returning an empty list that a caller might treat as success.',
    ],
    tags: ['softmax', 'probability', 'scores'],
    createdAt: updatedAt,
    updatedAt,
  },

  {
    id: 'python-precision-and-recall',
    slug: 'precision-and-recall',
    title: 'Precision and Recall for Binary Labels',
    language: 'python',
    code: `def precision_recall(actual, predicted):
    """Precision and recall for the positive label 1.

    actual and predicted are sequences of 0 and 1, the same length.
    """
    if len(actual) != len(predicted) or not actual:
        raise ValueError("actual and predicted must be the same non-empty length")
    true_positive = 0
    predicted_positive = 0
    actual_positive = 0
    for truth, guess in zip(actual, predicted):
        if guess == 1:
            predicted_positive += 1
            if truth == 1:
                true_positive += 1
        if truth == 1:
            actual_positive += 1
    precision = true_positive / predicted_positive if predicted_positive else 0.0
    recall = true_positive / actual_positive if actual_positive else 0.0
    return precision, recall`,
    description: 'Measure how many predicted positives were right, and how many real positives were found',
    explanation: `Precision asks: of the rows the model called positive, how many really were? Recall asks: of the rows that really were positive, how many did the model find?

Both use the same true positives, the rows where actual and predicted are 1. Precision divides by the number of predicted positives. Recall divides by the number of actual positives. A model that flags everything has high recall and poor precision. A model that flags almost nothing does the opposite.

The positive class here is the number 1. Zeros are the negative class and do not count as true positives.`,
    example: {
      usage: `precision, recall = precision_recall([1, 0, 1, 1, 0], [1, 0, 0, 1, 1])
print(f"{precision:.3f} {recall:.3f}")`,
      output: `0.667 0.667`,
    },
    gotchas: [
      'If the model never predicts 1, precision is defined as 0 here. Some reports leave it blank instead. Say which choice you made.',
      'Accuracy can look excellent when positives are rare. Precision and recall describe the positive class, which is usually the class you care about.',
      'The two lists must stay in the same row order. Sorting one of them pairs the wrong guess with the wrong truth.',
    ],
    tags: ['precision', 'recall', 'evaluation'],
    createdAt: updatedAt,
    updatedAt,
  },

  {
    id: 'python-scale-numbers-to-unit-range',
    slug: 'scale-numbers-to-unit-range',
    title: 'Scale Numbers onto a 0 to 1 Range',
    language: 'python',
    code: `def scale_unit(values):
    """Map numbers onto 0 to 1 using the smallest and largest value.

    The smallest value becomes 0 and the largest becomes 1.
    """
    if not values:
        raise ValueError("values must not be empty")
    low = min(values)
    high = max(values)
    if low == high:
        return [0.0 for _ in values]
    span = high - low
    return [(value - low) / span for value in values]`,
    description: 'Stretch a list of numbers so the smallest is 0 and the largest is 1',
    explanation: `Min-max scaling subtracts the smallest value and divides by the distance to the largest. The smallest input becomes 0, the largest becomes 1, and everything else falls in between, keeping the original spacing.

Models that use distances treat a feature that runs from 0 to 1000 as more important than one that runs from 0 to 1, unless you put them on a shared scale first.

Fit the low and high on the training rows only, then apply those same two numbers to new rows. Refitting on each batch makes the same raw value mean something different every time.`,
    example: {
      usage: `for value in scale_unit([10, 20, 40]):
    print(f"{value:.2f}")`,
      output: `0.00
0.33
1.00`,
    },
    gotchas: [
      'If every value is the same, the span is 0 and division is undefined. The function returns 0 for each row instead of raising.',
      'A new value below the training minimum lands below 0, and one above the maximum lands above 1. That is a signal, not a bug to clip away without thinking.',
      'This uses the smallest and largest values, so one extreme row moves the whole scale. A median-and-spread scale is steadier when the column has outliers.',
    ],
    tags: ['scaling', 'normalization', 'preprocessing'],
    createdAt: updatedAt,
    updatedAt,
  },

  {
    id: 'python-fill-prompt-template',
    slug: 'fill-prompt-template',
    title: 'Fill a Prompt and List Missing Fields',
    language: 'python',
    code: `from string import Formatter


def fill_prompt(template, fields):
    """Fill {placeholders} from fields.

    Returns (text, missing). missing lists placeholder names that were not provided.
    Extra keys in fields are ignored.
    """
    names = [name for _, name, _, _ in Formatter().parse(template) if name]
    missing = [name for name in names if name not in fields]
    if missing:
        return None, missing
    return template.format(**fields), []`,
    description: 'Fill named placeholders in a prompt, and report any name that was left out',
    explanation: `A prompt template is a string with {name} placeholders. Filling it from a dict keeps the wording in one place and the values in another, which is what you want when the same instruction runs on many rows.

string.Formatter().parse walks the placeholders without filling them. The function collects every name, checks that fields has it, and only then calls format. If a name is missing, it returns that name instead of raising, so a batch can record the bad row and continue.

Extra keys in fields are ignored. A typo in a placeholder name still shows up as missing, which is the clue that the template and the dict disagree.`,
    example: {
      usage: `template = "You are a {role}. {task}"
text, missing = fill_prompt(template, {"role": "reviewer", "task": "Name one risk."})
print(text)
_, missing = fill_prompt(template, {"role": "reviewer"})
print("missing " + ",".join(missing))`,
      output: `You are a reviewer. Name one risk.
missing task`,
    },
    gotchas: [
      'A literal brace in the prompt must be written as {{ or }}. A single { starts a placeholder and will be reported missing or raise.',
      'format looks up every placeholder, including ones you did not mean to be fields. Check the missing list before you send the prompt.',
      'Values are inserted as text. A value that itself contains instructions is part of the prompt the model will read.',
    ],
    tags: ['prompt', 'template', 'placeholders'],
    createdAt: updatedAt,
    updatedAt,
  },

  {
    id: 'python-extract-structured-object',
    slug: 'extract-structured-object',
    title: 'Pull a Structured Object from a Model Reply',
    language: 'python',
    code: `import json


def extract_object(text):
    """Return the first JSON object in text, ignoring the words around it."""
    start = text.find("{")
    if start < 0:
        raise ValueError("no JSON object in text")
    depth = 0
    in_string = False
    escape = False
    for index in range(start, len(text)):
        char = text[index]
        if in_string:
            if escape:
                escape = False
            elif char == "\\\\":
                escape = True
            elif char == '"':
                in_string = False
            continue
        if char == '"':
            in_string = True
        elif char == "{":
            depth += 1
        elif char == "}":
            depth -= 1
            if depth == 0:
                return json.loads(text[start:index + 1])
    raise ValueError("JSON object never closed")`,
    description: 'Read the first JSON object out of a reply that also contains ordinary sentences',
    explanation: `Models often wrap a structured answer in a sentence. Finding the first { and the matching } recovers the object without trusting the model to return raw JSON only.

The scan tracks string quotes so a } inside a value does not end the object early, and it tracks backslashes so an escaped quote does not end the string early. The slice is then parsed with json.loads, which checks that the text is actually JSON.

This returns the first object only. If the reply has two objects, the second one is ignored. Ask for a single object when that matters.`,
    example: {
      usage: `row = extract_object('Note: {"id": "A", "score": 3} done')
print(row["id"], row["score"])
row = extract_object('Say {"name": "a\\\\"b"} please')
print(row["name"])`,
      output: `A 3
a"b`,
    },
    gotchas: [
      'The first { in the reply wins, even if it is an example in the sentence before the real answer. Put the object first, or strip a known prefix.',
      'json.loads rejects trailing commas and single quotes. A reply that looks like JSON can still fail here.',
      'A { that never closes raises. Do not treat that as an empty object.',
    ],
    tags: ['structured-output', 'parsing', 'model-reply'],
    createdAt: updatedAt,
    updatedAt,
  },

  {
    id: 'python-shared-word-score',
    slug: 'shared-word-score',
    title: 'Score Two Answers by Shared Words',
    language: 'python',
    code: `def shared_word_score(left, right):
    """Score from 0 to 1 by the share of words that appear in both texts.

    Word order does not matter. Repeated words count once.
    """
    left_words = set(left.lower().split())
    right_words = set(right.lower().split())
    if not left_words and not right_words:
        return 1.0
    union = left_words | right_words
    if not union:
        return 0.0
    return len(left_words & right_words) / len(union)`,
    description: 'Score how much two short answers overlap, ignoring order and repeated words',
    explanation: `This is a Jaccard score on the sets of words. The size of the overlap is divided by the size of the two sets combined, so the score is 1 when the answers use the same words and 0 when they share none.

It is a cheap check for generated answers against a reference when you do not have embeddings. "the cat sat" and "the cat ran" share two words out of four distinct words, so the score is 0.5.

Case is folded and repeats are ignored. "Cat cat" and "cat" score 1. Word order is ignored too, so this does not catch a reversed instruction.`,
    example: {
      usage: `print(f"{shared_word_score('the cat sat', 'the cat ran'):.2f}")`,
      output: `0.50`,
    },
    gotchas: [
      'Two empty strings score 1 because there is no word they disagree on. Decide separately whether an empty answer is a failure.',
      'Punctuation stays attached. "sat." and "sat" are different words, so a period lowers the score.',
      'Shared function words such as "the" raise the score even when the meaning differs. Drop a stop-word list if that matters.',
    ],
    tags: ['evaluation', 'overlap', 'answers'],
    createdAt: updatedAt,
    updatedAt,
  },

  {
    id: 'python-one-hot-encode-labels',
    slug: 'one-hot-encode-labels',
    title: 'One-Hot Encode Category Labels',
    language: 'python',
    code: `def one_hot(labels, categories):
    """Encode each label as 0/1 columns, in categories order.

    Unknown labels raise KeyError.
    """
    index = {name: position for position, name in enumerate(categories)}
    rows = []
    for label in labels:
        row = [0] * len(categories)
        row[index[label]] = 1
        rows.append(row)
    return rows`,
    description: 'Turn category names into 0/1 columns in a fixed order',
    explanation: `A one-hot row has a 1 in the column for the label and 0 everywhere else. The column order comes from the categories list you pass in, so "red" is always the first column when categories starts with "red".

Models and distance functions need numbers, and they need the same column to mean the same category on every row. Building the columns from a fixed list does that. Looking up an unknown label raises KeyError instead of silently adding a column.

Keep the categories list with the model. Encoding new data with a different order trains the model on one layout and scores it on another.`,
    example: {
      usage: `for row in one_hot(["blue", "red", "blue"], ["red", "blue"]):
    print(" ".join(str(bit) for bit in row))`,
      output: `0 1
1 0
0 1`,
    },
    gotchas: [
      'A label missing from categories raises KeyError. Add an explicit "other" category if new labels should be kept.',
      'Duplicate names in categories make two columns, and the lookup uses the last one. Pass each name once.',
      'One-hot widens the table by one column per category. A high-cardinality column may be better as a single numeric code plus a saved legend.',
    ],
    tags: ['one-hot', 'categories', 'encoding'],
    createdAt: updatedAt,
    updatedAt,
  },

  {
    id: 'python-cut-text-at-stop-marker',
    slug: 'cut-text-at-stop-marker',
    title: 'Cut Generated Text at a Stop Marker',
    language: 'python',
    code: `def cut_at_stop(text, stop):
    """Keep the text before the first stop marker.

    The marker itself is dropped. If it never appears, the text is unchanged.
    """
    if not stop:
        raise ValueError("stop must not be empty")
    at = text.find(stop)
    if at < 0:
        return text
    return text[:at].rstrip()`,
    description: 'Drop everything a model wrote after a marker you told it to stop at',
    explanation: `A stop marker is a short string you ask the model not to continue past, such as ### or a blank line before a second answer. If the marker still comes back in the text, cut there and keep what came before.

find returns the first match. The marker itself is not part of the answer, and rstrip removes the whitespace that was sitting in front of it. If the marker is absent, the whole reply is returned unchanged so a short answer is not discarded.

An empty marker would match at position 0 and delete the whole reply. The function rejects that.`,
    example: {
      usage: `print(cut_at_stop("Answer: 4\\n###\\nignore this", "###"))
print(cut_at_stop("no marker here", "###"))`,
      output: `Answer: 4
no marker here`,
    },
    gotchas: [
      'The first match wins. If the answer itself contains the marker, it will be cut short. Pick a marker that cannot appear in a real answer.',
      'rstrip removes trailing spaces and newlines from the kept text. It does not remove spaces in the middle.',
      'This is an exact string match. "###" does not match "# # #" or a marker with a different number of hashes.',
    ],
    tags: ['stop-marker', 'generation', 'postprocess'],
    createdAt: updatedAt,
    updatedAt,
  },

  {
    id: 'python-hold-out-rows-with-seed',
    slug: 'hold-out-rows-with-seed',
    title: 'Hold Out Rows with a Fixed Seed',
    language: 'python',
    code: `import random


def holdout_ids(ids, test_size, seed):
    """Return (train_ids, test_ids) with a fixed shuffle.

    test_size is a count of rows, not a fraction.
    The same seed returns the same split.
    """
    if test_size <= 0 or test_size >= len(ids):
        raise ValueError("test_size must leave at least one training row")
    order = list(ids)
    random.Random(seed).shuffle(order)
    test_ids = order[:test_size]
    train_ids = order[test_size:]
    return train_ids, test_ids`,
    description: 'Set aside a fixed set of rows for evaluation so a later run uses the same split',
    explanation: `A held-out set is the rows you do not train on, so the score says something about new rows. Shuffling with random.Random(seed) makes that choice repeatable: the same ids and the same seed produce the same test rows.

test_size is a count. The first test_size items of the shuffled list are the test ids, and the rest are the training ids. The original list is copied before the shuffle, so the caller's list stays in its old order.

This split is random, not stratified. If one class is rare, check that the test set still contains it, or stratify on purpose.`,
    example: {
      usage: `train, test = holdout_ids(["a", "b", "c", "d", "e", "f"], test_size=2, seed=7)
print("test " + " ".join(test))
print("train " + " ".join(train))`,
      output: `test e a
train f d b c`,
    },
    gotchas: [
      'A different Python build can shuffle differently. Pin the Python version when a saved split has to match bit for bit across machines.',
      'Shuffling ids and then joining back is safe. Shuffling one column of a table and not the others pairs the wrong label with the wrong row.',
      'test_size must be at least 1 and must leave at least one training row. A fraction such as 0.2 is not what this argument means.',
    ],
    tags: ['holdout', 'seed', 'evaluation'],
    createdAt: updatedAt,
    updatedAt,
  },
];
