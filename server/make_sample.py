"""Create an invented data folder with the same layout: python make_sample.py sample-data"""
import csv
import random
import sys
import uuid
from datetime import date, timedelta
from pathlib import Path

HEADERS = {
    "patients": "Id,BIRTHDATE,DEATHDATE,SSN,DRIVERS,PASSPORT,PREFIX,FIRST,LAST,SUFFIX,MAIDEN,MARITAL,RACE,"
                "ETHNICITY,GENDER,BIRTHPLACE,ADDRESS,CITY,STATE,COUNTY,ZIP,LAT,LON".split(","),
    "conditions": "START,STOP,PATIENT,ENCOUNTER,CODE,DESCRIPTION".split(","),
    "medications": "START,STOP,PATIENT,PAYER,ENCOUNTER,CODE,DESCRIPTION,BASE_COST".split(","),
    "observations": "DATE,PATIENT,ENCOUNTER,CODE,DESCRIPTION,VALUE,UNITS,TYPE".split(","),
}
METFORMIN = ("860975", "24 HR Metformin hydrochloride 500 MG Extended Release Oral Tablet")
OTHER_DRUGS = [("314076", "lisinopril 10 MG Oral Tablet"),
               ("313782", "Acetaminophen 325 MG Oral Tablet"),
               ("310798", "Hydrochlorothiazide 25 MG Oral Tablet")]


def build(count: int = 400, seed: int = 7) -> dict[str, list[dict]]:
    rng = random.Random(seed)

    def new_id() -> str:
        return str(uuid.UUID(int=rng.getrandbits(128), version=4))

    rows = {name: [] for name in HEADERS}
    for n in range(count):
        pid, birth = new_id(), date(1935, 1, 1) + timedelta(days=rng.randrange(26000))
        rows["patients"].append(dict(
            Id=pid, BIRTHDATE=birth, SSN=f"999-{n // 100:02}-{n:04}", DRIVERS=f"S99{n:06}",
            PASSPORT=f"X{n:08}X", FIRST=f"Given{n}", LAST=f"Family{n}", GENDER=rng.choice("MF"),
            ADDRESS=f"{n + 1} Invented Street", CITY="Sampletown"))
        start = birth + timedelta(days=rng.randrange(14 * 365, 45 * 365))
        start = min(start, date(2019, 1, 1))
        if rng.random() < .55:
            rows["conditions"].append(dict(START=start, PATIENT=pid, ENCOUNTER=new_id(),
                                           CODE="44054006", DESCRIPTION="Diabetes"))
        if rng.random() < .3:
            rows["conditions"].append(dict(START=start, PATIENT=pid, ENCOUNTER=new_id(),
                                           CODE="59621000", DESCRIPTION="Hypertension"))
        drugs = [rng.choice(OTHER_DRUGS)] + ([METFORMIN] * 2 if rng.random() < .6 else [])
        for code, name in drugs:
            day = start + timedelta(days=rng.randrange(200))
            rows["medications"].append(dict(START=f"{day}T23:30:00Z", PATIENT=pid, PAYER=new_id(),
                                            ENCOUNTER=new_id(), CODE=code, DESCRIPTION=name, BASE_COST="10.0"))
        for _ in range(rng.randrange(4)):
            day = start + timedelta(days=rng.randrange(-300, 600))
            if day < birth:
                continue
            value, unit = round(rng.uniform(4.8, 8.5), 1), "%"
            if rng.random() < .1:
                value, unit = round((value - 2.152) / .09148, 1), "mmol/mol"
            rows["observations"].append(dict(
                DATE=f"{day}T08:00:00Z", PATIENT=pid, ENCOUNTER=new_id(), CODE="4548-4",
                DESCRIPTION="Hemoglobin A1c/Hemoglobin.total in Blood", VALUE=value, UNITS=unit, TYPE="numeric"))
        rows["observations"].append(dict(
            DATE=f"{start}T08:00:00Z", PATIENT=pid, CODE="72166-2", ENCOUNTER=new_id(),
            DESCRIPTION="Tobacco smoking status NHIS", VALUE="Never smoker", TYPE="text"))
    for name in ("conditions", "medications", "observations"):  # real exports repeat rows too
        rows[name] += [dict(r) for r in rows[name][::25]]
    return rows


def write(rows: dict[str, list[dict]], folder: Path) -> Path:
    folder.mkdir(parents=True, exist_ok=True)
    for name, header in HEADERS.items():
        with open(folder / f"{name}.csv", "w", newline="") as f:
            writer = csv.DictWriter(f, header)
            writer.writeheader()
            writer.writerows(rows[name])
    return folder


if __name__ == "__main__":
    print("Wrote", write(build(), Path(sys.argv[1] if len(sys.argv) > 1 else "sample-data")))
