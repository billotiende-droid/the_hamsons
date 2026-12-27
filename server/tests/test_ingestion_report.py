"""What each run records about corrected drug names and results in a unit that can't be pooled."""
import psycopg
from conftest import WRITER, make_people

EGFR, POOLED, PLAIN = "33914-3", "mL/min/{1.73_m2}", "mL/min"
ABUSE_DETERRENT = "Abuse-Deterrent 12 HR Oxycodone Hydrochloride 15 MG Extended Release Oral Tablet"


def prescriptions(people, text):
    return [dict(START="2015-01-01", PATIENT=p, CODE="1", DESCRIPTION=text) for p in people]


def egfr(people, unit):
    return [dict(DATE="2015-01-01", PATIENT=p, CODE=EGFR, DESCRIPTION="eGFR", VALUE="80", UNITS=unit) for p in people]


def test_corrected_drugs_are_counted_before_and_after(publish):
    rows, people = make_people(40)
    rows["medications"] = (prescriptions(people[:12], "Oxycodone 5 MG Oral Tablet")
                           + prescriptions(people[10:30], ABUSE_DETERRENT))  # two people already counted
    report = publish(rows)
    assert report["drug_name_corrections"] == [
        {"drug": "abuse-deterrent", "patients_before": 20, "patients_after": 0},
        {"drug": "oxycodone", "patients_before": 12, "patients_after": 30}]
    assert report["files"]["medications"]["changed"]["drug_name_corrected"] == 20


def test_a_change_of_fewer_than_ten_patients_gives_no_numbers(publish):
    rows, people = make_people(40)
    rows["medications"] = (prescriptions(people[:30], "Oxycodone 5 MG Oral Tablet")
                           + prescriptions(people[30:33], ABUSE_DETERRENT))
    assert publish(rows)["drug_name_corrections"] == [
        {"drug": "abuse-deterrent", "withheld": True}, {"drug": "oxycodone", "withheld": True}]


def test_plain_ml_min_is_never_pooled_even_when_it_is_the_most_common_unit(publish):
    rows, people = make_people(40)
    rows["observations"] = egfr(people[:12], POOLED) + egfr(people[12:], PLAIN)
    report = publish(rows)
    assert report["files"]["observations"]["rejected"] == {"unit_mismatch": 28}
    [logged] = report["unit_mismatches"]
    assert (logged["code"], logged["unit"], logged["rows"]) == (EGFR, "ml/min", 28)
    assert "body surface area" in logged["note"]
    with psycopg.connect(WRITER) as con:
        assert con.execute("SELECT unit, count(*) FROM clinical.observations GROUP BY 1").fetchall() == [(POOLED, 12)]
        assert con.execute("SELECT count(*) FROM clinical.rejects WHERE reason = 'unit_mismatch'").fetchone()[0] == 28


def test_nothing_to_report_on_clean_data(publish):
    report = publish()
    assert report["drug_name_corrections"] == [] and report["unit_mismatches"] == []


def test_the_api_does_not_serve_these_patient_counts(client, publish):
    rows, people = make_people(40)
    rows["medications"] = prescriptions(people, ABUSE_DETERRENT)
    publish(rows)
    body = client.get("/api/v1/quality/report").json()
    assert "drug_name_corrections" not in body and "unit_mismatches" not in body
