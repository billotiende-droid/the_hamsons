# The Hamsons

A clinical data platform that turns four raw patient CSV files into one clean, private PostgreSQL dataset
and only answers with counts. Built for Dumroo Hackathon 2026, Problem 3: Mini Clinical Data Platform.

```
CSV files → remove identities (Python) → clean and check (PostgreSQL) → FastAPI → Next.js
```

Names, addresses and original ID columns never reach PostgreSQL.

## Set up once
You need Python 3.11+, PostgreSQL 16+ and Node 22+.

```bash
cd server
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
psql -U postgres -f sql/setup.sql                   # creates two databases and two users
psql -U postgres                                    # then: \password pipeline_writer and \password api_reader
cp .env.example .env                                # fill in the passwords and PSEUDONYM_KEY
```

Load the settings in each new terminal. On macOS, Linux or Git Bash:

```bash
set -a; source .env; set +a
```

## Run it
From `server/`, one command cleans the data, publishes it and prints the answer to the research question:

```bash
python run.py --data /path/to/coherent-clinical-data-csv
```

It works on any folder with the same four files and columns. The full dataset takes about a minute. To try it with
invented data:

```bash
python make_sample.py sample-data
python run.py --data sample-data --sample
```

## Check it
```bash
python crosscheck.py /path/to/csv-folder   # same answer, computed separately in plain Python
python break_it.py                         # bad inputs and how each was handled
python -m pytest                           # tests
ruff check .                               # style
python scripts/export_openapi.py           # rewrite contract/openapi.json after changing the API
```

`break_it.py` and the tests use `hamsons_test`, never the published database. They share it, so run one at a time.

`run.py` also prints how the drug-name corrections changed each drug's patient count, and how many results were
rejected because their unit can't be pooled. Both are saved with the dataset, but the API doesn't serve them.

## Open the app
Use two terminals. In the first, load the settings as shown above, then start the backend:

```bash
cd server && uvicorn app.main:app --port 8000    # http://localhost:8000/docs
```

```bash
cd frontend
npm install
npm run dev                                      # http://localhost:3000
```

The frontend looks for the backend at `http://localhost:8000`. To use another address, start it with
`API_URL=http://host:port npm run dev`. See `frontend/ARCHITECTURE.md` for how it works and how to test it.

## Where things are
| Path | Job |
|---|---|
| `server/app/pipeline/` | Load, check, clean, protect and publish the data |
| `server/app/api/v1/routes/` | HTTP routes |
| `server/app/services/` | Decisions, including refusing counts under 10 |
| `server/app/repositories/` | The API's SQL |
| `server/sql/` | Cleaning rules, tables, indexes and database users |
| `contract/openapi.json` | The API contract, generated from the code; the frontend generates its types from it |
| `frontend/app/` | Pages: home, explore, quality and method |

See `ONE_PAGE.md` for the cleaning rules and limits, `BACKEND_DECISIONS.md` for technology trade-offs, and
`API_CONTRACT.md` for the API in readable form.

## The database
The published dataset is the `clinical` schema in PostgreSQL:

| Table | Holds |
|---|---|
| `patients`, `conditions`, `medications`, `observations` | Clean records with made-up IDs and shifted dates |
| `patient_diagnoses`, `patient_drugs`, `patient_labs`, `dictionary` | Small tables that make counts and dropdowns fast |
| `rejects` | File, row number and reason for every removed row |
| `dataset_info` | Dataset ID, publish time and the cleaning report |

In `rejects`, `row_num` counts data rows from 1, not including the header.

The pipeline signs in as `pipeline_writer`. The API signs in as `api_reader`, which can't change data or read
`rejects`. A new dataset replaces the old one only after every check passes.

## Settings
| Variable | Used by | Purpose |
|---|---|---|
| `DATABASE_URL` | API | Read-only database address |
| `PIPELINE_DATABASE_URL` | Pipeline only | Database address that can publish |
| `PSEUDONYM_KEY` | Pipeline only | Secret used to create made-up IDs and date shifts |
| `TEST_PIPELINE_DATABASE_URL`, `TEST_DATABASE_URL` | Tests and `break_it.py` | The same two users on `hamsons_test` |
| `ALLOWED_ORIGINS` | API | Exact website addresses allowed to call it directly |
| `LOG_LEVEL` | API | How much to log |
| `API_URL` | Frontend server | Backend address, without `/api/v1` |

Never commit `.env`. Changing `PSEUDONYM_KEY` changes every made-up ID and date shift.

## Deploying a demo
Host the invented sample, not the challenge data. These steps have not been tried yet.

1. **Railway:** add PostgreSQL 16+ and run `sql/setup.sql` on it. Deploy `server/` with the start command
   `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Give the API only `DATABASE_URL`, `ALLOWED_ORIGINS` and
   `LOG_LEVEL`.
2. **Load the sample once** from your computer. Point `PIPELINE_DATABASE_URL` at Railway, then run
   `python run.py --data sample-data --sample` from `server/`.
3. **Vercel:** set the root folder to `frontend` and `API_URL` to the Railway address.

When the API changes, deploy the backend first, then regenerate the types and deploy the frontend.

## Data
Coherent Data Set, MITRE, CC BY 4.0. All patients are synthetic. The data is not included here.
