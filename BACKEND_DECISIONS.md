# Backend decisions

Why the backend is built this way, and what each choice costs.

| Decision | Why | Cost |
|---|---|---|
| PostgreSQL only, for cleaning and serving | One store to run, secure and explain; SQL does the heavy work next to the data | A full load takes about a minute |
| Python removes identities before `COPY` | The key and the original ID columns never reach the database | Python handles every row once |
| Load everything as text into `TEMP` tables | A bad value becomes a logged reject, never a crash | Values are converted in a second step |
| One transaction, then rename the schema | Readers see the old dataset or the new one, never a mix | Needs room for both while it runs |
| Two database users | `api_reader` can't change data or read `rejects`, even if the API has a bug | Two passwords to manage |
| Plain SQL, no ORM | The queries are the product, and reviewers can read them | Shapes are mapped by hand |
| Small lookup tables per patient and code | Counts read a few hundred short rows instead of 1.4 million results | Rebuilt on every publish |
| `disclosure.py` alone turns counts into answers | One short file to check for the rule that matters most | Every new count must go through it |
| Refusals are HTTP 200 | A refusal is a correct answer, not a failure | Clients must check `status` |
| Normal `def` routes and a pool of four connections | Simple, and enough for queries of a few milliseconds | Heavy traffic would need a larger pool |
| The contract is generated, and tests compare it with `API_CONTRACT.md` | Code, contract and document can't drift apart | FastAPI and Pydantic versions are pinned, because they shape the file |

## Behaviour worth knowing
- **Swaps:** each request reads with one SQL statement. If a query meets the moment of the swap, it is tried once more
  and sees the new dataset.
- **Catalog:** kept in memory with its `dataset_id`. Each request checks the ID, so a new dataset shows up at once.
- **Outages:** the API starts and `/health` answers without PostgreSQL. Other data routes return
  `database_unavailable` after about three seconds and recover by themselves.
- **Wrong method:** the contract has no code for it, so it returns `not_found`.
- **Logs:** request ID, route, status and time. An unexpected error logs only its type, because a database message can
  quote a value.
- **Drug-name corrections:** applied to the source text before the name rules, so each run can count patients with and
  without them. If a count or a change is under 10, the report gives no numbers for that drug.
- **`text_columns_checked_for_leaks`:** counts the columns actually searched, currently 7. The 17 in `API_CONTRACT.md`
  is only an example.

## Speed at full size
Measured on the full dataset (3,539 patients, 1,464,480 lab results) with PostgreSQL 16.2 on an 8-core laptop, using
`EXPLAIN (ANALYZE, BUFFERS)`. Database time includes planning. The target was under 100 ms.

| Query | Tried | Database median | Database slowest | HTTP slowest |
|---|---|---|---|---|
| One diagnosis | All 133 | 0.1 ms | 1.0 ms | 4.8 ms |
| One drug | All 105 | 0.1 ms | 1.4 ms | 4.0 ms |
| One lab test | All 107 | 0.5 ms | 3.2 ms | 6.2 ms |
| All three together | 133 combinations | 1.0 ms | 4.3 ms | 7.1 ms |
| Research question | Once | 8.3 ms | 8.3 ms | Not measured |

No index was added, because nothing was slow enough to need one. While the full dataset was republished under a running
API, all 4,028 requests succeeded and the slowest took 23 ms.
