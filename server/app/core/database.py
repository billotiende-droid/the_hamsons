"""The API's read-only connection pool."""
import psycopg
from psycopg import errors as pg
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool, PoolTimeout

from app.core.errors import DatabaseUnavailable, NoDataset

# What a query can meet while the pipeline replaces the schema. A second try sees the new one.
MISSING = (pg.UndefinedTable, pg.InvalidSchemaName)
SWAPPING = (*MISSING, pg.InternalError_, pg.DeadlockDetected)


class Database:
    def __init__(self, url: str):
        self.pool = ConnectionPool(
            url, min_size=1, max_size=4, timeout=3, open=False,
            check=ConnectionPool.check_connection,  # drops connections that died, e.g. after a restart
            kwargs={"autocommit": True, "row_factory": dict_row, "connect_timeout": 3,
                    # The api_reader role already has this; it also protects against a wrong DATABASE_URL.
                    "options": "-c default_transaction_read_only=on -c statement_timeout=5s"})

    def open(self) -> None:
        self.pool.open(wait=False)  # the API starts even if PostgreSQL is down

    def close(self) -> None:
        self.pool.close()

    def fetch(self, sql: str, params: dict | None = None) -> list[dict]:
        """Run one read. Every read is a single statement, so it sees one dataset and is safe to repeat."""
        try:
            return self._fetch(sql, params)
        except PoolTimeout as error:
            raise DatabaseUnavailable from error
        except pg.QueryCanceled:  # too slow, which is our fault and not an outage
            raise
        except (*SWAPPING, psycopg.OperationalError):
            pass
        try:
            return self._fetch(sql, params)
        except MISSING as error:
            raise NoDataset from error
        except (pg.QueryCanceled, pg.DeadlockDetected):
            raise
        except psycopg.OperationalError as error:
            raise DatabaseUnavailable from error

    def _fetch(self, sql: str, params: dict | None) -> list[dict]:
        with self.pool.connection() as con:
            return con.execute(sql, params).fetchall()
