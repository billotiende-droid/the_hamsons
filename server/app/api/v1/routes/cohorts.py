from fastapi import APIRouter

from app.api.v1.dependencies import Repository, errors
from app.schemas.cohorts import CohortRequest, CountResult
from app.services import cohort_service

router = APIRouter(tags=["Counts"])


@router.post("/cohorts/count", operation_id="count_cohort", response_model=CountResult, responses=errors(422, 503))
def count_cohort(body: CohortRequest, repository: Repository):
    """Count patients who match every filter sent, or refuse if fewer than 10 do."""
    return cohort_service.count(repository, body)
