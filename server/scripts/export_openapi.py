"""Write ../contract/openapi.json without starting a server or needing a database.

python scripts/export_openapi.py
"""
import json
import sys
from pathlib import Path

SERVER = Path(__file__).resolve().parents[1]
CONTRACT = SERVER.parent / "contract" / "openapi.json"


def render() -> str:
    sys.path.insert(0, str(SERVER))
    from app.main import app
    return json.dumps(app.openapi(), indent=2, ensure_ascii=False) + "\n"


if __name__ == "__main__":
    CONTRACT.parent.mkdir(exist_ok=True)
    CONTRACT.write_text(render(), encoding="utf-8")
    print("Wrote", CONTRACT)
