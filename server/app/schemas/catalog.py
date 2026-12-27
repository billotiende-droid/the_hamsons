from pydantic import BaseModel


class Choice(BaseModel):
    code: str
    label: str


class Catalog(BaseModel):
    diagnoses: list[Choice]
    drugs: list[Choice]
    labs: list[Choice]
