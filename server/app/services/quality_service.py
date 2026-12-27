from datetime import UTC
from pathlib import Path

from pydantic import TypeAdapter

from app.core.errors import BadInputTestsNotRun, NoDataset
from app.repositories.clinical_repository import ClinicalRepository
from app.schemas.common import Meta
from app.schemas.quality import BadInputTest, QualityReport
from app.services.disclosure import MINIMUM_COUNT


def meta(repository: ClinicalRepository, api_version: str) -> Meta:
    dataset = repository.dataset()
    if dataset is None:
        raise NoDataset
    return Meta(api_version=api_version, dataset_id=dataset["dataset_id"], is_sample=dataset["is_sample"],
                published_at=dataset["published_at"].astimezone(UTC), minimum_count=MINIMUM_COUNT)


def report(repository: ClinicalRepository) -> QualityReport:
    saved = repository.report()
    if saved is None:
        raise NoDataset
    return QualityReport.model_validate(saved)


def bad_input_tests(path: Path) -> list[BadInputTest]:
    try:
        return TypeAdapter(list[BadInputTest]).validate_json(path.read_bytes())
    except FileNotFoundError:
        raise BadInputTestsNotRun from None
