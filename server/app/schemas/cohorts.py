from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, RootModel, StringConstraints, model_validator


def _no_null_characters(text: str) -> str:
    if "\x00" in text:  # PostgreSQL text can't hold one
        raise ValueError("Text can't contain null characters.")
    return text


def _text(longest: int):
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=longest),
                     AfterValidator(_no_null_characters)]


class CohortRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")  # so a patient_id filter is an error

    diagnosis: _text(40) | None = Field(None, description="SNOMED code")
    drug: _text(200) | None = Field(None, description="Generic name; also finds combination drugs")
    lab: _text(40) | None = Field(None, description="LOINC code; needs operator and value")
    operator: Literal[">", ">=", "<", "<="] | None = Field(None, description="Required with lab")
    value: float | None = Field(None, strict=True, allow_inf_nan=False,
                                description="Required with lab; uses the unit shown in the catalog")

    @model_validator(mode="after")
    def complete(self):
        if len({self.lab is None, self.operator is None, self.value is None}) != 1:
            raise ValueError("A lab filter needs a test, an operator and a value.")
        if self.diagnosis is None and self.drug is None and self.lab is None:
            raise ValueError("Choose at least one diagnosis, drug or lab test.")
        return self


class CountReleased(BaseModel):
    status: Literal["ok"]
    patients: int = Field(ge=10)


class CountRefused(BaseModel):
    status: Literal["refused"]
    reason: str


class CountResult(RootModel[Annotated[CountReleased | CountRefused, Field(discriminator="status")]]):
    """A count of 10 or more patients, or a refusal that gives no number."""


class ResearchAnswer(BaseModel):
    question: str
    result: CountResult
