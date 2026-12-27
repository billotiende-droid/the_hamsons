"""Made-up IDs, date shifts and the final check for leaked identifiers."""
import hmac
import os


class LeakError(RuntimeError):
    """Raised instead of publishing output that contains a source identifier."""


def load_key() -> bytes:
    key = os.environ.get("PSEUDONYM_KEY", "")
    if len(key) < 32:
        raise RuntimeError("Set PSEUDONYM_KEY to a random secret of at least 32 characters")
    return key.encode()


def _digest(key: bytes, purpose: str, value: str) -> str:
    return hmac.digest(key, f"{purpose}:{value}".encode(), "sha256").hex()


def pseudonym(key: bytes, prefix: str, value: str) -> str:
    return f"{prefix}-{_digest(key, prefix, value)[:16]}"


def shift_days(key: bytes, patient: str) -> int:
    """A stable shift from -365 to +365 days, never zero."""
    n = int(_digest(key, "shift", patient), 16) % 730
    return n - 365 if n < 365 else n - 364


# Every published column that carries source text. Other text columns are made by the pipeline.
SOURCE_TEXT = [("conditions", "code"), ("conditions", "description"),
               ("medications", "code"), ("medications", "ingredients"),
               ("observations", "code"), ("observations", "description"), ("observations", "unit")]


def check_no_leaks(cur, identifiers: set[str]) -> int:
    """Search all published source text for identifiers. Returns the number of columns searched."""
    cur.execute(" UNION ".join(
        f"SELECT {'unnest(ingredients)' if column == 'ingredients' else column} FROM clinical_next.{table}"
        for table, column in SOURCE_TEXT))
    published = "\n".join(text.lower() for (text,) in cur.fetchall() if text)
    leaked = sum(identifier in published for identifier in identifiers)
    if leaked:
        raise LeakError(f"{leaked} source identifier(s) found in the output; nothing was published")
    return len(SOURCE_TEXT)
