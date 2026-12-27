"""What each run records about corrected drug names."""
from conftest import make_people

ABUSE_DETERRENT = "Abuse-Deterrent 12 HR Oxycodone Hydrochloride 15 MG Extended Release Oral Tablet"


def prescriptions(people, text):
    return [dict(START="2015-01-01", PATIENT=p, CODE="1", DESCRIPTION=text) for p in people]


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
