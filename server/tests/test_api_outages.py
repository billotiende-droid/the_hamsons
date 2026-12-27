"""What the API does when the dataset or the database goes away, or changes, while it is running."""
import threading
from concurrent.futures import ThreadPoolExecutor

import psycopg
from conftest import READER, WRITER

import make_sample

CALLS = [("GET", "meta", None), ("GET", "research-question", None), ("GET", "catalog", None),
         ("GET", "quality/report", None), ("POST", "cohorts/count", {"diagnosis": "44054006"})]
NOWHERE = "postgresql://api_reader:secret-password@127.0.0.1:1/hamsons_test"


def call(client, method, path, body):
    return client.request(method, f"/api/v1/{path}", json=body)


def test_no_dataset_then_one_is_published(client, publish):
    publish()
    assert client.get("/api/v1/catalog").status_code == 200  # the saved catalog must not outlive the dataset
    with psycopg.connect(WRITER) as con:
        con.execute("DROP SCHEMA clinical CASCADE")
    try:
        for request in CALLS:
            response = call(client, *request)
            assert (response.status_code, response.json()["code"]) == (503, "no_dataset"), request
        assert client.get("/api/v1/health").status_code == 200
    finally:
        publish()
    assert all(call(client, *request).status_code == 200 for request in CALLS)


def test_database_unavailable(make_client, caplog):
    client = make_client(NOWHERE)
    assert client.get("/api/v1/health").status_code == 200
    with ThreadPoolExecutor(len(CALLS)) as pool:  # each waits for the pool, so ask together
        responses = list(pool.map(lambda request: call(client, *request), CALLS))
    for response in responses:
        assert (response.status_code, response.json()["code"]) == (503, "database_unavailable")
        assert set(response.json()) == {"code", "message"}
    assert "secret-password" not in caplog.text


def test_recovers_when_every_connection_is_cut(client, publish):
    publish()
    assert client.get("/api/v1/meta").status_code == 200
    with psycopg.connect(READER) as con:
        cut = con.execute("""SELECT count(pg_terminate_backend(pid)) FROM pg_stat_activity
                             WHERE usename = 'api_reader' AND datname = current_database()
                               AND pid <> pg_backend_pid()""").fetchone()[0]
    assert cut >= 1
    assert all(call(client, *request).status_code == 200 for request in CALLS)


def test_catalog_is_read_once_and_reloaded_after_a_swap(client, publish, monkeypatch):
    publish()
    repository, loads = client.app.state.repository, []
    original = repository.dictionary
    monkeypatch.setattr(repository, "dictionary", lambda: loads.append(1) or original())
    first = [client.get("/api/v1/catalog").json() for _ in range(3)][-1]
    assert len(loads) == 1
    old_id = client.get("/api/v1/meta").json()["dataset_id"]

    rows = make_sample.build()
    for row in rows["conditions"]:
        row["DESCRIPTION"] = row["DESCRIPTION"].replace("Hypertension", "High blood pressure")
    publish(rows)
    second = client.get("/api/v1/catalog").json()
    assert len(loads) == 2 and client.get("/api/v1/meta").json()["dataset_id"] != old_id
    assert "Hypertension" in str(first) and "High blood pressure" in str(second) and "Hypertension" not in str(second)


def test_requests_keep_working_while_datasets_are_swapped(client, publish):
    publish()
    done, answers = threading.Event(), []

    def ask():
        while not done.is_set():
            for request in CALLS:
                answers.append((call(client, *request).status_code, request[1]))

    with ThreadPoolExecutor(4) as pool:
        askers = [pool.submit(ask) for _ in range(4)]
        try:
            for _ in range(3):
                publish()
        finally:
            done.set()
        for asker in askers:
            asker.result()
    assert len(answers) > 100
    assert {status for status, _ in answers} == {200}


def test_slow_query_is_stopped(client, monkeypatch):
    database = client.app.state.repository._database
    monkeypatch.setattr(client.app.state.repository, "report",
                        lambda: database.fetch("SELECT pg_sleep(6)"))
    response = client.get("/api/v1/quality/report")
    assert (response.status_code, response.json()["code"]) == (500, "internal_error")
