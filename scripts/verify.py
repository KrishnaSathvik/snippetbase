#!/usr/bin/env python3
"""Run every snippet example and record which ones produce their documented output.

Usage (from the repository root; `npm run verify` does both steps):

    node scripts/export-examples.mjs build/examples.json
    python3 scripts/verify.py build/examples.json            # check and write src/data/verification.json
    python3 scripts/verify.py build/examples.json --show ID  # print what an example actually outputs

Requirements: Python 3.10+, duckdb, pandas, and pyspark with a Java runtime for
the PySpark examples. Engines that are not installed are skipped (and their
snippets are reported as not verified), never silently passed.

A result is stored with the snippet's fingerprint (code + example). When either
changes, the site stops showing the snippet as verified until this is re-run.
"""
from __future__ import annotations

import contextlib
import datetime as dt
import io
import json
import math
import os
import platform
import sqlite3
import subprocess
import sys
import tempfile
import textwrap

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "src", "data", "verification.json")


# ---------------------------------------------------------------- SQL
def norm_value(v):
    if isinstance(v, bool):
        return int(v)
    if isinstance(v, float):
        if math.isnan(v):
            return "NaN"
        r = round(v, 4)
        return int(r) if r == int(r) else r
    if hasattr(v, "isoformat"):
        return v.isoformat()
    if hasattr(v, "__int__") and not isinstance(v, (str, bytes)):
        try:
            f = float(v)
            return int(f) if f == int(f) else round(f, 4)
        except (TypeError, ValueError):
            pass
    return v


def norm_rows(rows):
    return [[norm_value(v) for v in row] for row in rows]


def sql_sqlite(item):
    ex = item["example"]
    con = sqlite3.connect(":memory:")
    con.executescript(ex["setup"])
    if ex.get("query"):
        con.executescript(item["code"])
        cur = con.execute(ex["query"])
    else:
        cur = con.execute(item["code"])
    cols = [d[0] for d in cur.description]
    return cols, norm_rows(cur.fetchall())


def sql_duckdb(item):
    import duckdb

    ex = item["example"]
    con = duckdb.connect(":memory:")
    con.execute(ex["setup"])
    if ex.get("query"):
        con.execute(item["code"])
        cur = con.execute(ex["query"])
    else:
        cur = con.execute(item["code"])
    cols = [d[0] for d in cur.description]
    return cols, norm_rows(cur.fetchall())


def sql_engines():
    engines = {"sqlite": (f"SQLite {sqlite3.sqlite_version}", sql_sqlite)}
    try:
        import duckdb

        engines["duckdb"] = (f"DuckDB {duckdb.__version__}", sql_duckdb)
    except ImportError:
        pass
    return engines


def run_sql(item):
    ex = item["example"]
    wanted = ex.get("engines", ["sqlite", "duckdb"])
    available = sql_engines()
    passed, problems = [], []
    expected = (ex["output"]["columns"], norm_rows(ex["output"]["rows"]))
    for key in wanted:
        if key not in available:
            problems.append(f"{key}: not installed")
            continue
        label, fn = available[key]
        try:
            actual = fn(item)
        except Exception as e:  # noqa: BLE001 - report every engine error
            problems.append(f"{label}: {e}")
            continue
        if list(actual[0]) == list(expected[0]) and actual[1] == expected[1]:
            passed.append(label)
        else:
            problems.append(f"{label}: output differs\n  expected {expected}\n  actual   {actual}")
    return passed, problems


def show_sql(item):
    for key, (label, fn) in sql_engines().items():
        try:
            cols, rows = fn(item)
            print(f"-- {label}\ncolumns: {json.dumps(cols)}\nrows: {json.dumps(rows)}")
        except Exception as e:  # noqa: BLE001
            print(f"-- {label}: ERROR {e}")


# ---------------------------------------------------------------- Python
def python_label(code):
    label = f"Python {platform.python_version()}"
    if "pandas" in code:
        import pandas

        label += f", pandas {pandas.__version__}"
    return label


def python_output(item):
    ex = item["example"]
    program = item["code"].rstrip() + "\n\n" + ex["usage"].rstrip() + "\n"
    with tempfile.TemporaryDirectory() as tmp:
        path = os.path.join(tmp, "snippet.py")
        with open(path, "w") as f:
            f.write(program)
        proc = subprocess.run(
            [sys.executable, "-I", path], cwd=tmp, capture_output=True, text=True, timeout=120,
            env={**os.environ, "PYTHONHASHSEED": "0", "TZ": "UTC"},
        )
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr.strip().splitlines()[-1] if proc.stderr.strip() else "exit status " + str(proc.returncode))
    return proc.stdout


