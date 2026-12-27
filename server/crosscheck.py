"""Answer the research question a second way, with plain Python and no shared code.

python crosscheck.py path/to/csv-folder
Prints the exact count, so use it only on synthetic data.
"""
import csv
import sys
from pathlib import Path


def rows(folder, name):
    with open(Path(folder) / f"{name}.csv", newline="", encoding="utf-8") as f:
        yield from csv.DictReader(f)


def answer(folder) -> int:
    births = {r["Id"]: r["BIRTHDATE"][:10] for r in rows(folder, "patients")}
    diabetic = {r["PATIENT"] for r in rows(folder, "conditions") if r["CODE"] == "44054006"}
    first = {}
    for r in rows(folder, "medications"):
        if "metformin" in r["DESCRIPTION"].lower():
            day = r["START"][:10]
            first[r["PATIENT"]] = min(day, first.get(r["PATIENT"], day))
    high = set()
    for r in rows(folder, "observations"):
        p = r["PATIENT"]
        if r["CODE"] == "4548-4" and p in first and r["VALUE"]:
            value = float(r["VALUE"])
            if r["UNITS"] == "mmol/mol":
                value = value * 0.09148 + 2.152
            if value > 5.7 and r["DATE"][:10] > first[p]:
                high.add(p)

    def adult(p):
        born, day = births[p], first[p]
        return int(day[:4]) - int(born[:4]) - (day[5:] < born[5:]) >= 18
    return sum(1 for p in high & diabetic if p in births and adult(p))


if __name__ == "__main__":
    print(answer(sys.argv[1]))
