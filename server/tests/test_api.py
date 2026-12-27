"""Every route and every error code, against a real published sample."""
import logging
import uuid
from datetime import UTC, datetime, timedelta

import psycopg
import pytest
from conftest import READER, WRITER

import make_sample
from app.repositories.clinical_repository import RESEARCH_QUESTION
from app.services import cohort_service, disclosure
from run import QUESTION

COUNT = "/api/v1/cohorts/count"
REFUSED = {"status": "refused", "reason": "Fewer than 10 patients match."}
A1C = {"lab": "4548-4", "operator": ">", "value": 5.7}


@pytest.fixture(scope="module", autouse=True)
def report(publish):
    return publish()


def scalar(sql, params=None):
    with psycopg.connect(WRITER) as con:
        return con.execute(sql, params).fetchone()[0]


def is_error(response, status, code):
    assert response.status_code == status
    assert set(response.json()) == {"code", "message"}
    assert response.json()["code"] == code
    return True


# Routes ---------------------------------------------------------------------
def test_health(client):
    assert client.get("/api/v1/health").json() == {"status": "ok"}


def test_meta(client):
    body = client.get("/api/v1/meta").json()
    assert uuid.UUID(body["dataset_id"]) and body["published_at"].endswith("Z")
    assert datetime.now(UTC) - datetime.fromisoformat(body["published_at"]) < timedelta(minutes=10)
    assert (body["api_version"], body["is_sample"], body["minimum_count"]) == ("1.0.0", True, 10)


def test_research_question_uses_the_same_values_as_the_pipeline(client):
    body = client.get("/api/v1/research-question").json()
    assert cohort_service.QUESTION_PARAMS == QUESTION
    assert body == {"question": cohort_service.QUESTION,
                    "result": {"status": "ok", "patients": scalar(RESEARCH_QUESTION, QUESTION)}}


def test_catalog_lists_only_choices_with_enough_patients(client):
    body = client.get("/api/v1/catalog").json()
    assert {"code": "44054006", "label": "Diabetes"} in body["diagnoses"]
    assert {"code": "metformin", "label": "metformin"} in body["drugs"]
    assert body["labs"] == [{"code": "4548-4", "label": "Hemoglobin A1c/Hemoglobin.total in Blood (%)"}]


def test_quality_report(client, report):
    body = client.get("/api/v1/quality/report").json()
    assert body == {name: report[name] for name in body}
    assert set(body["files"]) == {"patients", "conditions", "medications", "observations"}
    assert all(f["read"] == f["kept"] + sum(f["rejected"].values()) for f in body["files"].values())


def test_bad_input_tests_before_and_after_running(make_client, tmp_path):
    saved = tmp_path / "bad_input_tests.json"
    client = make_client(bad_input_tests=saved)
    assert is_error(client.get("/api/v1/quality/bad-input-tests"), 404, "not_found")
    saved.write_text('[{"attack": "a", "response": "b", "passed": true}]')
    assert client.get("/api/v1/quality/bad-input-tests").json() == [{"attack": "a", "response": "b", "passed": True}]


# Counts ---------------------------------------------------------------------
@pytest.mark.parametrize("operator", [">", ">=", "<", "<="])
def test_each_operator_means_any_result_not_just_the_last(client, operator):
    value = scalar("SELECT percentile_disc(0.5) WITHIN GROUP (ORDER BY value) FROM clinical.observations "
                   "WHERE code = '4548-4'")
    expected = scalar(f"SELECT count(DISTINCT patient_id) FROM clinical.observations "
                      f"WHERE code = '4548-4' AND value {operator} %s", [value])
    body = client.post(COUNT, json={"lab": "4548-4", "operator": operator, "value": value}).json()
    assert body == {"status": "ok", "patients": expected}


@pytest.mark.parametrize("body", [
    {"diagnosis": "44054006"}, {"drug": "metformin"}, A1C, {"diagnosis": "44054006", "drug": "metformin"},
    {"diagnosis": "44054006", "drug": "metformin", **A1C}])
def test_filters_combine_with_and(client, body):
    conditions = {
        "diagnosis": "EXISTS (SELECT FROM clinical.conditions c WHERE c.patient_id = p.patient_id AND code = "
                     "%(diagnosis)s)",
        "drug": "EXISTS (SELECT FROM clinical.medications m WHERE m.patient_id = p.patient_id AND "
                "%(drug)s = ANY (ingredients))",
        "lab": "EXISTS (SELECT FROM clinical.observations o WHERE o.patient_id = p.patient_id AND code = %(lab)s "
               "AND value > %(value)s)"}
    where = " AND ".join(sql for name, sql in conditions.items() if name in body)
    expected = scalar(f"SELECT count(*) FROM clinical.patients p WHERE {where}", body)
    assert expected >= 10
    assert client.post(COUNT, json=body).json() == {"status": "ok", "patients": expected}


def test_drug_name_ignores_case_and_outer_spaces(client):
    assert client.post(COUNT, json={"drug": " Metformin "}).json() == client.post(
        COUNT, json={"drug": "metformin"}).json()


def test_nulls_are_the_same_as_leaving_a_filter_out(client):
    nulls = dict.fromkeys(["drug", "lab", "operator", "value"])
    assert client.post(COUNT, json={"diagnosis": "44054006", **nulls}).json()["status"] == "ok"


# Refusals -------------------------------------------------------------------
@pytest.mark.parametrize("patients, answer", [
    (0, REFUSED), (1, REFUSED), (9, REFUSED), (10, {"status": "ok", "patients": 10})])
def test_only_ten_or_more_becomes_a_number(patients, answer):
    assert disclosure.public_answer(patients).model_dump() == answer