def clean(text):
    return "\n".join(line.rstrip() for line in text.strip("\n").splitlines())


def run_python(item):
    try:
        out = python_output(item)
    except Exception as e:  # noqa: BLE001
        return [], [f"python: {e}"]
    if clean(out) == clean(item["example"]["output"]):
        return [python_label(item["code"] + item["example"]["usage"])], []
    return [], [f"python: output differs\n--- expected\n{item['example']['output']}\n--- actual\n{out}"]


# ---------------------------------------------------------------- PySpark
_spark = None


def spark_session():
    global _spark
    if _spark is None:
        from pyspark.sql import SparkSession

        _spark = (
            SparkSession.builder.master("local[2]")
            .appName("snippetbase-verify")
            .config("spark.sql.shuffle.partitions", "2")
            .config("spark.ui.enabled", "false")
            .config("spark.sql.session.timeZone", "UTC")
            # Arrow (pandas UDFs) on Java 17+ needs these JVM flags
            .config("spark.driver.extraJavaOptions",
                    "--add-opens=java.base/java.nio=ALL-UNNAMED "
                    "--add-opens=java.base/sun.nio.ch=ALL-UNNAMED "
                    "-Dio.netty.tryReflectionSetAccessible=true")
            .getOrCreate()
        )
        _spark.sparkContext.setLogLevel("ERROR")
    return _spark


def pyspark_output(item):
    ex = item["example"]
    program = "\n\n".join(p for p in (ex.get("setup", ""), item["code"], ex.get("usage", "")) if p)
    buf = io.StringIO()
    scope = {"spark": spark_session(), "__name__": "__snippet__"}
    with contextlib.redirect_stdout(buf):
        exec(compile(program, item["id"], "exec"), scope)  # noqa: S102 - our own reviewed content
    return buf.getvalue()


def run_pyspark(item):
    try:
        import pyspark

        out = pyspark_output(item)
    except Exception as e:  # noqa: BLE001
        return [], [f"pyspark: {type(e).__name__}: {str(e).splitlines()[0] if str(e) else ''}"]
    if clean(out) == clean(item["example"]["output"]):
        return [f"PySpark {pyspark.__version__} (local)"], []
    return [], [f"pyspark: output differs\n--- expected\n{item['example']['output']}\n--- actual\n{out}"]


RUNNERS = {"sql": run_sql, "python": run_python, "pyspark": run_pyspark}


def main(argv):
    if len(argv) < 2:
        print(__doc__)
        return 2
    with open(argv[1]) as f:
        items = json.load(f)

    if "--show" in argv:
        wanted = argv[argv.index("--show") + 1 :]
        for item in items:
            if item["id"] not in wanted and wanted != ["all"]:
                continue
            print(f"===== {item['id']}")
            if item["language"] == "sql":
                show_sql(item)
            elif item["language"] == "python":
                print(python_output(item))
            else:
                try:
                    print(pyspark_output(item))
                except Exception as e:  # noqa: BLE001
                    print("ERROR", type(e).__name__, str(e).splitlines()[0][:300])
        return 0

    previous = {}
    if os.path.exists(OUT):
        with open(OUT) as f:
            previous = json.load(f).get("results", {})

    today = dt.datetime.now(dt.timezone.utc).date().isoformat()
    results, failures = {}, 0
    for item in items:
        runner = RUNNERS.get(item["language"])
        if not runner:
            print(f"SKIP {item['id']}: no runner for {item['language']}")
            continue
        passed, problems = runner(item)
        if problems or not passed:
            failures += 1
            print(f"FAIL {item['id']}")
            for p in problems:
                print(textwrap.indent(p, "    "))
            continue
        old = previous.get(item["id"])
        same = old and old.get("key") == item["key"] and old.get("engines") == passed
        results[item["id"]] = {"key": item["key"], "engines": passed, "date": old["date"] if same else today}
        print(f"ok   {item['id']}  ({', '.join(passed)})")

    with open(OUT, "w") as f:
        json.dump({"results": dict(sorted(results.items()))}, f, indent=2)
        f.write("\n")
    print(f"\n{len(results)} verified, {failures} failed. Wrote {os.path.relpath(OUT, ROOT)}")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
