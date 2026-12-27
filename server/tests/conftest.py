"""Shared fixtures. Tests publish and drop data, so they only run against a database named *_test."""
import os

import pytest
from fastapi.testclient import TestClient
from psycopg.conninfo import conninfo_to_dict

import make_sample
from app.core.config import Settings
from app.main import create_app
from app.pipeline import pipeline

for _name in ("TEST_PIPELINE_DATABASE_URL", "TEST_DATABASE_URL"):
    if not conninfo_to_dict(os.environ.get(_name, "")).get("dbname", "").endswith("_test"):
        pytest.exit(f"Set {_name} to a database whose name ends in _test", returncode=4)

WRITER, READER = os.environ["TEST_PIPELINE_DATABASE_URL"], os.environ["TEST_DATABASE_URL"]
TEST_KEY = "test-key-" * 5


def make_people(count: int) -> tuple[dict[str, list[dict]], list[str]]:
    """Patients with no records yet, and their IDs."""
    rows = {name: [] for name in make_sample.HEADERS}
    people = [f"22222222-2222-4222-8222-2222222222{n:02}" for n in range(count)]
    rows["patients"] = [dict(Id=p, BIRTHDATE="1980-01-01", FIRST=f"Given{n}", LAST=f"Family{n}")
                        for n, p in enumerate(people)]
    return rows, people


@pytest.fixture(scope="session")
def publish(tmp_path_factory):
    """Publish rows (default: the invented sample) to the test database and return the report."""
    def run(rows=None) -> dict:
        folder = make_sample.write(rows or make_sample.build(), tmp_path_factory.mktemp("data"))
        with pytest.MonkeyPatch.context() as patch:
            patch.setenv("PSEUDONYM_KEY", TEST_KEY)
            return pipeline.run(WRITER, folder, sample=True)
    return run


@pytest.fixture
def make_client():
    """Start the real app, with its pool, against any database address."""
    clients = []

    def start(url=READER, **settings):
        client = TestClient(create_app(Settings(database_url=url, **settings)))
        client.__enter__()
        clients.append(client)
        return client
    yield start
    for client in clients:
        client.__exit__(None, None, None)


@pytest.fixture
def client(make_client):
    return make_client()
