from fastapi import APIRouter

from app.api.v1.dependencies import Repository, errors
from app.schemas.cohorts import ResearchAnswer
from app.services import cohort_service

router = APIRouter(tags=["Counts"])


@router.get("/research-question", operation_id="get_research_question", response_model=ResearchAnswer,
            responses=errors(503))
def get_research_question(repository: Repository):
    """Answer the research question about metformin, type 2 diabetes and HbA1c."""
    return cohort_service.research_answer(repository)
