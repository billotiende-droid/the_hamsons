from app.core.errors import NoDataset
from app.repositories.clinical_repository import ClinicalRepository
from app.schemas.catalog import Catalog, Choice


class CatalogService:
    """Keeps the catalog in memory until a new dataset is published."""

    def __init__(self, repository: ClinicalRepository):
        self._repository = repository
        self._saved: tuple[str, Catalog] | None = None  # replaced whole, so threads never see half of it

    def get(self) -> Catalog:
        dataset = self._repository.dataset()
        if dataset is None:
            raise NoDataset
        saved = self._saved
        if saved is None or saved[0] != dataset["dataset_id"]:
            self._saved = saved = self._load()
        return saved[1]

    def _load(self) -> tuple[str, Catalog]:
        rows = self._repository.dictionary()
        if not rows:
            raise NoDataset

        def choices(kind: str) -> list[Choice]:
            return [Choice(code=r["code"], label=f"{r['label']} ({r['unit']})" if r["unit"] else r["label"])
                    for r in rows if r["kind"] == kind]
        return rows[0]["dataset_id"], Catalog(
            diagnoses=choices("diagnosis"), drugs=choices("drug"), labs=choices("lab"))
