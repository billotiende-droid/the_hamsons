"""Stream a CSV into PostgreSQL. Names, addresses and real ID numbers are removed on the way in."""
import csv
import hashlib
from functools import lru_cache

from . import privacy, rules

csv.field_size_limit(10_000_000)
# Which source columns go to each staging table, in order. Everything else stays behind.
SENT = {
    "conditions": ["START", "STOP", "CODE", "DESCRIPTION"],
    "medications": ["START", "STOP", "CODE", "DESCRIPTION"],
    "observations": ["DATE", "CODE", "DESCRIPTION", "VALUE", "UNITS"],
}


class InputError(RuntimeError):
    pass


def load(cur, path, name: str, key: bytes) -> tuple[int, set[str]]:
    """Returns the rows read and, for patients, the identifiers to look for in the leak check."""
    @lru_cache(maxsize=None)
    def made_up(prefix: str, value: str) -> str:
        return privacy.pseudonym(key, prefix, value)

    malformed, identifiers, count = [], set(), 0
    if not path.is_file():
        raise InputError(f"Missing file: {path.name}")
    with open(path, newline="", encoding="utf-8-sig", errors="surrogateescape") as f:
        reader = csv.reader(f)
        header = next(reader, [])
        missing = set(rules.COLUMNS[name]) - set(header)
        if missing:
            raise InputError(f"{path.name} is missing columns: {', '.join(sorted(missing))}")
        at = {column: i for i, column in enumerate(header)}
        with cur.copy(f"COPY {name}_in FROM STDIN") as copy:
            for count, cells in enumerate(reader, 1):
                cells = [c.strip() or None for c in cells]
                joined = "\x1f".join(c or "" for c in cells)
                try:
                    raw = joined.encode()
                except UnicodeEncodeError:  # not valid UTF-8
                    raw = b"\x00"
                if len(cells) != len(header) or b"\x00" in raw:
                    malformed.append((name, count, "malformed_row"))
                    continue
                # Keyed, so a stored hash can't be matched to a guessed row.
                row_hash = hashlib.blake2b(raw, key=key[:64], digest_size=16).hexdigest()
                if name == "patients":
                    pid = cells[at["Id"]]
                    first, last = cells[at["FIRST"]], cells[at["LAST"]]
                    identifiers.update(cells[at[c]] for c in ("Id", "SSN", "DRIVERS", "PASSPORT", "ADDRESS"))
                    if first and last:
                        identifiers.add(f"{first} {last}")
                    copy.write_row((count, row_hash, pid and made_up("P", pid),
                                    pid and privacy.shift_days(key, pid),
                                    cells[at["BIRTHDATE"]], cells[at["DEATHDATE"]], cells[at["GENDER"]]))
                else:
                    pid, visit = cells[at["PATIENT"]], cells[at["ENCOUNTER"]]
                    copy.write_row((count, row_hash, pid and made_up("P", pid), visit and made_up("E", visit),
                                    *(cells[at[c]] for c in SENT[name])))
    cur.executemany("INSERT INTO rejects_in VALUES (%s, %s, %s)", malformed)
    return count, {i.lower() for i in identifiers if i and len(i) >= 6}
