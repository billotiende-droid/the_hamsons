"""python run.py --data path/to/csv-folder"""
import argparse
import os
import sys
from datetime import date
from pathlib import Path

import psycopg

from app.pipeline import load, pipeline, privacy

QUESTION = {"drug": "metformin", "min_age": 18, "diagnosis": "44054006", "lab": "4548-4", "above": 5.7}


def main() -> int:
    parser = argparse.ArgumentParser(description="Clean, protect and publish patient CSV files.")
    parser.add_argument("--data", type=Path, required=True, help="folder holding the four CSV files")
    parser.add_argument("--as-of", type=date.fromisoformat, help="reject later dates (default: today)")
    parser.add_argument("--sample", action="store_true", help="label the data as an invented sample")
    args = parser.parse_args()
    url = os.environ.get("PIPELINE_DATABASE_URL")
    if not url:
        print("Stopped: set PIPELINE_DATABASE_URL", file=sys.stderr)
        return 1
    try:
        report = pipeline.run(url, args.data, args.as_of, args.sample)
        with psycopg.connect(url) as con:
            count = con.execute((pipeline.SQL / "queries.sql").read_text(), QUESTION).fetchone()[0]
    except (load.InputError, privacy.LeakError, psycopg.Error, RuntimeError) as error:
        # Database messages can quote a data value, so only the error type is shown.
        detail = type(error).__name__ if isinstance(error, psycopg.Error) else error
        print(f"Stopped: {detail}. The previous dataset is unchanged.", file=sys.stderr)
        return 1
    for name, f in report["files"].items():
        print(f"\n{name}: {f['read']:,} read, {f['kept']:,} kept")
        for label in ("rejected", "changed"):
            for rule, rows in f[label].items():
                print(f"  {label:<9} {rule:<32} {rows:>10,}")
    if report["drug_name_corrections"]:
        print("\nPatients per drug, before and after the drug-name corrections:")
        for c in report["drug_name_corrections"]:
            numbers = ("withheld: a count or change is under 10" if c.get("withheld") else
                       f"{c['patients_before']:>6,} -> {c['patients_after']:>6,}  "
                       f"({c['patients_after'] - c['patients_before']:+,})")
            print(f"  {c['drug']:<28} {numbers}")
    for m in report["unit_mismatches"]:
        print(f"\nUnit mismatch: {m['rows']:,} results for {m['code']} in {m['unit']}\n  {m['note']}")
    print("\nAdults with type 2 diabetes and an HbA1c above 5.7% after first metformin:")
    print(f"  {count if count >= 10 else 'Refused: fewer than 10 patients match.'}")
    print(f"Published in {report['run_seconds']} seconds")
    return 0


if __name__ == "__main__":
    sys.exit(main())
