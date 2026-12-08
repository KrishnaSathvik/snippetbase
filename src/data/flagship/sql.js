// Flagship SQL snippets: runnable, with example data and the output it
// produces. scripts/verify.py executes each one on SQLite and DuckDB.
const updatedAt = '2026-12-08T00:00:00.000Z';

export const flagshipSql = {
  'sql-running-total-with-window-function': {
    title: 'SQL Running Total with Window Function',
    description: 'Calculate a cumulative sum per customer, ordered by date',
    code: `SELECT
  customer_id,
  order_date,
  amount,
  SUM(amount) OVER (
    PARTITION BY customer_id
    ORDER BY order_date, order_id
    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
  ) AS running_total
FROM orders
ORDER BY customer_id, order_date, order_id;`,
    explanation: `SUM() used with OVER (...) is a window function: it adds up values without collapsing rows the way GROUP BY does.

PARTITION BY customer_id restarts the total for each customer. ORDER BY decides which rows count as "before" the current one, and ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW says "from the first row of the partition up to this one".

Drop the PARTITION BY clause for a single running total across the whole table.`,
    prerequisites: ['Window function support: SQLite 3.25+ or MySQL 8+ (current PostgreSQL, SQL Server, Snowflake, BigQuery and DuckDB all have it)'],
    example: {
      setup: `CREATE TABLE orders (order_id INTEGER, customer_id INTEGER, order_date TEXT, amount INTEGER);
INSERT INTO orders VALUES
  (1, 101, '2025-01-01', 50),
  (2, 102, '2025-01-01', 20),
  (3, 101, '2025-01-03', 30),
  (4, 101, '2025-01-03', 10),
  (5, 102, '2025-01-04', 70);`,
      output: {
        columns: ["customer_id", "order_date", "amount", "running_total"],
        rows: [
          [101, "2025-01-01", 50, 50],
          [101, "2025-01-03", 30, 80],
          [101, "2025-01-03", 10, 90],
          [102, "2025-01-01", 20, 20],
          [102, "2025-01-04", 70, 90],
        ],
      },
    },
    gotchas: [
      'Always give ORDER BY a unique tie-breaker (order_id here). Orders 3 and 4 share a date; without the tie-breaker their order, and so the running total, is not guaranteed.',
      'If you leave out the ROWS clause, most engines default to RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW, which treats rows with the same ORDER BY value as peers and gives them all the same total.',
      'The outer ORDER BY controls how results are displayed; the window ORDER BY only controls how the total accumulates.',
    ],
    expectedCompatibility: ['PostgreSQL', 'MySQL 8+', 'SQL Server', 'Snowflake', 'BigQuery', 'Spark SQL'],
    tags: ['window', 'running-total', 'cumulative-sum', 'aggregation', 'analytics'],
    updatedAt,
  },

  'sql-pivot-table': {
    title: 'SQL Pivot Table (Rows to Columns)',
    description: 'Turn one row per month into one column per month with conditional aggregation',
    code: `SELECT
  product,
  SUM(CASE WHEN month = 'Jan' THEN revenue ELSE 0 END) AS jan,
  SUM(CASE WHEN month = 'Feb' THEN revenue ELSE 0 END) AS feb,
  SUM(CASE WHEN month = 'Mar' THEN revenue ELSE 0 END) AS mar,
  SUM(revenue) AS total
FROM sales
GROUP BY product
ORDER BY product;`,
    explanation: `Each CASE expression keeps the revenue for one month and turns everything else into 0. Summing it per product gives one column per month.

This pattern is called conditional aggregation. It works in most major SQL databases, although syntax details such as boolean handling can vary, and it is the easiest pivot to extend with extra columns such as a total or an average.`,
    example: {
      setup: `CREATE TABLE sales (product TEXT, month TEXT, revenue INTEGER);
INSERT INTO sales VALUES
  ('Keyboard', 'Jan', 120), ('Keyboard', 'Feb', 90), ('Keyboard', 'Mar', 150),
  ('Mouse', 'Jan', 40), ('Mouse', 'Mar', 55),
  ('Monitor', 'Feb', 300), ('Monitor', 'Feb', 280);`,
      output: {
        columns: ["product", "jan", "feb", "mar", "total"],
        rows: [
          ["Keyboard", 120, 90, 150, 360],
          ["Monitor", 0, 580, 0, 580],
          ["Mouse", 40, 0, 55, 95],
        ],
      },
    },
    gotchas: [
      'Use ELSE 0 to show missing months as 0, or leave ELSE out to get NULL, which tells "no sales" apart from "sales of zero".',
      'The month columns are fixed in the query. For a dynamic set of columns you need to generate the SQL (or pivot in your application or BI tool).',
      'SQL Server, Oracle, Snowflake, DuckDB and Spark SQL also have a PIVOT keyword, but its syntax differs between them; the CASE form above is portable.',
    ],
    expectedCompatibility: ['PostgreSQL', 'MySQL', 'SQL Server', 'Oracle', 'Snowflake', 'BigQuery', 'Spark SQL'],
    tags: ['pivot', 'case-when', 'conditional-aggregation', 'reshape', 'reporting'],
    updatedAt,
  },

  'sql-recursive-cte-for-hierarchies': {
    title: 'SQL Recursive CTE for Hierarchies',
    description: 'Walk an org chart or category tree to get each row’s level and full path',
    code: `WITH RECURSIVE org AS (
  -- Anchor: people with no manager
  SELECT employee_id, name, manager_id, 1 AS level,
         CAST(name AS TEXT) AS path
  FROM employees
  WHERE manager_id IS NULL

  UNION ALL

  -- Recursive step: everyone who reports to a row already found
  SELECT e.employee_id, e.name, e.manager_id, org.level + 1,
         org.path || ' > ' || e.name
  FROM employees e
  JOIN org ON e.manager_id = org.employee_id
)
SELECT employee_id, name, level, path
FROM org
ORDER BY path;`,
    explanation: `A recursive CTE has two parts joined by UNION ALL. The anchor query finds the starting rows (here, the people at the top). The recursive query joins the table back to the rows found so far, one level at a time, until no new rows appear.

Carrying a path column along the way gives you each person's chain of managers, and sorting by it prints the tree in a readable order.`,
    prerequisites: ['PostgreSQL, SQLite 3.8.3+, MySQL 8+, DuckDB, Snowflake or BigQuery (SQL Server and Oracle omit the RECURSIVE keyword)'],
    example: {
      setup: `CREATE TABLE employees (employee_id INTEGER, name TEXT, manager_id INTEGER);
INSERT INTO employees VALUES
  (1, 'Ana', NULL),
  (2, 'Ben', 1),
  (3, 'Cleo', 1),
  (4, 'Dev', 2),
  (5, 'Eli', 2),
  (6, 'Fay', 3);`,
      output: {
        columns: ["employee_id", "name", "level", "path"],
        rows: [
          [1, "Ana", 1, "Ana"],
          [2, "Ben", 2, "Ana > Ben"],
          [4, "Dev", 3, "Ana > Ben > Dev"],
          [5, "Eli", 3, "Ana > Ben > Eli"],
          [3, "Cleo", 2, "Ana > Cleo"],
          [6, "Fay", 3, "Ana > Cleo > Fay"],
        ],
      },
    },
    gotchas: [
      'If the data contains a cycle (A manages B, B manages A), the query never ends. Stop it with a depth limit such as WHERE org.level < 20, or keep a list of visited ids.',
      'Use UNION ALL, not UNION: UNION removes duplicates on every step, which is slower and can hide data problems.',
      'SQL Server and Oracle write WITH instead of WITH RECURSIVE, and use + or CONCAT instead of || to join strings.',
    ],
    expectedCompatibility: ['PostgreSQL', 'MySQL 8+', 'Snowflake', 'BigQuery'],
    tags: ['cte', 'recursive', 'hierarchy', 'tree', 'org-chart'],
    updatedAt,
  },

  'sql-window-functions-lag-and-lead': {
    title: 'SQL LAG and LEAD: Compare with Previous and Next Rows',
    description: 'Get the previous and next value in a sequence and the change between them',
    code: `SELECT
  day,
  revenue,
  LAG(revenue) OVER (ORDER BY day) AS prev_revenue,
  LEAD(revenue) OVER (ORDER BY day) AS next_revenue,
  revenue - LAG(revenue) OVER (ORDER BY day) AS change,
  ROUND(
    100.0 * (revenue - LAG(revenue) OVER (ORDER BY day))
      / LAG(revenue) OVER (ORDER BY day),
    1
  ) AS pct_change
FROM daily_revenue
ORDER BY day;`,
    explanation: `LAG(col) returns the value of col from the previous row and LEAD(col) from the next row, in the order given by OVER (ORDER BY ...).

The first row has no previous row, so LAG returns NULL there, and so does any arithmetic that uses it. The same happens with LEAD on the last row.`,
    prerequisites: ['Window function support: SQLite 3.25+ or MySQL 8+ (current PostgreSQL, SQL Server, Snowflake, BigQuery and DuckDB all have it)'],
    example: {
      setup: `CREATE TABLE daily_revenue (day TEXT, revenue INTEGER);
INSERT INTO daily_revenue VALUES
  ('2025-03-01', 200),
  ('2025-03-02', 250),
  ('2025-03-03', 225),
  ('2025-03-04', 300);`,
      output: {
        columns: ["day", "revenue", "prev_revenue", "next_revenue", "change", "pct_change"],
        rows: [
          ["2025-03-01", 200, null, 250, null, null],
          ["2025-03-02", 250, 200, 225, 50, 25],
          ["2025-03-03", 225, 250, 300, -25, -10],
          ["2025-03-04", 300, 225, null, 75, 33.3],
        ],
      },
    },
    gotchas: [
      'Multiply by 100.0, not 100. With two integers, many databases (SQLite, SQL Server, PostgreSQL) do integer division and the percentage is truncated.',
      'Pass a default as the third argument, for example LAG(revenue, 1, 0), to get 0 instead of NULL on the first row. Only do this when 0 is really the right value.',
      'Add PARTITION BY to compare rows within each group, for example per store: LAG(revenue) OVER (PARTITION BY store_id ORDER BY day).',
      'LAG compares with the previous row, not the previous date. If days are missing, join to a calendar first.',
    ],
    expectedCompatibility: ['PostgreSQL', 'MySQL 8+', 'SQL Server', 'Snowflake', 'BigQuery', 'Spark SQL'],
    tags: ['window', 'lag', 'lead', 'previous-row', 'period-over-period', 'analytics'],
    updatedAt,
  },

  'sql-upsert-patterns-merge-on-conflict': {
    title: 'SQL Upsert with INSERT … ON CONFLICT',
    description: 'Insert new rows and update existing ones in a single statement',
    code: `INSERT INTO products (id, name, price, stock)
SELECT id, name, price, stock FROM staging_products
WHERE true
ON CONFLICT (id) DO UPDATE SET
  name  = excluded.name,
  price = excluded.price,
  stock = products.stock + excluded.stock;`,
    explanation: `ON CONFLICT (id) catches rows whose id already exists. Instead of failing, the database runs the DO UPDATE SET part for them, and inserts the rest as usual.

excluded refers to the row that was about to be inserted; the table name refers to the row already stored. Here the name and price are replaced, while stock is added to what is already there.`,
    prerequisites: [
      'PostgreSQL 9.5+, SQLite 3.24+ or DuckDB 0.8+',
      'A primary key or unique constraint on the conflict column (id here)',
    ],
    example: {
      setup: `CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, price REAL, stock INTEGER);
INSERT INTO products VALUES (1, 'Widget', 9.99, 10), (2, 'Gadget', 24.50, 3);
CREATE TABLE staging_products (id INTEGER, name TEXT, price REAL, stock INTEGER);
INSERT INTO staging_products VALUES (2, 'Gadget', 22.00, 5), (3, 'Doohickey', 4.75, 40);`,
      query: 'SELECT id, name, price, stock FROM products ORDER BY id;',
      output: {
        columns: ["id", "name", "price", "stock"],
        rows: [
          [1, "Widget", 9.99, 10],
          [2, "Gadget", 22, 8],
          [3, "Doohickey", 4.75, 40],
        ],
      },
    },
    gotchas: [
      'The WHERE true is only needed in SQLite, where INSERT … SELECT … ON CONFLICT is otherwise ambiguous to the parser. It is harmless elsewhere.',
      'If the staging data contains the same id twice, PostgreSQL raises an error ("cannot affect row a second time"). Deduplicate the source first.',
      'MySQL uses INSERT … ON DUPLICATE KEY UPDATE. SQL Server, Oracle, Snowflake, BigQuery and Databricks use MERGE INTO … WHEN MATCHED … WHEN NOT MATCHED.',
      'Add a WHERE clause to DO UPDATE to skip updates you do not want, for example WHERE excluded.price <> products.price.',
    ],
    expectedCompatibility: ['PostgreSQL 9.5+'],
    tags: ['upsert', 'merge', 'insert', 'on-conflict', 'incremental-load'],
    updatedAt,
  },

  'sql-cumulative-distribution-and-percentiles': {
    title: 'SQL Percentile Rank, Cumulative Distribution and Quartiles',
    description: 'Rank each row as a percentile and split rows into equal buckets',
    code: `SELECT
  customer_id,
  revenue,
  ROUND(PERCENT_RANK() OVER (ORDER BY revenue), 2) AS pct_rank,
  ROUND(CUME_DIST() OVER (ORDER BY revenue), 2) AS cume_dist,
  NTILE(4) OVER (ORDER BY revenue) AS quartile
FROM customer_revenue
ORDER BY revenue, customer_id;`,
    explanation: `PERCENT_RANK() is (rank − 1) / (rows − 1): 0 for the lowest value and 1 for the highest.

CUME_DIST() is the share of rows with a value less than or equal to the current one, so the highest value always gets 1.

NTILE(4) deals the rows, in order, into 4 buckets of as equal a size as possible. Bucket 1 holds the lowest values.`,
    prerequisites: ['Window function support: SQLite 3.25+ or MySQL 8+ (current PostgreSQL, SQL Server, Snowflake, BigQuery and DuckDB all have it)'],
    example: {
      setup: `CREATE TABLE customer_revenue (customer_id INTEGER, revenue INTEGER);
INSERT INTO customer_revenue VALUES
  (1, 100), (2, 250), (3, 250), (4, 400), (5, 900);`,
      output: {
        columns: ["customer_id", "revenue", "pct_rank", "cume_dist", "quartile"],
        rows: [
          [1, 100, 0, 0.2, 1],
          [2, 250, 0.25, 0.6, 1],
          [3, 250, 0.25, 0.6, 2],
          [4, 400, 0.75, 0.8, 3],
          [5, 900, 1, 1, 4],
        ],
      },
    },
    gotchas: [
      'Ties share the same PERCENT_RANK and CUME_DIST (customers 2 and 3), but NTILE may put tied rows in different buckets.',
      'When rows don’t divide evenly, NTILE makes the first buckets one row larger.',
      'To get the value at a given percentile (for example the median) use PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY revenue) in PostgreSQL, Snowflake, SQL Server and Oracle, or QUANTILE_CONT in DuckDB. SQLite has no built-in percentile function.',
    ],
    expectedCompatibility: ['PostgreSQL', 'MySQL 8+', 'SQL Server', 'Snowflake', 'BigQuery', 'Spark SQL'],
    tags: ['window', 'percentile', 'quartile', 'ntile', 'distribution', 'analytics'],
    updatedAt,
  },

  'sql-find-gaps-in-sequences': {
    title: 'SQL Find Gaps in a Sequence',
    description: 'List the missing ranges in a sequence of ids or invoice numbers',
    code: `WITH ordered AS (
  SELECT id, LEAD(id) OVER (ORDER BY id) AS next_id
  FROM invoices
)
SELECT
  id + 1 AS gap_start,
  next_id - 1 AS gap_end,
  next_id - id - 1 AS missing_count
FROM ordered
WHERE next_id - id > 1
ORDER BY gap_start;`,
    explanation: `LEAD(id) puts the next id next to each id. Wherever the next id is more than one higher, the numbers in between are missing.

The window function has to be computed in a CTE first: window functions are evaluated after WHERE, so they can't be used in the WHERE clause of the same query.`,
    prerequisites: ['Window function support: SQLite 3.25+ or MySQL 8+ (current PostgreSQL, SQL Server, Snowflake, BigQuery and DuckDB all have it)'],
    example: {
      setup: `CREATE TABLE invoices (id INTEGER);
INSERT INTO invoices VALUES (1), (2), (3), (6), (7), (11), (12);`,
      output: {
        columns: ["gap_start", "gap_end", "missing_count"],
        rows: [
          [4, 5, 2],
          [8, 10, 3],
        ],
      },
    },
    gotchas: [
      'This finds gaps between the smallest and largest id only. Gaps before the first id (for example if numbering should start at 1) need a separate check.',
      'Duplicate ids give a difference of 0 and are ignored. Use SELECT DISTINCT in the CTE if the column can repeat.',
      'For dates, compare with the next date instead: julianday(next_day) - julianday(day) > 1 in SQLite, next_day - day > 1 in PostgreSQL and DuckDB, DATEDIFF in SQL Server and MySQL.',
    ],
    expectedCompatibility: ['PostgreSQL', 'MySQL 8+', 'SQL Server', 'Snowflake', 'BigQuery', 'Spark SQL'],
    tags: ['gaps', 'missing-values', 'sequence', 'lead', 'data-quality'],
    updatedAt,
  },

  'sql-unpivot-melt-data': {
    title: 'SQL Unpivot (Columns to Rows)',
    description: 'Turn one column per month into one row per month with UNION ALL',
    code: `SELECT product_id, month, sales
FROM (
  SELECT product_id, 1 AS month_num, 'Jan' AS month, jan_sales AS sales FROM sales
  UNION ALL
  SELECT product_id, 2, 'Feb', feb_sales FROM sales
  UNION ALL
  SELECT product_id, 3, 'Mar', mar_sales FROM sales
) AS long_format
WHERE sales IS NOT NULL
ORDER BY product_id, month_num;`,
    explanation: `Each SELECT in the UNION ALL picks one of the month columns and labels it, so every product produces one row per month. This is often called "melting" a wide table into a long one.

month_num exists only to sort months in calendar order; sorting by the name would put Feb before Jan.`,
    example: {
      setup: `CREATE TABLE sales (product_id INTEGER, jan_sales INTEGER, feb_sales INTEGER, mar_sales INTEGER);
INSERT INTO sales VALUES (1, 10, 12, 9), (2, 5, NULL, 8);`,
      output: {
        columns: ["product_id", "month", "sales"],
        rows: [
          [1, "Jan", 10],
          [1, "Feb", 12],
          [1, "Mar", 9],
          [2, "Jan", 5],
          [2, "Mar", 8],
        ],
      },
    },
    gotchas: [
      'The query reads the table once per column. For very wide tables, a native UNPIVOT (SQL Server, Oracle, Snowflake, DuckDB, Spark SQL, BigQuery) or a lateral VALUES join in PostgreSQL is faster.',
      'All unioned columns must have compatible types. Cast them to a common type if, for example, one month is stored as text.',
      'Remove the WHERE sales IS NOT NULL line if empty months should still appear as rows.',
    ],
    expectedCompatibility: ['PostgreSQL', 'MySQL', 'SQL Server', 'Oracle', 'Snowflake', 'BigQuery', 'Spark SQL'],
    tags: ['unpivot', 'melt', 'union-all', 'reshape', 'wide-to-long'],
    updatedAt,
  },

  'sql-efficient-pagination-keyset-method': {
    title: 'SQL Keyset Pagination (Seek Method)',
    description: 'Page through large tables quickly by filtering on the last row seen instead of OFFSET',
    code: `-- Next page after the last row the client saw:
-- created_at = '2025-05-02 09:00', id = 4
SELECT id, title, created_at
FROM posts
WHERE created_at < '2025-05-02 09:00'
   OR (created_at = '2025-05-02 09:00' AND id < 4)
ORDER BY created_at DESC, id DESC
LIMIT 3;`,
    explanation: `OFFSET 100000 makes the database read and discard 100,000 rows before returning anything, so pages get slower the deeper you go.

Keyset pagination remembers where the previous page ended (the sort values of its last row) and asks only for rows after it. With an index on (created_at, id), every page costs about the same, however deep.

The id is part of the sort to make the order unique, so rows with the same timestamp are never skipped or shown twice.`,
    prerequisites: [
      'An index matching the sort order, e.g. CREATE INDEX ON posts (created_at DESC, id DESC)',
    ],
    example: {
      setup: `CREATE TABLE posts (id INTEGER, title TEXT, created_at TEXT);
INSERT INTO posts VALUES
  (1, 'Hello', '2025-05-01 08:00'),
  (2, 'Indexes', '2025-05-01 12:00'),
  (3, 'Joins', '2025-05-02 09:00'),
  (4, 'CTEs', '2025-05-02 09:00'),
  (5, 'Windows', '2025-05-03 10:00'),
  (6, 'Explain', '2025-05-04 16:30');`,
      output: {
        columns: ["id", "title", "created_at"],
        rows: [
          [3, "Joins", "2025-05-02 09:00"],
          [2, "Indexes", "2025-05-01 12:00"],
          [1, "Hello", "2025-05-01 08:00"],
        ],
      },
    },
    gotchas: [
      'You can only go to the next or previous page, not jump straight to page 500. That is usually fine for feeds and APIs.',
      'PostgreSQL, MySQL, SQLite and DuckDB can write the filter as a row comparison: WHERE (created_at, id) < (?, ?). It is shorter and PostgreSQL uses the index well with it.',
      'Use bound parameters for the cursor values, never string concatenation.',
      'Fetch LIMIT + 1 rows to know whether there is a next page without running a COUNT.',
    ],
    expectedCompatibility: ['PostgreSQL', 'MySQL', 'SQL Server (TOP or OFFSET … FETCH instead of LIMIT)', 'Snowflake', 'BigQuery'],
    tags: ['pagination', 'keyset', 'seek', 'performance', 'limit', 'offset'],
    updatedAt,
  },
};
