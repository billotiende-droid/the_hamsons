"""The only API code containing SQL. Returns plain values and makes no decisions."""
from app.core.config import SERVER
from app.core.database import Database

RESEARCH_QUESTION = (SERVER / "sql" / "queries.sql").read_text()

# "Any result above X" is the same as "highest result above X". User text never reaches the SQL string.
LAB_FILTERS = {
    ">": "highest > %(value)s",
    ">=": "highest >= %(value)s",
    "<": "lowest < %(value)s",
    "<=": "lowest <= %(value)s",
}


class ClinicalRepository:
    def __init__(self, database: Database):
        self._database = database

    def dataset(self) -> dict | None:
        rows = self._database.fetch("SELECT dataset_id::text, published_at, is_sample FROM clinical.dataset_info")
        return rows[0] if rows else None

    def report(self) -> dict | None:
        rows = self._database.fetch("SELECT report FROM clinical.dataset_info")
        return rows[0]["report"] if rows else None

    def dictionary(self) -> list[dict]:
        """Each choice with the ID of the dataset it came from, read together so the two always match."""
        return self._database.fetch("""
            SELECT i.dataset_id::text, d.kind, d.code, d.label, d.unit
            FROM clinical.dataset_info i LEFT JOIN clinical.dictionary d ON true
            ORDER BY d.kind, lower(d.label), d.code""")

    def count_patients(self, diagnosis: str | None, drug: str | None, lab: str | None,
                       operator: str | None, value: float | None) -> int:
        parts = []
        if diagnosis is not None:
            parts.append("SELECT patient_id FROM clinical.patient_diagnoses WHERE code = %(diagnosis)s")
        if drug is not None:
            parts.append("SELECT patient_id FROM clinical.patient_drugs WHERE drug = lower(%(drug)s)")
        if lab is not None:
            parts.append("SELECT patient_id FROM clinical.patient_labs WHERE code = %(lab)s AND "
                         + LAB_FILTERS[operator])
        if not parts:
            raise ValueError("At least one filter is needed")
        return self._database.fetch(
            f"SELECT count(*) AS patients FROM ({' INTERSECT '.join(parts)}) AS matching",
            {"diagnosis": diagnosis, "drug": drug, "lab": lab, "value": value})[0]["patients"]

    def count_research_question(self, **params) -> int:
        return self._database.fetch(RESEARCH_QUESTION, params)[0]["count"]
