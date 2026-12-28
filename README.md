# The Hamsons

A clinical data platform that turns four raw patient CSV files into one clean, private dataset and answers questions only
with counts. Built for Dumroo Hackathon 2026, **Problem 3: Mini Clinical Data Platform**.

# Issue on bad inputs during demo record : https://github.com/billotiende-droid/the_hamsons/issues/1

![Python 3.11+](https://img.shields.io/badge/Python-3.11+-3776AB?logo=python&logoColor=white) ![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white) ![PostgreSQL 16+](https://img.shields.io/badge/PostgreSQL-16+-4169E1?logo=postgresql&logoColor=white)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white) ![React 19](https://img.shields.io/badge/React-19-20232A?logo=react&logoColor=61DAFB) ![TypeScript 5](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white) ![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![pytest](https://img.shields.io/badge/pytest-0A9EDC?logo=pytest&logoColor=white) ![Vitest](https://img.shields.io/badge/Vitest-6E9F18?logo=vitest&logoColor=white) ![Playwright](https://img.shields.io/badge/Playwright-2EAD33)
![AWS Elastic Beanstalk](https://img.shields.io/badge/AWS-Elastic_Beanstalk-FF9900) ![AWS RDS](https://img.shields.io/badge/AWS-RDS_PostgreSQL_18-527FFF) ![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white)

**[Live demo](https://the-hamsons.vercel.app)** · **[Live API](http://the-hamsons-api.eu-north-1.elasticbeanstalk.com/docs)** · **[Design and limits](ONE_PAGE.md)** · **[How I used AI](AI_LOG.md)**

## The answer
> How many patients aged 18 or over when they started metformin, with type 2 diabetes, had at least one HbA1c above 5.7%
> after their first metformin date?

**66 patients** on the challenge data. [`crosscheck.py`](server/crosscheck.py) calculates it separately, in plain Python
with no shared code, and also gets 66.

| Challenge data | |
|---|---|
| Rows read | 1,891,032 across four files |
| Rows removed, each with a reason | 15,899, all from lab results |
| Tests passed on 28 December 2026 | 141 backend, 52 frontend unit and 20 browser tests |

## Why I chose this problem
Someone in my family lives with diabetes, and I previously built a first-aid triage agent. Both made me ask the same
question: when health data shapes a decision, how do we know the answer can be trusted?

The Hamsons is my response. It is built to protect each patient, answers questions about groups, and gives every answer a
receipt showing how it was reached. I want professionals to be able to check the evidence behind the care that people
like my relative receive.

This project uses only synthetic data: the challenge data and an invented sample.

## Review it in 5 minutes
**With no setup:** steps 1 to 3 below work on the live site, with the challenge data: see [the answer](https://the-hamsons.vercel.app),
[a refusal](https://the-hamsons.vercel.app/explore?lab=4548-4:gt:20) and the receipt under each. The [Quality page](https://the-hamsons.vercel.app/quality) shows the cleaning
report and the bad inputs.

**On your computer:** [set it up](#set-up-and-run) with the invented sample and start both servers. Run commands from `server/`.

| | Do this | You should see |
|---|---|---|
| 1. The answer | Open <http://localhost:3000> | **72 patients** on the invented sample (66 on the challenge data) |
| 2. A refusal | Open [HbA1c above 20](http://localhost:3000/explore?lab=4548-4:gt:20) | "Fewer than 10 patients match", with no number |
| 3. The receipt | Open "Answer receipt" at the bottom of a result | Filters with codes, counting rules, dataset ID, rows read and removed |
| 4. Bad inputs | `python break_it.py`, then open [Quality](http://localhost:3000/quality) | 11 lines that start with `PASS` |
| 5. The leak check | `python -m pytest -k leak` | 3 tests pass. In one, a hidden name stops the run and the old data stays |

## System design
```mermaid
flowchart TB
    subgraph data["Data path: run from the command line"]
        csv["Four CSV files"] --> load["Python loader<br/>replaces IDs, leaves names behind"]
        load --> temp["Temporary PostgreSQL tables"]
        temp --> clean["SQL checks and cleaning<br/>dates, repeats, units, drug names"]
        clean --> leak{"Identifiers found?"}
        leak -->|Yes| stop["Stop: old dataset stays live"]
    end

    leak -->|No| db[("Published PostgreSQL dataset")]

    subgraph question["Question path: used by researchers"]
        web["Next.js app"] -->|asks for a count| api["FastAPI service"]
        api --> small{"10 or more patients?"}
        small -->|Yes| count["Count"]
        small -->|No| refuse["Refusal, no number shown"]
        count --> receipt["Next.js adds the answer receipt"]
        refuse --> receipt
    end

    db -->|read-only user| api
```

The website can't reach the raw data; it can only ask the API for counts and summaries. Each run is one database
transaction, so a failed run changes nothing. The API's database user can only read, and can't see the log of removed rows.

## Features
| Requirement | What I built | Where to see it |
|---|---|---|
| Ingestion | All four files go into one PostgreSQL store. Every removed row is saved with its file, row number and reason | [`load.py`](server/app/pipeline/load.py), Quality page |
| Normalization | One date format, generic drug names and one unit per lab test, with a count of rows affected by each rule | [Rules](ONE_PAGE.md#rules), [`rules.py`](server/app/pipeline/rules.py) |
| Privacy | Stable made-up IDs, shifted dates, and no names, addresses or original ID numbers | [`privacy.py`](server/app/pipeline/privacy.py) |
| Query API | Counts by diagnosis, drug or lab value. Anything under 10, including zero, gets the same refusal | [`API_CONTRACT.md`](API_CONTRACT.md), Explore page |
| Queries that together reveal one person | A written answer, as the brief asks. It is not built | [`ONE_PAGE.md`](ONE_PAGE.md#several-queries-that-together-reveal-one-person) |
| Bad inputs | Ten bad inputs, plus a check that the bad rows don't change the answer | [`break_it.py`](server/break_it.py) |

I added two extras. Claude suggested both, and including them was my decision:

- **Leak check:** The brief says no identifying detail may appear in any output. I decided that rule needed an automatic
  check before publishing, not just careful cleaning. Claude suggested the method, based on tools that block code
  containing passwords. If the check finds a source ID, address or full name, nothing is published.
- **Answer receipt:** Every count or refusal comes with its filters, codes, dataset and cleaning, ready to copy or print.
  I wanted people to see where a health answer comes from, not just the answer.

## What the real data taught me
**Seven drug names were read wrongly.** For example, "Abuse-Deterrent 12 HR Oxycodone…" was not counted as oxycodone. I
had those seven names corrected and the patient counts reported before and after: oxycodone went from 386 to 402, and
hydrocodone from 279 to 313. *Test: `test_generic_names_that_once_came_out_wrong`.*

**One kidney test came in two units that can't be mixed.** 17,164 results were adjusted for body size and 14,640 were
not. I left out the 14,640 and recorded why, because converting them would mean guessing.
*Test: `test_plain_ml_min_is_never_pooled_even_when_it_is_the_most_common_unit`.*

| Lesson | What the challenge data showed | Decision | Test |
|---|---|---|---|
| Match on codes, not names | "Diabetes" is the type 2 code, but searching for "diabetes" also finds "Prediabetes". 21 lab codes have more than one description | Filter by code | Prediabetes case in `test_research_question_edges` |
| Blank can carry meaning | 22,007 conditions and 11,819 prescriptions have no stop date, which can mean "still ongoing" | Keep the row | `test_a_row_without_a_usable_stop_date_is_kept` |
| A valid date can still be wrong | 70 prescriptions stop before they start | Blank the stop date, keep the row | Same test |
| Free text is a privacy risk | 108,308 lab results are text, not numbers | Keep the row, withhold the text | `test_a_text_result_is_kept_but_its_text_is_withheld` |
| Read what you reject | 30 of 40 "unknown unit" rows were liver enzyme results in `[iU]/L`, another spelling of `U/L` | Keep the 30 | `test_two_spellings_of_the_enzyme_unit_are_one_unit` |
| A unit label can be wrong | The other 10, globulin in g/dL, are the same size as values labelled g/L, so converting would invent results | Leave out the 10 | `test_globulin_is_not_converted_between_units` |

The entities were new to me, but the work was familiar: treat input as untrusted, use stable codes instead of labels,
never guess silently, and turn every surprise into a test. The new part was that a value can be valid to a computer and
still be medically wrong.

## Code worth checking
| Claim | Code | Test |
|---|---|---|
| Every row is kept or logged with a reason | [`pipeline.py`](server/app/pipeline/pipeline.py) | `test_bad_rows_are_logged_and_do_not_change_the_answer` in [`test_pipeline.py`](server/tests/test_pipeline.py). No test forces the totals to disagree |
| A source ID, address or full name is not published | [`privacy.py`](server/app/pipeline/privacy.py) | `test_every_published_source_text_column_is_checked` in [`test_leak_check.py`](server/tests/test_leak_check.py) |
| A failed run keeps the old data | [`pipeline.py`](server/app/pipeline/pipeline.py) | `test_leak_stops_the_run_and_the_old_data_stays` in [`test_pipeline.py`](server/tests/test_pipeline.py). It covers a leak; other failures have no test |
| Counts under 10 are refused | [`disclosure.py`](server/app/services/disclosure.py) | `test_only_ten_or_more_becomes_a_number` in [`test_api.py`](server/tests/test_api.py) |
| Age and date rules are exact | [`queries.sql`](server/sql/queries.sql) | `test_research_question_edges` in [`test_pipeline.py`](server/tests/test_pipeline.py) |
| The API can't change data | [`setup.sql`](server/sql/setup.sql), [`database.py`](server/app/core/database.py) | `test_api_user_is_blocked` in [`test_pipeline.py`](server/tests/test_pipeline.py) |

## Trade-offs
| Choice | Gain | Cost | Change it when |
|---|---|---|---|
| PostgreSQL only, for cleaning and serving | One store to run, secure and explain | A full load takes about a minute | Loads become too slow or too frequent |
| Each run rebuilds everything in one transaction | Readers see the old dataset or the new one, never a mix | Needs room for both while it runs | Data arrives in small daily updates |
| Small lookup tables for counts | Count queries took at most 4.3 ms in the database on the challenge data | Rebuilt on every publish | Questions need filters the tables don't hold |
| Remove a result instead of guessing its unit | No invented results | Some real results are left out | A clinician confirms a safe conversion |
| Refuse small counts, without login or query history | Simple to use and review | Several allowed counts could be compared | Before any use with real patients |

See [`BACKEND_DECISIONS.md`](BACKEND_DECISIONS.md) and [`frontend/ARCHITECTURE.md`](frontend/ARCHITECTURE.md) for the rest.

## Limits
- Several allowed counts could be compared to learn about one person. [`ONE_PAGE.md`](ONE_PAGE.md) says what I would add.
- The leak check finds exact text only. A misspelt name or a first name alone would pass.
- `crosscheck.py` covers only the research question, not every count.
- Someone who already knows a person's diagnoses and dates might still recognise them in the stored data.

## Set up and run
You need Python 3.11+, PostgreSQL 16+ and Node 22+. On Windows, use Git Bash.

**1. Install the backend.**
```bash
cd server
python -m venv .venv
source .venv/bin/activate          # Windows: source .venv/Scripts/activate
pip install -r requirements.txt
```

**2. Create the databases and users.** Each command asks for your PostgreSQL admin password. The last two then ask
for that user's new password, twice.
```bash
psql -h localhost -U postgres -f sql/setup.sql
psql -h localhost -U postgres -c '\password pipeline_writer'
psql -h localhost -U postgres -c '\password api_reader'
```
- **Linux with no admin password:** run `sudo -u postgres psql < sql/setup.sql`, then `sudo -u postgres psql` and type
  each `\password` command.
- **Homebrew on macOS:** use `psql postgres` in place of `psql -h localhost -U postgres`.
- **Docker or another port:** add `-p PORT` to each command, and use the same port in `.env`.

**3. Fill in the settings.** Put both passwords and a `PSEUDONYM_KEY` in `.env`. The file shows how to make a key.
```bash
cp .env.example .env
set -a; source .env; set +a        # after editing .env, and again in each new terminal
```

**4. Load the invented sample and start the backend.**
```bash
python make_sample.py sample-data
python run.py --data sample-data --sample
uvicorn app.main:app --port 8000   # http://localhost:8000/docs
```
For the challenge data, use `python run.py --data /path/to/csv-folder`. Each run replaces the published dataset.

**5. Start the frontend in a second terminal.**
```bash
cd frontend
npm install
npm run dev                        # http://localhost:3000
```

**Check it** from `server/`. `break_it.py` and the tests share the `hamsons_test` database, so run one at a time.
```bash
python crosscheck.py sample-data   # the same answer, calculated separately
python break_it.py                 # bad inputs and how each was handled
python -m pytest                   # backend tests
ruff check .                       # style
```
The frontend tests are listed in [`frontend/ARCHITECTURE.md`](frontend/ARCHITECTURE.md#tests).

## Project map
| Path | Job |
|---|---|
| `server/app/pipeline/`, `server/sql/` | Load, check, clean, protect and publish the data |
| `server/app/api/`, `services/`, `repositories/` | Routes, decisions such as refusals, and the API's SQL |
| `contract/openapi.json` | The API contract, written by `python scripts/export_openapi.py` in `server/` |
| `frontend/app/`, `frontend/lib/` | Pages (home, explore, quality, method), API client and answer receipt |

<details>
<summary>Settings</summary>

| Variable | Used by | Purpose |
|---|---|---|
| `DATABASE_URL` | API | Read-only database address |
| `PIPELINE_DATABASE_URL` | Pipeline only | Database address that can publish |
| `PSEUDONYM_KEY` | Pipeline only | Secret for made-up IDs and date shifts. Changing it changes them all |
| `TEST_PIPELINE_DATABASE_URL`, `TEST_DATABASE_URL` | Tests and `break_it.py` | The same two users on `hamsons_test` |
| `ALLOWED_ORIGINS` | API | Exact website addresses allowed to call it directly |
| `LOG_LEVEL` | API | How much to log |
| `API_URL` | Frontend server | Backend address without `/api/v1`. Default: `http://localhost:8000` |

Never commit `.env`.

</details>

<details>
<summary>Deployment on AWS and Vercel</summary>

| Part | Runs on | Status |
|---|---|---|
| Database | AWS RDS, PostgreSQL 18.3, `db.t4g.micro`, Stockholm (`eu-north-1`) | Live, with the challenge data |
| API | AWS Elastic Beanstalk, Python 3.11, one `t3.micro` server | [Live](http://the-hamsons-api.eu-north-1.elasticbeanstalk.com/docs) |
| Frontend | Vercel | [Live](https://the-hamsons.vercel.app) |

The live site uses the challenge data so judges can query it. The patients are synthetic, and the API returns only
summaries and counts of 10 or more. The CSV files and `PSEUDONYM_KEY` are not on AWS. To repeat it, set a budget alert,
then:

1. **Create the database (RDS):** PostgreSQL 16 or newer, with public access on and no initial database name. Allow port
   5432 only from your own IP address.
2. **Load the data** from `server/`. Run the setup commands above with `-h RDS-ADDRESS -d postgres`. Copy `.env.example`
   to `.env.aws`, delete the two `TEST_` lines, and end both addresses with `@RDS-ADDRESS:5432/hamsons?sslmode=require`.
   ```bash
   set -a; source .env.aws; set +a
   python run.py --data /path/to/csv-folder
   ```
   This is much slower than on a laptop, because the database is small. If it fails, nothing is published.
3. **Create the API (Elastic Beanstalk):** from the main folder, pack the committed files, so no settings or patient
   data are included.
   ```bash
   git archive --format=zip -o hamsons-api.zip HEAD:server
   ```
   Upload the zip to a single-instance Python 3.11 environment. Set `PORT=8000`, `LOG_LEVEL=INFO` and `DATABASE_URL`
   (the `api_reader` address). Never put `PSEUDONYM_KEY` or `PIPELINE_DATABASE_URL` there.
4. **Connect them:** in the database's security group, also allow port 5432 from the API's security group. Then
   `/api/v1/meta` should show `"is_sample":false`.
5. **Create the frontend (Vercel):** set the root folder to `frontend` and `API_URL` to `http://API-ADDRESS`.

The API uses plain HTTP. That is acceptable for synthetic data, but not for real patients. Pushing to GitHub does not
update the API; upload a new zip. When the API changes, deploy it first, then regenerate the types and deploy the frontend.

</details>

## Data
Coherent Data Set, MITRE, CC BY 4.0. All patients are synthetic. The data is not included here.
