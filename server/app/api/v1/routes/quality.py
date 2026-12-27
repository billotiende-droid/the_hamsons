from fastapi import APIRouter

from app.api.v1.dependencies import AppSettings, Repository, errors
from app.schemas.quality import BadInputTest, QualityReport
from app.services import quality_service

router = APIRouter(prefix="/quality", tags=["Quality"])


@router.get("/report", operation_id="get_quality_report", response_model=QualityReport, responses=errors(503))
def get_quality_report(repository: Repository):
    """Report how many rows each cleaning rule kept, rejected or changed."""
    return quality_service.report(repository)


@router.get("/bad-input-tests", operation_id="get_bad_input_tests", response_model=list[BadInputTest],
            responses=errors(404))
def get_bad_input_tests(settings: AppSettings):
    """List the bad inputs tried on purpose and how each was handled."""
    return quality_service.bad_input_tests(settings.bad_input_tests)
