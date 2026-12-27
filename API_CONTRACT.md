# API contract requirements

The readable version of `contract/openapi.json` for The Hamsons. Give it to the IDE with **both** prompts, so the
backend builds these shapes and the frontend expects them.

**This file does not replace `contract/openapi.json`.** FastAPI generates that file, and the frontend's types come
from it. If the two differ, stop and report the difference. Never write the JSON file by hand.

## Rules
- Every path starts with `/api/v1`. All bodies are JSON with `snake_case` names.
- No response may contain a patient ID, a patient row or a patient count under 10.
- Numbers in the examples come from invented sample data. Never hard-code them.

## Routes
| Method and path | `operation_id` | Returns |
|---|---|---|
| `GET /health` | `get_health` | `Health` |
| `GET /meta` | `get_meta` | `Meta` |
| `GET /research-question` | `get_research_question` | `ResearchAnswer` |
| `POST /cohorts/count` | `count_cohort` | `CountResult` |
| `GET /catalog` | `get_catalog` | `Catalog` |
| `GET /quality/report` | `get_quality_report` | `QualityReport` |
| `GET /quality/bad-input-tests` | `get_bad_input_tests` | list of `BadInputTest` |

## Shapes

### Health
```json
{
  "status": "ok"
}
```

### Meta
```json
{
  "api_version": "1.0.0",
  "dataset_id": "5e0c7a52-8a55-4d0e-9d0b-6f1a3c2b7e10",
  "published_at": "2026-12-27T16:30:00Z",
  "is_sample": true,
  "minimum_count": 10
}
```
`dataset_id` changes each time a dataset is published. `published_at` is in UTC.

### CountResult
One of two shapes, told apart by `status`. Both are HTTP 200.
```json
{
  "status": "ok",
  "patients": 152
}
```
```json
{
  "status": "refused",
  "reason": "Fewer than 10 patients match."
}
```
A refusal never includes `patients`.

### ResearchAnswer
```json
{
  "question": "How many patients aged 18 or over when they started metformin, with type 2 diabetes, had at least one HbA1c above 5.7% after their first metformin date?",
  "result": {
    "status": "ok",
    "patients": 72
  }
}
```
`result` is a `CountResult`, so it can be refused.

### CohortRequest (body of `POST /cohorts/count`)
```json
{
  "diagnosis": "44054006",
  "drug": "metformin",
  "lab": "4548-4",
  "operator": ">",
  "value": 5.7
}
```

| Field | Type | Rule |
|---|---|---|
| `diagnosis` | string or null | SNOMED code, up to 40 characters |
| `drug` | string or null | Generic name, up to 200 characters; also finds combination drugs |
| `lab` | string or null | LOINC code, up to 40 characters |
| `operator` | `>`, `>=`, `<`, `<=` or null | Required with `lab` |
| `value` | finite number or null | Required with `lab`; uses the unit shown in the catalog |

Send at least one of `diagnosis`, `drug` or `lab`. `lab`, `operator` and `value` go together. Any other field returns 422.

### Catalog
Shortened to one item per list. Choices held by fewer than 10 patients are left out.
```json
{
  "diagnoses": [
    {
      "code": "44054006",
      "label": "Diabetes"
    }
  ],
  "drugs": [
    {
      "code": "acetaminophen",
      "label": "acetaminophen"
    }
  ],
  "labs": [
    {
      "code": "4548-4",
      "label": "Hemoglobin A1c/Hemoglobin.total in Blood (%)"
    }
  ]
}
```

### QualityReport
Shortened to one of the four files: `patients`, `conditions`, `medications`, `observations`.
```json
{
  "files": {
    "observations": {
      "read": 1036,
      "kept": 996,
      "rejected": {
        "repeated_row": 40
      },
      "changed": {
        "timestamp_cut_to_date": 996,
        "converted_to_standard_unit": 56,
        "free_text_result_withheld": 400
      }
    }
  },
  "dates_shifted": true,
  "text_columns_checked_for_leaks": 17,
  "run_seconds": 1.4
}
```
`read` always equals `kept` plus all `rejected` values. These are row counts, not patient counts. Rule names in
`rejected` and `changed` can vary between datasets, so display whatever arrives.

### BadInputTest
```json
{
  "attack": "Wrong unit label: 53 written as %",
  "response": "Row rejected as implausible_value",
  "passed": true
}
```

## Errors
Every error has this shape:
```json
{
  "code": "validation_error",
  "message": "A lab filter needs a test, an operator and a value."
}
```

| HTTP status | `code` | When |
|---|---|---|
| 404 | `not_found` | Unknown path, or bad-input tests have not been run |
| 422 | `validation_error` | Missing, wrong or unknown field |
| 500 | `internal_error` | Unexpected failure; no details shown |
| 503 | `no_dataset` | Nothing has been published yet |
| 503 | `database_unavailable` | PostgreSQL can't be reached |

## Changed from the version in the zip
| Zip | New |
|---|---|
| `/health` returns `{"ok": true}` | `/api/v1/health` returns `{"status": "ok"}` |
| `/research-question` returns the count only | Adds the question; the count is inside `result` |
| `/count` | `/api/v1/cohorts/count` |
| `/catalog` | `/api/v1/catalog` |
| `/report` | `/api/v1/quality/report`, with `run_seconds` added |
| `/bad-input-tests` | `/api/v1/quality/bad-input-tests` |
| Not available | `/api/v1/meta` |
| Errors use `detail` | Errors use `code` and `message` |
