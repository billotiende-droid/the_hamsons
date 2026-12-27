from typing import Literal

from pydantic import BaseModel

FileName = Literal["patients", "conditions", "medications", "observations"]


class FileReport(BaseModel):
    """Row counts, not patient counts. `read` equals `kept` plus everything in `rejected`."""
    read: int
    kept: int
    rejected: dict[str, int]
    changed: dict[str, int]


class QualityReport(BaseModel):
    files: dict[FileName, FileReport]
    dates_shifted: bool
    text_columns_checked_for_leaks: int
    run_seconds: float


class BadInputTest(BaseModel):
    attack: str
    response: str
    passed: bool
