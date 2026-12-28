# AI log

How AI was used to build The Hamsons, what I decided myself, and how the work was checked.

## Tools
| Tool | Used for |
|---|---|
| v0, with the thisisdigital prompt kit | Design and first version of the Next.js frontend |
| Claude | Ideas, including the leak check |
| Junior Software Engineer| I decided on answer receipt as "Someone in my family has diabetes, and I've built a first-aid triage agent. Both taught me that a health answer isn't enough; you need to know where it came from. So every answer in The Hamsons has a receipt, and no answer can point to one patient" |
| Claude Code | Backend API, pipeline fixes, connecting the frontend, tests, documents and commits |

I am the indie developer on this project. The direction and decisions were mine, and I set the rules in written prompts:
PostgreSQL only, counts only, refuse anything under 10, and never change a cleaning rule without a failing test first.

## What Claude did on the backend
Claude Code started from an existing pipeline, cleaning SQL and 19 tests. It kept that code and built the API around it.
Later, on my instructions, it corrected some rules on drug names and units of measurement.

| Requirement | What the backend does | Claude Code's part |
|---|---|---|
| **1. Ingestion** | Loads all four files into PostgreSQL. Every removed row is saved with its file, row number and reason | Added the unit-mismatch and drug-correction reports |
| **2. Normalization** | One date format, generic drug names and one unit per lab test. Handles repeats, blanks and unknown patients | Fixed seven drug names and the kidney-unit rule |
| **3. Privacy** | Replaces patient and visit IDs with stable made-up IDs, leaves out names, addresses and other ID numbers, and shifts dates. A leak check runs before publishing | Tested the leak check, and gave the API a database user that can only read |
| **4. Query API** | Counts patients by diagnosis, drug or lab value. Every count under 10, including zero, gets the same refusal | Built the FastAPI service, its contract and its tests |
| **Break your own pipeline** | Ten bad inputs, plus a check that the bad rows don't change the answer | Wrote `break_it.py` |

The cleaning rules, and the written answer on several queries that together reveal one person, are in `ONE_PAGE.md`.

Rows in the challenge data:

| File | Read | Removed | Why |
|---|---|---|---|
| Patients | 3,539 | 0 | |
| Conditions | 35,874 | 0 | |
| Medications | 371,210 | 0 | |
| Observations | 1,480,409 | 15,899 | 14,640 unit mismatches, 1,249 repeated rows, 10 unknown units |

## Problems found in the challenge data
**Drug names.** The first rules got seven names wrong. For example, "Abuse-Deterrent 12 HR Oxycodone…" was not counted
as oxycodone, and "Acetaminophen/Hydrocodone" was not split into two drugs. The fix corrected 485 prescriptions:

| Drug | Patients before | Patients after |
|---|---|---|
| Oxycodone | 386 | 402 |
| Hydrocodone | 279 | 313 |

All seven names are now tests, so the faults can't come back unnoticed.

**Kidney units.** One kidney test (LOINC 33914-3) appears in both mL/min and mL/min/1.73 m². The second is adjusted for
body size and the first is not, so they can't be mixed. I chose to leave out the 14,640 mL/min results and record the
reason, instead of assuming a conversion.

**Units that only looked unknown.** The reject log showed 40 rows removed as "unknown unit". Thirty were liver enzyme
results in [iU]/L, another spelling of U/L, so they are now kept. Claude first suggested multiplying the other ten,
globulin in g/dL, by ten to match g/L. The values showed that was wrong: both labels hold numbers of the same size, so
one label must be a mistake in the source. Those ten stay out, and a test stops them being converted.

## What Claude did on the frontend
- Replaced the made-up data in the v0 version with the real backend.
- Matched the filters and the Quality and Method pages to what the backend really does.
- Built the answer receipt I specified, with copy and print buttons.

## What I changed or rejected
| AI suggestion | My decision | Why |
|---|---|---|
| Store and clean the data with DuckDB | Rejected; used PostgreSQL throughout | I know PostgreSQL better and can explain it |
| Run everything with Docker | Paused; only my local PostgreSQL runs in Docker | Fast backend and database prototyping. Docker would take too many resources for a hackathon project, and I can host the app on Railway |
| Use the first generated dashboard | Replaced with my v0 design in Next.js | I went with a v0 design for the UI—it matched the look I wanted and followed the layout constraints I specified. |
| Show the full answer receipt under every result | Changed to a dropdown that starts closed | It filled too much of the page |

## Ideas that came from AI
Claude suggested the leak check, based on tools that block code containing passwords, and the answer receipt, based on
how research explains its methods. The decision to include both
was mine, and both were tested.

## How the work was checked
Results from 28 December 2026:

| Check | Result |
|---|---|
| Research question on the challenge data | 66 patients from the pipeline, and 66 from `crosscheck.py`, which calculates it separately |
| Backend tests | 141 passed |
| Frontend unit tests | 52 passed |
| Frontend browser tests, using the real backend and challenge data | 20 passed |
| Bad inputs (`break_it.py`, invented sample data) | 11 of 11 checks passed |

What happened to each bad input:

| Bad input | Response |
|---|---|
| HbA1c of 53 labelled as % | Row removed: implausible value |
| Unit with no rule (g/L) | Row removed: unknown unit |
| 30 February | Row removed: impossible date |
| Test dated before birth | Row removed: date before birth |
| Unknown patient | Row removed: unknown patient |
| Blank result | Row removed: missing value |
| Row with too few cells | Row removed: malformed row |
| Patient name hidden in a description | Leak check stopped the run; nothing was published |
| Query narrowed to fewer than 10 patients | Refused, without the number |
| Query with a patient ID | Rejected as invalid (HTTP 422) |

The browser tests check the receipt for an answer, a refusal and a filter change.

## Limits
- The AI-written tests cover the cases we thought of. `crosscheck.py` is the only separate calculation, and it covers
  only the research question.
- The leak check finds exact text. A misspelt name or a first name alone would pass.
