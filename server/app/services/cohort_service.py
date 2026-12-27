from app.repositories.clinical_repository import ClinicalRepository
from app.schemas.cohorts import CohortRequest, CountResult, ResearchAnswer
from app.services import disclosure

QUESTION = ("How many patients aged 18 or over when they started metformin, with type 2 diabetes, "
            "had at least one HbA1c above 5.7% after their first metformin date?")
# SNOMED 44054006 is type 2 diabetes; LOINC 4548-4 is HbA1c.
QUESTION_PARAMS = {"drug": "metformin", "min_age": 18, "diagnosis": "44054006", "lab": "4548-4", "above": 5.7}


def count(repository: ClinicalRepository, request: CohortRequest) -> CountResult:
    return disclosure.public_answer(repository.count_patients(**request.model_dump()))


def research_answer(repository: ClinicalRepository) -> ResearchAnswer:
    patients = repository.count_research_question(**QUESTION_PARAMS)
    return ResearchAnswer(question=QUESTION, result=disclosure.public_answer(patients))
