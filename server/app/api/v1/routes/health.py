from fastapi import APIRouter

from app.api.v1.dependencies import errors
from app.schemas.common import Health

router = APIRouter(tags=["Status"])


@router.get("/health", operation_id="get_health", response_model=Health, responses=errors())
def get_health():
    """Say that the API process is running, without checking the database."""
    return Health(status="ok")
