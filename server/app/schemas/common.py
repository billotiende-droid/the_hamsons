from typing import Literal

from pydantic import AwareDatetime, BaseModel

ErrorCode = Literal["not_found", "validation_error", "internal_error", "no_dataset", "database_unavailable"]


class ErrorResponse(BaseModel):
    code: ErrorCode
    message: str


class Health(BaseModel):
    status: Literal["ok"]


class Meta(BaseModel):
    api_version: str
    dataset_id: str
    published_at: AwareDatetime
    is_sample: bool
    minimum_count: int
