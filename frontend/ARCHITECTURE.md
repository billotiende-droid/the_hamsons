# Frontend architecture

How data moves through The Hamsons frontend, and why it is built this way.

**In short:** the URL holds the question. The Next.js server reads it, asks the backend, and renders a count or a
refusal. The browser's main job is to change the URL. All figures come from the backend; nothing is mocked.

**Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Vitest, Playwright.

## Folders
| Folder | Job |
|---|---|
| `app/` | Pages: home, explore, quality and method |
| `components/` | What the user sees. `components/explore/` holds the question builder and result |
| `lib/explore/` | Question logic: read, describe, suggest. No network calls |
| `lib/receipt.ts` | Writes the answer receipt that is shown, copied and printed |
| `lib/api/` | The only way to the backend: loader, client and generated types |
| `tests/` | `unit/` runs alone; `e2e/` needs the backend running |

## Asking a question
Example: `/explore?c=44054006&d=metformin&lab=4548-4:gt:5.7`

1. `app/explore/page.tsx` loads the catalog, then `parseExploreQuery()` reads the URL and drops anything not in it.
2. `toCohortRequest()` builds the request. With no filters there is nothing to ask, so no request is sent.
3. `loadFromApi()` calls the backend and returns the answer, or a problem the page can explain.
4. `ExploreWorkspace` shows the builder and result. Changing a filter changes the URL and starts again.

## Answer receipt
A dropdown in the result card, closed at first. Printing with it open prints only the receipt.

`loadAnswer()` reads the dataset ID, asks the question, then checks the ID again. If a new dataset was published in
between, it starts over, so an answer and its receipt always describe the same dataset. `lib/receipt.ts` then turns the
question that was sent into finished text on the server. Later edits can't change it, and a refusal reads the same
whatever the withheld number was. Its counting rules are fixed text: update them if the backend's rules change.

## Pages
| Page | Backend routes |
|---|---|
| `/` | `/meta`, `/catalog`, `/research-question`, `/quality/report` |
| `/explore` | `/meta`, `/catalog`, `/cohorts/count`, `/quality/report` |
| `/quality` | `/meta`, `/quality/report`, `/quality/bad-input-tests` |
| `/method` | None. It is fixed text, so update it when a cleaning or privacy rule changes |

## Choices and costs
| Choice | Why | Cost |
|---|---|---|
| The question lives in the URL | Results can be shared and reloaded | Questions appear in browser history |
| The server calls the backend, not the browser | The backend's address stays private and CORS isn't needed | Each change waits for the server |
| Nothing is cached | A newly published dataset shows at once | Every page view asks the backend |
| Types come from `../contract/openapi.json` | A contract change shows up as a type error | Answers aren't checked again at run time |
| A typed lab value is sent when typing ends | 5.7 doesn't first ask about 5 | The user must press Enter or leave the box |
| Suggestions use the research question's codes only if the catalog has them | No link leads to a missing choice | Other lab tests start at "above 0", because the API gives no normal range |

## Settings
| Variable | Purpose |
|---|---|
| `API_URL` | Backend address without `/api/v1`. Default: `http://localhost:8000`. Read while running, not at build time |
| `NEXT_PUBLIC_SITE_URL` | Public address of the site, for metadata |

## When the API changes
Run `python scripts/export_openapi.py` in `server/`, then `npm run api:types` here, and fix any type errors.

## Tests
```bash
npm test            # unit tests
npm run typecheck
npm run lint
npm run test:e2e    # needs the backend on port 8000, with a published dataset
```
