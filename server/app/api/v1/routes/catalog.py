from fastapi import APIRouter

from app.api.v1.dependencies import CatalogCache, errors
from app.schemas.catalog import Catalog

router = APIRouter(tags=["Catalog"])


@router.get("/catalog", operation_id="get_catalog", response_model=Catalog, responses=errors(503))
def get_catalog(catalog: CatalogCache):
    """List the diagnoses, drugs and lab tests held by at least 10 patients."""
    return catalog.get()
