"""Needs a throwaway database: TEST_PIPELINE_DATABASE_URL (writer) and TEST_DATABASE_URL (api_reader)."""
import os

import psycopg
import pytest

import crosscheck
import make_sample
from app.pipeline import pipeline, privacy, rules
from run import QUESTION

WRITER, READER = os.environ["TEST_PIPELINE_DATABASE_URL"], os.environ["TEST_DATABASE_URL"]
RESEARCH = (pipeline.SQL / "queries.sql").read_text()


@pytest.fixture(autouse=True)
def key(monkeypatch):
    monkeypatch.setenv("PSEUDONYM_KEY", "test-key-" * 5)


def publish(rows, folder):
    return pipeline.run(WRITER, make_sample.write(rows, folder), sample=True)


def ask(sql, params=None):
    with psycopg.connect(READER) as con:
        return con.execute(sql, params).fetchone()[0]


def a1c(patient, **changes):
    return dict(DATE="2019-05-01T08:00:00Z", PATIENT=patient, CODE="4548-4", DESCRIPTION="HbA1c",
                VALUE="7.0", UNITS="%", TYPE="numeric") | changes


def group(birth="1980-06-15", dose="2010-01-01T23:59:00Z", test="2010-01-02T00:01:00Z", value="5.8",
          code="44054006", drug="metformin hydrochloride 500 MG Oral Tablet"):
    rows = {name: [] for name in make_sample.HEADERS}
    for n in range(10):
        pid = f"11111111-1111-4111-8111-1111111111{n:02}"
        rows["patients"].append(dict(Id=pid, BIRTHDATE=birth, FIRST=f"Given{n}", LAST=f"Family{n}"))
        rows["conditions"].append(dict(START="2015-01-01", PATIENT=pid, CODE=code, DESCRIPTION="Diabetes"))
        rows["medications"].append(dict(START=dose, PATIENT=pid, CODE="860975", DESCRIPTION=drug))
        rows["observations"].append(a1c(pid, DATE=test, VALUE=value))
    return rows


@pytest.mark.parametrize("seed", [1, 2, 3])
def test_answer_matches_independent_check(tmp_path, seed):
    publish(make_sample.build(seed=seed), tmp_path)
    assert ask(RESEARCH, QUESTION) == crosscheck.answer(tmp_path)


@pytest.mark.parametrize("change, expected", [
    ({}, 10),
    ({"test": "2010-01-01T23:59:59Z"}, 0),   # same day
    ({"value": "5.7"}, 0),                   # not above 5.7
    ({"birth": "1992-01-01"}, 10),           # 18th birthday
    ({"birth": "1992-01-02"}, 0),            # one day short of 18
    ({"code": "15777000"}, 0),               # prediabetes
    ({"drug": "sitagliptin 50 MG / Metformin hydrochloride 500 MG Oral Tablet"}, 10),
])
def test_research_question_edges(tmp_path, change, expected):
    publish(group(**change), tmp_path)
    assert ask(RESEARCH, QUESTION) == expected


def test_bad_rows_are_logged_and_do_not_change_the_answer(tmp_path):
    publish(make_sample.build(), tmp_path / "a")
    before = ask(RESEARCH, QUESTION)
    rows = make_sample.build()
    one = rows["patients"][0]["Id"]
    rows["observations"] += [
        a1c(one, VALUE="53"), a1c(one, UNITS="g/L"), a1c(one, DATE="2019-02-30T08:00:00Z"),
        a1c(one, DATE="1890-01-01"), a1c("nobody"), a1c(one, VALUE=""), a1c(one, VALUE="NaN"),
        a1c(one, DATE="2999-01-01"), a1c(one, UNITS=""), a1c(one, CODE="")]
    rejected = publish(rows, tmp_path / "b")["files"]["observations"]["rejected"]
    rejected.pop("repeated_row")
    assert rejected == dict.fromkeys([
        "implausible_value", "unknown_unit", "impossible_date", "date_before_birth", "unknown_patient",
        "missing_value", "result_not_a_number", "date_in_future", "missing_unit", "missing_code"], 1)
    assert ask(RESEARCH, QUESTION) == before


def test_broken_csv_rows_and_doubtful_patients(tmp_path):
    rows = group()
    rows["patients"].append(rows["patients"][0] | {"BIRTHDATE": "1970-01-01"})
    rows["patients"].append(rows["patients"][1] | {"CITY": "Elsewhere"})
    make_sample.write(rows, tmp_path)
    with open(tmp_path / "conditions.csv", "ab") as f:
        f.write(b"2015-01-01,,a,b,c,d,e,f\r\n2015-01-01,,few\r\n2015-01-01,,\xff\xfe,b,c,d\r\n")
    files = pipeline.run(WRITER, tmp_path)["files"]
    assert files["conditions"]["rejected"] == {"malformed_row": 3, "unknown_patient": 1}
    assert files["patients"]["rejected"] == {"conflicting_birth_dates": 2, "repeated_patient_id": 1}


def test_leak_stops_the_run_and_the_old_data_stays(tmp_path):
    publish(make_sample.build(), tmp_path / "a")
    before = ask("SELECT dataset_id FROM clinical.dataset_info")
    rows = make_sample.build()
    person = rows["patients"][0]
    rows["conditions"][0]["DESCRIPTION"] = f"Seen with {person['FIRST']} {person['LAST']}"
    with pytest.raises(privacy.LeakError):
        publish(rows, tmp_path / "b")
    assert ask("SELECT dataset_id FROM clinical.dataset_info") == before


@pytest.mark.parametrize("sql", ["SELECT count(*) FROM clinical.rejects", "DELETE FROM clinical.patients"])
def test_api_user_is_blocked(tmp_path, sql):
    publish(group(), tmp_path)
    with pytest.raises((psycopg.errors.InsufficientPrivilege, psycopg.errors.ReadOnlySqlTransaction)):
        ask(sql)


@pytest.mark.parametrize("text, name", [
    ("Vitamin B 12 5 MG/ML Injectable Solution", "vitamin b 12"),
    ("Ibuprofen 200 MG Oral Tablet", "ibuprofen"),
    ("lisinopril 10 MG Oral Tablet", "lisinopril"),
    ("Acetaminophen 300 MG / Hydrocodone Bitartrate 5 MG Oral Tablet", "acetaminophen / hydrocodone"),
])
def test_generic_names(text, name):
    assert rules.generic_name(text) == name
