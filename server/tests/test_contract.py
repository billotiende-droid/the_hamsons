"""contract/openapi.json must match the code, and the code must match API_CONTRACT.md."""
import json
import re
import sys
from pathlib import Path

import pytest
from pydantic import TypeAdapter

from app.main import app
from app.schemas.catalog import Catalog
from app.schemas.cohorts import CohortRequest, CountResult, ResearchAnswer
from app.schemas.common import ErrorResponse, Health, Meta
from app.schemas.quality import BadInputTest, QualityReport

ROOT = Path(__file__).parents[2]
sys.path.insert(0, str(ROOT / "server"))
from scripts import export_openapi  # noqa: E402

MARKDOWN = (ROOT / "API_CONTRACT.md").read_text(encoding="utf-8")
MODELS = {m.__name__: m for m in (Health, Meta, CountResult, ResearchAnswer, CohortRequest, Catalog,
                                  QualityReport, BadInputTest)} | {"Errors": ErrorResponse}
SPEC = app.openapi()


def table(heading: str) -> list[list[str]]:
    section = MARKDOWN.split(f"\n## {heading}\n")[1].split("\n## ")[0]
    rows = [[cell.strip() for cell in line.strip("|").split("|")]
            for line in section.splitlines() if line.startswith("|")]
    return rows[2:]


def examples() -> list[tuple[str, dict]]:
    found = []
    for section in re.split(r"\n#{2,3} ", MARKDOWN)[1:]:
        name = section.split()[0]
        found += [(name, json.loads(block)) for block in re.findall(r"```json\n(.*?)```", section, re.S)]
    return found


def test_saved_contract_is_up_to_date():
    saved = export_openapi.CONTRACT.read_text(encoding="utf-8")
    assert saved == export_openapi.render(), "Run: python scripts/export_openapi.py"


def test_routes_match():
    documented = {}
    for route, operation, returns in table("Routes"):
        method, path = route.strip("`").split()
        name = re.search(r"`(\w+)`", returns)[1]
        ref = {"$ref": f"#/components/schemas/{name}"}
        documented[method.lower(), f"/api/v1{path}", operation.strip("`")] = (
            ("array", ref) if returns.startswith("list of") else ref)
    generated = {}
    for path, methods in SPEC["paths"].items():
        for method, route in methods.items():
            schema = route["responses"]["200"]["content"]["application/json"]["schema"]
            generated[method, path, route["operationId"]] = (
                ("array", schema["items"]) if schema.get("type") == "array" else schema)
            assert route["description"] and "\n" not in route["description"]
    assert generated == documented


def test_every_shape_has_an_example():
    assert {name for name, _ in examples()} == set(MODELS)


@pytest.mark.parametrize("name, example", examples())
def test_examples_match_the_models_exactly(name, example):
    adapter = TypeAdapter(MODELS[name])
    assert json.loads(adapter.dump_json(adapter.validate_python(example))) == example


@pytest.mark.parametrize("name", ["Health", "Meta", "ResearchAnswer", "Catalog", "QualityReport", "BadInputTest"])
def test_every_response_field_is_documented_and_required(name):
    schema = SPEC["components"]["schemas"][name]
    example = next(e for n, e in examples() if n == name)
    assert set(schema["properties"]) == set(schema["required"]) == set(example)


def test_error_codes_match():
    documented = {(int(status), code.strip("`")) for status, code, _ in table("Errors")}
    assert {code for _, code in documented} == set(SPEC["components"]["schemas"]["ErrorResponse"]
                                                   ["properties"]["code"]["enum"])
    used = {int(status) for path in SPEC["paths"].values() for route in path.values()
            for status, response in route["responses"].items() if status != "200"
            and response["content"]["application/json"]["schema"] == {"$ref": "#/components/schemas/ErrorResponse"}}
    listed = {int(status) for path in SPEC["paths"].values() for route in path.values()
              for status in route["responses"] if status != "200"}
    assert used == listed == {status for status, _ in documented}


def test_routes_have_no_variable_parts():
    """The request log relies on this: a path parameter would put a caller's value in the log."""
    assert not [path for path in SPEC["paths"] if "{" in path]


def test_layers_stay_separate():
    for file in (ROOT / "server" / "app").rglob("*.py"):
        text, in_pipeline = file.read_text(), "pipeline" in file.parts
        forbidden = r"app\.(core|api|services|repositories|schemas)" if in_pipeline else r"app\.pipeline"
        assert not re.search(forbidden, text), file
        if not in_pipeline and file.name != "clinical_repository.py":
            assert not re.search(r"\bSELECT\b", text), file
