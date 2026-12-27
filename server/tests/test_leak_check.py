"""The leak check must cover every published column that carries source text, and say how many it covered."""
import psycopg
from conftest import WRITER

from app.pipeline import privacy

# Text the pipeline makes itself, so it can't hold a source value.
GENERATED = {"patient_id", "visit_id", "gender"}


def test_report_counts_the_text_columns_checked(publish):
    assert publish()["text_columns_checked_for_leaks"] == len(privacy.SOURCE_TEXT)


def test_every_published_source_text_column_is_checked(publish):
    publish()
    with psycopg.connect(WRITER) as con:
        columns = con.execute("""
            SELECT table_name, column_name FROM information_schema.columns
            WHERE table_schema = 'clinical' AND data_type IN ('text', 'ARRAY')
              AND table_name IN ('patients', 'conditions', 'medications', 'observations')""").fetchall()
    assert {c for c in columns if c[1] not in GENERATED} == set(privacy.SOURCE_TEXT)
