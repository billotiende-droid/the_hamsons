from fastapi import APIRouter, Request

from app.api.v1.dependencies import Repository, errors
from app.schemas.common import Meta
from app.services import quality_service

router = APIRouter(tags=["Status"])


@router.get("/meta", operation_id="get_meta", response_model=Meta, responses=errors(503))
def get_meta(request: Request, repository: Repository):
    """Describe the published dataset and the smallest count the API will give."""
    return quality_service.meta(repository, request.app.version)
