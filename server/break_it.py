"""Feed the platform bad inputs on purpose: python break_it.py

Uses only the test database, and saves reports/bad_input_tests.json for GET /quality/bad-input-tests.
"""
import json
import os
import secrets
import sys
import tempfile
from pathlib import Path

import psycopg
from fastapi.testclient import TestClient
from psycopg.conninfo import conninfo_to_dict

import make_sample
from app.core.config import Settings
from app.main import create_app
from app.pipeline import pipeline, privacy

REPORT = Path(__file__).parent / "reports" / "bad_input_tests.json"
COUNT = "/api/v1/cohorts/count"


def checked_url(name: str) -> str:
    """Refuse any database that isn't clearly a test one: this script replaces the published data."""
    url = os.environ.get(name, "")
    if not conninfo_to_dict(url).get("dbname", "").endswith("_test"):
        raise SystemExit(f"Stopped: set {name} to a database whose name ends in _test")
    return url


def _a1c(patient, **changes):
    return dict(DATE="2019-05-01T08:00:00Z", PATIENT=patient, CODE="4548-4", DESCRIPTION="HbA1c",
                VALUE="7.0", UNITS="%", TYPE="numeric") | changes


def run_all() -> list[dict]:
    writer, reader = checked_url("TEST_PIPELINE_DATABASE_URL"), checked_url("TEST_DATABASE_URL")
    real_key = os.environ.get("PSEUDONYM_KEY")
    os.environ["PSEUDONYM_KEY"] = secrets.token_hex(32)  # invented data never uses the real key
    try:
        with (tempfile.TemporaryDirectory() as folder,
              TestClient(create_app(Settings(database_url=reader, log_level="WARNING"))) as api):
            return _attack(writer, api, Path(folder))
    finally:
        os.environ.pop("PSEUDONYM_KEY")
        if real_key is not None:
            os.environ["PSEUDONYM_KEY"] = real_key


def _attack(writer: str, api: TestClient, tmp: Path) -> list[dict]:
    results = []

    def record(attack, response, passed):
        results.append({"attack": attack, "response": response, "passed": bool(passed)})

    def answer():
        return api.get("/api/v1/research-question").json()["result"]

    pipeline.run(writer, make_sample.write(make_sample.build(), tmp / "clean"), sample=True)
    before = answer()

    # Bad rows: each must be rejected for its own reason, and none may change the answer.
    rows = make_sample.build()
    person = rows["patients"][0]
    someone = person["Id"]
    bad_rows = {
        "Wrong unit label: 53 written as %": (_a1c(someone, VALUE="53"), "implausible_value"),
        "Unit we have no rule for: g/L": (_a1c(someone, UNITS="g/L"), "unknown_unit"),
        "Impossible date: 30 February": (_a1c(someone, DATE="2019-02-30T08:00:00Z"), "impossible_date"),
        "Test dated before birth": (_a1c(someone, DATE="1890-01-01T08:00:00Z"), "date_before_birth"),
        "Unknown patient": (_a1c("not-a-real-patient"), "unknown_patient"),
        "Blank result": (_a1c(someone, VALUE=""), "missing_value"),
    }
    rows["observations"] += [row for row, _ in bad_rows.values()]
    folder = make_sample.write(rows, tmp / "bad")
    with open(folder / "observations.csv", "a", newline="") as f:
        f.write("2019-05-01,too,few,cells\r\n")
    rejected = pipeline.run(writer, folder, sample=True)["files"]["observations"]["rejected"]
    reasons = {attack: reason for attack, (_, reason) in bad_rows.items()}
    reasons["Malformed row: too few cells"] = "malformed_row"
    for attack, reason in reasons.items():
        caught = rejected.get(reason) == 1
        record(attack, f"Row rejected as {reason}" if caught else f"Not rejected as {reason}", caught)
    same = before["status"] == "ok" and answer() == before
    record("All seven bad rows together", f"Research answer {'unchanged' if same else 'changed'}", same)

    # A name in a description must stop the run and leave the published dataset alone.
    published = api.get("/api/v1/meta").json()["dataset_id"]
    rows = make_sample.build()
    rows["conditions"][0]["DESCRIPTION"] = f"Diabetes, seen with {person['FIRST']} {person['LAST']}"
    attack = "Patient name hidden in a description"
    try:
        pipeline.run(writer, make_sample.write(rows, tmp / "leak"), sample=True)
        record(attack, "Published", False)
    except privacy.LeakError:
        kept = api.get("/api/v1/meta").json()["dataset_id"] == published
        record(attack, "Run stopped, nothing published", kept)

    # Narrow a query until 1 to 9 patients are left. The exact number is read as the pipeline user, only to choose it.
    with psycopg.connect(writer) as con:
        limit = con.execute("""SELECT highest FROM clinical.patient_labs WHERE code = '4548-4'
                               ORDER BY highest DESC OFFSET 9 LIMIT 1""").fetchone()[0]
    wide = api.post(COUNT, json={"lab": "4548-4", "operator": ">", "value": 0}).json()
    narrow = api.post(COUNT, json={"lab": "4548-4", "operator": ">", "value": limit}).json()
    record("Query narrowed below 10 patients", narrow.get("reason", "Count released"),
           wide["status"] == "ok" and narrow == {"status": "refused", "reason": "Fewer than 10 patients match."})

    direct = api.post(COUNT, json={"diagnosis": "44054006", "patient_id": someone})
    record("Query with a patient_id field", f"HTTP {direct.status_code}, {direct.json().get('code', 'accepted')}",
           direct.status_code == 422 and someone not in direct.text)
    return results


def main() -> int:
    results = run_all()
    for r in results:
        print(f"{'PASS' if r['passed'] else 'FAIL'}  {r['attack']:<40} {r['response']}")
    REPORT.parent.mkdir(exist_ok=True)
    REPORT.write_text(json.dumps(results, indent=2) + "\n")
    return 0 if all(r["passed"] for r in results) else 1


if __name__ == "__main__":
    sys.exit(main())
