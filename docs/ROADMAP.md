# Roadmap

Sections that are planned but not built yet. They are kept out of the
navigation and search until they have real content.

| Section | Idea | Needs before launch |
| --- | --- | --- |
| Fixes | Error message → cause → fix, for common SQL, Spark, Python and Airflow errors | ~20 entries written from real error output, each with a reproduction |
| Comparisons | Side-by-side "same task in SQL / pandas / PySpark" pages | A page template and ~10 comparisons built from tested snippets |
| Playground | Run SQL snippets in the browser (DuckDB-Wasm or sql.js) | A size budget (Wasm is several MB), loaded only on demand |

Content work that comes first:

- Bring more snippets up to the tested standard (example + verification),
  starting with dbt models that can run on DuckDB.
- Fix or retire unverified snippets that rely on services the verifier can't
  run (OpenAI, Pinecone, Kafka); mark their requirements clearly.
