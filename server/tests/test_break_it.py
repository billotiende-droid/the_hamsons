from pydantic import TypeAdapter

import break_it
from app.schemas.quality import BadInputTest


def test_every_attack_is_handled():
    results = TypeAdapter(list[BadInputTest]).validate_python(break_it.run_all())
    assert len(results) >= 10
    assert [r.attack for r in results if not r.passed] == []


def test_refuses_a_database_that_is_not_a_test_one(monkeypatch):
    monkeypatch.setenv("TEST_DATABASE_URL", "postgresql://api_reader@localhost/hamsons")
    try:
        break_it.run_all()
    except SystemExit as stopped:
        assert "_test" in str(stopped)
    else:
        raise AssertionError("ran against a live database")
