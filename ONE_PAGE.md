# Design, limits and choices

**Flow:** CSV → identities removed in Python → temporary text tables → checks → clean tables → leak check → publish →
counts only. It is one PostgreSQL transaction, so a failure at any step leaves the old dataset in place.

## Rules
| Case | Decision | Why |
|---|---|---|
| Dates and timestamps | Keep the calendar date as written | Converting time zones could move a test to another day |
| Exact repeated rows | Keep the first | A repeat adds no information |
| Same patient ID, different birth dates | Remove all of them | Age can't be trusted |
| Blank stop date | Keep | It can mean "still ongoing" |
| Blank patient, date, code, drug or result | Remove | The row can't answer a question |
| Unknown patient | Remove | Age and identity can't be checked |
| HbA1c in mmol/mol | Convert to % | One unit per test |
| Liver enzymes in [iU]/L | Treat as U/L | Two spellings of the same unit |
| Unknown unit, or HbA1c outside 2–25% | Remove | Guessing a unit would invent a result |
| Kidney filtration (LOINC 33914-3) in mL/min | Remove as `unit_mismatch` | It isn't adjusted for body surface area like mL/min/1.73 m², and we don't assume that adjustment |
| Tests with no conversion rule | Keep the most common unit | Different units must not be mixed |
| Text results | Keep the row, withhold the text | Free text can contain identifying details |

On the full dataset, 10 globulin results in g/dL are also removed. The other 12,773 are labelled g/L but have values of
the same size, so one label is wrong and converting would invent results.

On the full dataset, 14,640 kidney results are removed this way. Offering them as a separate mL/min series would need its
own cohort and its own under-10 check.

Every row is either kept or listed in `rejects` with a reason. The run stops if the totals don't add up.
`GET /api/v1/quality/report` gives the number of rows each rule affected.

## Privacy
- Patient and visit IDs become keyed made-up IDs (HMAC-SHA256). Names, addresses, birth dates and other ID numbers are
  not published; the made-up patient ID stands in for all of them.
- Age at each event is stored instead of birth date, with 90 meaning "90 or over".
- All of a patient's dates move by the same 1–365 days. Age is calculated first, so the answer can't change.
- Counts under 10, including zero, all get the same refusal.

## Several queries that together reveal one person
Someone could ask for a group of 50, then the same group minus one person. Refusing small counts doesn't stop that. We
would (1) require a login and log every query, (2) refuse a query whose group differs from an earlier one by fewer than
10 patients, (3) round or add noise to counts, with a limited budget per researcher, and (4) review unusual patterns.
Checks must cover groups of users too, because people can share answers. This is not built.

## Our own feature: a leak check before publishing
The pipeline searches every published column of source text for original IDs, addresses and full names. One match stops
the run and nothing is published. The idea comes from tools that block code containing passwords.

## Limits
- Not true anonymity: someone who knows a person's diagnoses and dates might still recognise them.
- The leak check looks for exact text of six characters or more. A misspelt name, a first name alone or a very short
  full name would pass.
- Drug names use text rules, a short brand list and seven corrections found on the full dataset, not the full RxNorm
  database. The corrections added 16 patients to oxycodone and 34 to hydrocodone. Two rare brands, Estrostep Fe and
  Pulmozyme, are still listed by brand; each has fewer than 10 patients, so neither is offered as a choice.
- Near-duplicate rows that differ in any field are kept.
- Not built: login, query history, noise, incremental loading.
