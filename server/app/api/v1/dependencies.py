"""What routes ask for: the objects created with the app."""
from typing import Annotated

from fastapi import Depends, Request

from app.core.config import Settings
from app.repositories.clinical_repository import ClinicalRepository
from app.schemas.common import ErrorResponse
from app.services.catalog_service import CatalogService


def _repository(request: Request) -> ClinicalRepository:
    return request.app.state.repository


def _catalog(request: Request) -> CatalogService:
    return request.app.state.catalog


def _settings(request: Request) -> Settings:
    return request.app.state.settings


Repository = Annotated[ClinicalRepository, Depends(_repository)]
CatalogCache = Annotated[CatalogService, Depends(_catalog)]
AppSettings = Annotated[Settings, Depends(_settings)]


def errors(*statuses: int) -> dict:
    """The error responses to list in the contract. Any route can fail unexpectedly, so 500 is always there."""
    meaning = {404: "Not found", 422: "Missing, wrong or unknown field", 500: "Unexpected failure",
               503: "No dataset published, or the database can't be reached"}
    return {s: {"model": ErrorResponse, "description": meaning[s]} for s in sorted({*statuses, 500})}
