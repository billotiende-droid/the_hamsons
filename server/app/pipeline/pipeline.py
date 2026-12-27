"""One transaction: load, clean, check, publish. Any failure rolls everything back."""
import time
from datetime import date
from pathlib import Path

import psycopg
from psycopg.types.json import Jsonb

from . import load, privacy, rules

SQL = Path(__file__).parents[2] / "sql"
FILES = ["patients", "conditions", "medications", "observations"]


def run(database_url: str, data: Path, as_of: date | None = None, sample: bool = False) -> dict:
    started, key = time.perf_counter(), privacy.load_key()
    with psycopg.connect(database_url) as con, con.cursor() as cur:  # commits only if nothing fails
        def script(name: str) -> None:
            cur.execute((SQL / name).read_text())

        cur.execute("SET LOCAL work_mem = '256MB'")
        cur.execute("SELECT pg_try_advisory_xact_lock(4548)")
        if not cur.fetchone()[0]:
            raise RuntimeError("Another pipeline run is in progress")
        script("00_schema.sql")
        script("01_staging.sql")
        cur.execute("INSERT INTO run_settings VALUES (%s)", [as_of or date.today()])
        cur.executemany("INSERT INTO unit_rules VALUES (%s, %s, %s, %s, %s)", rules.UNIT_RULES)
        cur.executemany("INSERT INTO unit_mismatches VALUES (%s, %s, %s)", rules.UNIT_MISMATCHES)
        cur.executemany("INSERT INTO plausible VALUES (%s, %s, %s)", rules.PLAUSIBLE)

        read, identifiers = {}, set()
        for name in FILES:
            read[name], found = load.load(cur, data / f"{name}.csv", name, key)
            identifiers |= found
        cur.execute("ANALYZE patients_in, conditions_in, medications_in, observations_in")

        # Each distinct drug text is translated once, then joined.
        cur.execute("SELECT DISTINCT description FROM medications_in WHERE description IS NOT NULL")
        cur.executemany("INSERT INTO drug_map VALUES (%s, %s, %s)",
                        [(d, rules.generic_name(d).split(" / "), rules.uncorrected_name(d).split(" / "))
                         for (d,) in cur.fetchall()])
        script("02_clean.sql")
        report = _report(cur, read)
        report["text_columns_checked_for_leaks"] = privacy.check_no_leaks(cur, identifiers)
        script("03_fast_lookups.sql")
        report["run_seconds"] = round(time.perf_counter() - started, 1)
        cur.execute("INSERT INTO clinical_next.dataset_info (is_sample, report) VALUES (%s, %s)",
                    [sample, Jsonb(report)])
        script("04_publish.sql")
    return report


def _report(cur, read: dict[str, int]) -> dict:
    files = {}
    for name in FILES:
        cur.execute(f"SELECT count(*) FROM clinical_next.{name}")
        kept = cur.fetchone()[0]
        cur.execute("""SELECT reason, count(*) FROM rejects_in WHERE source_file = %s
                       GROUP BY 1 ORDER BY 2 DESC, 1""", [name])
        rejected = dict(cur.fetchall())
        cur.execute("SELECT rule, affected FROM changes WHERE source_file = %s AND affected > 0 ORDER BY 1", [name])
        if read[name] != kept + sum(rejected.values()):
            raise RuntimeError(f"{name}: not every row is accounted for")
        files[name] = {"read": read[name], "kept": kept, "rejected": rejected, "changed": dict(cur.fetchall())}
    return {"files": files, "dates_shifted": True,
            "drug_name_corrections": _drug_name_corrections(cur), "unit_mismatches": _unit_mismatches(cur)}


def _drug_name_corrections(cur) -> list[dict]:
    """Patients per drug without and with the name corrections, for each drug whose count they change."""
    cur.execute("""
        WITH taken AS (SELECT DISTINCT patient_id, ingredients, uncorrected FROM courses_checked
                       WHERE reason IS NULL AND source = 'medications'),
        before AS (SELECT drug, count(DISTINCT patient_id) AS patients FROM taken, unnest(uncorrected) drug GROUP BY 1),
        after AS (SELECT drug, count(DISTINCT patient_id) AS patients FROM taken, unnest(ingredients) drug GROUP BY 1)
        SELECT drug, COALESCE(b.patients, 0), COALESCE(a.patients, 0)
        FROM before b FULL JOIN after a USING (drug)
        WHERE a.patients IS DISTINCT FROM b.patients ORDER BY drug""")
    # A small difference between two counts identifies people just as a small count does.
    return [{"drug": drug, "withheld": True} if any(0 < n < 10 for n in (before, after, abs(after - before)))
            else {"drug": drug, "patients_before": before, "patients_after": after}
            for drug, before, after in cur.fetchall()]


def _unit_mismatches(cur) -> list[dict]:
    cur.execute("""
        SELECT m.code, m.unit, count(*), m.note FROM observations_checked o
        JOIN unit_mismatches m ON m.code = o.code AND m.unit = lower(o.unit)
        WHERE o.reason = 'unit_mismatch' GROUP BY m.code, m.unit, m.note ORDER BY 1, 2""")
    return [{"code": code, "unit": unit, "rows": rows, "note": note} for code, unit, rows, note in cur.fetchall()]