def test_no_match_and_a_few_matches_look_identical(client):
    few = scalar("""SELECT highest FROM clinical.patient_labs WHERE code = '4548-4'
                    ORDER BY highest DESC OFFSET 5 LIMIT 1""")
    assert scalar("SELECT count(*) FROM clinical.patient_labs WHERE highest > %s", [few]) in range(1, 10)
    some = client.post(COUNT, json={"lab": "4548-4", "operator": ">", "value": few})
    none = client.post(COUNT, json={"diagnosis": "no-such-code"})
    assert some.status_code == none.status_code == 200
    assert some.json() == none.json() == REFUSED


def test_research_question_can_be_refused(client, publish):
    rows = make_sample.build()
    publish(rows | {"medications": [r for r in rows["medications"] if "Metformin" not in r["DESCRIPTION"]]})
    try:
        assert client.get("/api/v1/research-question").json()["result"] == REFUSED
    finally:
        publish()


# Validation -----------------------------------------------------------------
@pytest.mark.parametrize("body", [
    {}, None, [], "text", {"diagnosis": None}, {"diagnosis": ""}, {"diagnosis": "  "}, {"diagnosis": 44054006},
    {"diagnosis": "x" * 41}, {"drug": "x" * 201}, {"lab": "x" * 41, "operator": ">", "value": 1},
    {"lab": "4548-4"}, {"lab": "4548-4", "operator": ">"}, {"lab": "4548-4", "value": 5}, {"operator": ">"},
    {"diagnosis": "44054006", "value": 5}, A1C | {"operator": "="}, A1C | {"operator": "> 0 OR 1=1 --"},
    A1C | {"value": "5.7"}, A1C | {"value": True}, {"drug": "secret\x00value"}])
def test_wrong_bodies(client, body):
    assert is_error(client.post(COUNT, json=body), 422, "validation_error")


@pytest.mark.parametrize("raw", [
    b"{", b"", b"\xff\xfe", b'{"drug": "\\ud800"}', b'{"lab": "4548-4", "operator": ">", "value": NaN}',
    b'{"lab": "4548-4", "operator": ">", "value": 1e999}',
    b'{"lab": "4548-4", "operator": ">", "value": ' + b"9" * 400 + b"}"])
def test_wrong_raw_bodies(client, raw):
    response = client.post(COUNT, content=raw, headers={"content-type": "application/json"})
    assert is_error(response, 422, "validation_error")


@pytest.mark.parametrize("field", ["patient_id", "secret-field", "diagnoses"])
def test_unknown_fields_are_refused_without_repeating_them(client, field):
    response = client.post(COUNT, json={"diagnosis": "44054006", field: "secret-value"})
    assert is_error(response, 422, "validation_error")
    assert "secret" not in response.text and "patient_id" not in response.text


def test_contract_message_for_half_a_lab_filter(client):
    assert client.post(COUNT, json={"lab": "4548-4"}).json() == {
        "code": "validation_error", "message": "A lab filter needs a test, an operator and a value."}


# Other errors, headers and logs -----------------------------------------------
@pytest.mark.parametrize("method, path", [
    ("GET", "/"), ("GET", "/api/v1/nothing"), ("GET", "/api/v1/health/"), ("GET", COUNT),
    ("DELETE", "/api/v1/catalog")])
def test_unknown_routes(client, method, path):
    assert is_error(client.request(method, path), 404, "not_found")


def test_unexpected_failure_shows_and_logs_no_details(client, monkeypatch, caplog):
    def explode(*args, **kwargs):
        raise psycopg.errors.DataError("the value 'secret' is bad")
    monkeypatch.setattr(client.app.state.repository, "count_patients", explode)
    with caplog.at_level(logging.INFO):
        response = client.post(COUNT, json={"drug": "metformin"}, headers={"Origin": "http://localhost:3000"})
    assert is_error(response, 500, "internal_error")
    assert "secret" not in response.text + caplog.text
    assert "DataError" in caplog.text


def test_log_has_the_route_but_never_the_filters(client, caplog):
    with caplog.at_level(logging.INFO, logger="hamsons.api"):
        response = client.post(COUNT + "?drug=secret-query", json={"drug": "secret-body"})
        client.get("/api/v1/secret-path")
    ours = [r.getMessage() for r in caplog.records if r.name == "hamsons.api"]
    assert f"request_id={response.headers['x-request-id']} route={COUNT} status=200 ms=" in ours[0]
    assert "route=unmatched status=404" in ours[1]
    assert "secret" not in "".join(ours)


def test_only_listed_websites_may_call_directly(make_client):
    client = make_client(allowed_origins="http://localhost:3000, https://hamsons.example/")
    for origin, allowed in [("http://localhost:3000", True), ("https://hamsons.example", True),
                            ("https://evil.example", False)]:
        headers = client.get("/api/v1/health", headers={"Origin": origin}).headers
        assert (headers.get("access-control-allow-origin") == origin) is allowed
    with pytest.raises(ValueError):
        make_client(allowed_origins="*")


def test_pool_is_read_only_even_for_the_pipeline_user(make_client):
    client = make_client(WRITER)
    with pytest.raises(psycopg.errors.ReadOnlySqlTransaction):
        client.app.state.repository._database.fetch("DELETE FROM clinical.patients")


def test_responses_hold_no_patient_ids(client):
    with psycopg.connect(READER) as con:
        ids = {i for (i,) in con.execute("SELECT patient_id FROM clinical.patients")}
    text = "".join(client.get(f"/api/v1/{path}").text for path in (
        "health", "meta", "research-question", "catalog", "quality/report"))
    assert not any(i in text for i in ids)
