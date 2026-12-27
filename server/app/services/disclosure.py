"""The only place a patient count becomes a public answer."""
from app.schemas.cohorts import CountRefused, CountReleased, CountResult

MINIMUM_COUNT = 10


def public_answer(patients: int) -> CountResult:
    """Zero and nine get the same refusal, so it gives no hint of the number."""
    if patients < MINIMUM_COUNT:
        return CountResult(CountRefused(status="refused", reason=f"Fewer than {MINIMUM_COUNT} patients match."))
    return CountResult(CountReleased(status="ok", patients=patients))
