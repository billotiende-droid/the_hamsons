"""Surprises found in the full dataset, and the decision made about each one."""
import psycopg
import pytest
from conftest import WRITER, make_people


def fetch(sql):
    with psycopg.connect(WRITER) as con:
        return con.execute(sql).fetchall()


def labs(people, code, value, unit):
    return [dict(DATE="2015-01-01", PATIENT=p, CODE=code, DESCRIPTION="Test", VALUE=value, UNITS=unit) for p in people]


@pytest.mark.parametrize("code", ["1742-6", "1920-8", "6768-6"])  # ALT, AST, alkaline phosphatase
def test_two_spellings_of_the_enzyme_unit_are_one_unit(publish, code):
    rows, people = make_people(12)
    rows["observations"] = labs(people[:5], code, "30", "U/L") + labs(people[5:], code, "150", "[iU]/L")
    assert publish(rows)["files"]["observations"]["rejected"] == {}
    assert fetch("SELECT unit, value, count(*) FROM clinical.observations GROUP BY 1, 2 ORDER BY 2") == [
        ("U/L", 30, 5), ("U/L", 150, 7)]


def test_globulin_is_not_converted_between_units(publish):
    """In the source, values labelled g/L and g/dL are the same size, so one label is wrong. Times ten would be too."""
    rows, people = make_people(12)
    rows["observations"] = labs(people[:10], "10834-0", "2.7", "g/L") + labs(people[10:], "10834-0", "3.4", "g/dL")
    assert publish(rows)["files"]["observations"]["rejected"] == {"unknown_unit": 2}
    assert fetch("SELECT DISTINCT unit, value FROM clinical.observations") == [("g/L", 2.7)]


@pytest.mark.parametrize("stop, blanked", [
    ("", False),                      # may still be ongoing
    ("2014-12-31", True),             # before the start
    ("2015-02-30", True),             # not a real date
])
def test_a_row_without_a_usable_stop_date_is_kept(publish, stop, blanked):
    rows, [person] = make_people(1)
    course = dict(START="2015-01-01", STOP=stop, PATIENT=person, CODE="1")
    rows["conditions"] = [course | {"DESCRIPTION": "Diabetes"}]
    rows["medications"] = [course | {"DESCRIPTION": "Ibuprofen 200 MG Oral Tablet"}]
    files = publish(rows)["files"]
    for name in ("conditions", "medications"):
        assert files[name]["kept"] == 1 and files[name]["rejected"] == {}
        assert files[name]["changed"].get("impossible_stop_date_blanked", 0) == blanked
        assert fetch(f"SELECT stop_date FROM clinical.{name}") == [(None,)]


def test_a_text_result_is_kept_but_its_text_is_withheld(publish):
    rows, [person] = make_people(1)
    rows["observations"] = labs([person], "5767-9", "Cloudy, seen by the night nurse", "")
    file = publish(rows)["files"]["observations"]
    assert file["kept"] == 1 and file["changed"]["free_text_result_withheld"] == 1
    [(row, value)] = fetch("SELECT o::text, value FROM clinical.observations o")
    assert value is None and "nurse" not in row
