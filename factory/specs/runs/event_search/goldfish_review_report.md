# Goldfish Annotated Review Report

**Status:** resolved
**Target:** `docs/designs/event_search.md` (`1..359`)

## Prioritized Findings & AI Suggestions

### 1. Align `Promise.all` vs. `Promise.allSettled` Across Problem, Goals, and Architecture [`egm-comprehension`, `egm-zoom-out`, `egm-design`, `egm-style`] - Severity: Major
*   **Affected Scope:** [Lines 24-30](docs/designs/event_search.md#L24-L30) (`## The Problem`, `## Goals`)
*   **Discrepancy Description:** Lines 24 and 30 state that `src/Events_summary.js` fetches S3 event folders and DynamoDB metadata concurrently via `Promise.all`, which rejects immediately if either request fails. However, the Technical Plan (`Lines 102, 178-184`), Alternative B (`Line 230`), and Detailed Implementation Plan (`Lines 311, 315`) specify `Promise.allSettled` so that if `getEvents.py` (DynamoDB) rejects while `nlpQueryPageLoad.py` (S3) succeeds, the page degrades gracefully to displaying and searching raw S3 folder names.
*   **Rationale:** Using `Promise.all` would discard a valid S3 folder response whenever the DynamoDB metadata call fails, contradicting the graceful degradation requirement in the Technical Plan.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Aligning Lines 24 and 30 to `Promise.allSettled` eliminates the contradiction across the problem statement, goals, and technical plan.
*   ***Proposed Edit:***
    *   Location: `Lines 24, 30` (`## The Problem`, `## Goals`)
    *   Change: Replace `Promise.all` with `Promise.allSettled` in both sentences and note in Goal 3 that `Events_summary.js` falls back to raw S3 folder names if the DynamoDB metadata request fails.

### 2. Document the `Create_event.js` Contract Guaranteeing `active == 'N'` Is Only Sent on Creation [`egm-comprehension`] - Severity: Major
*   **Affected Scope:** [Lines 156-168](docs/designs/event_search.md#L156-L168) (`#### Write Path Isolation (lambda_backend/save_event/saveEvent.py)`)
*   **Discrepancy Description:** The design states that `saveEvent.py` distinguishes event creation (`is_creation = True`, setting `created_at = if_not_exists(created_at, :ca)`) from activation/deactivation solely by checking `active == 'N'` vs. `active == 'Y'`. Without explaining how `src/Create_event.js` calls `saveEvent.py`, a reader does not know that new events are always created with `active = 'N'`, that the UI never sends a standalone `PUT` with `active = 'N'` to deactivate an existing event, and that deactivation only happens as a backend side-effect when a different event is activated with `active = 'Y'`.
*   **Rationale:** A document must be self-contained for a reader who has not read `src/Create_event.js`.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Explaining the `Create_event.js` request contract in `#### Write Path Isolation` makes clear why `active == 'N'` is guaranteed to represent event creation rather than manual deactivation of a legacy event.
*   ***Proposed Edit:***
    *   Location: `Lines 156-168` (`#### Write Path Isolation (lambda_backend/save_event/saveEvent.py)`)
    *   Change: Add an introductory sentence explaining that in `src/Create_event.js`, `handleSaveNewEvent` always sends `active: 'N'` when creating a new event, whereas `handleSetActive` only ever sends `active: 'Y'` to promote an existing event (the UI provides no standalone deactivation action; deactivation occurs solely inside `saveEvent.py` as a side-effect of activating another event).

### 3. Define Legacy/Sibling S3 Prefixes (`'archive'`, `'vanilla'`, `YYYYMMDD`) and Two-Step Drill-Down Context [`egm-comprehension`] - Severity: Major
*   **Affected Scope:** [Lines 9-25](docs/designs/event_search.md#L9-L25) (`## Overview`, `## The Problem`)
*   **Discrepancy Description:** The document requires filtering out `'archive'`, `'vanilla'`, and 8-digit `YYYYMMDD` folders from `Subfolders` without explaining what those sibling folders represent in the S3 bucket or why `'archive'` is filtered in both `nlpQueryPageLoad.py` and `isValidEventFolder()`. In addition, the architecture diagram and implementation plan reference `handleTileClick1`, `selectedTile2`, `dateFolders`, and `nlpEventsPageLoad.py` without introducing the two-step drill-down on `/Events_summary`.
*   **Rationale:** A reader new to the project needs brief context on the existing S3 bucket layout and the two-step event-to-month selection flow on `/Events_summary`.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Adding concise context in `## Overview` resolves both comprehension gaps without adding architectural complexity.
*   ***Proposed Edit:***
    *   Location: `Lines 9-14` (`## Overview`)
    *   Change: Expand `## Overview` by two sentences explaining that (1) customer feedback is submitted through a companion survey app that writes outputs asynchronously to S3 under `transcribe-output/{business_name}/events/{event_name}/{YYYYMM}/` (alongside legacy non-event sibling prefixes `'archive'` for archived files, `'vanilla'` for general non-event feedback, and 8-digit `YYYYMMDD` daily folders), and (2) `/Events_summary` uses a two-step drill-down where clicking an event button (`handleTileClick1`) calls `nlpEventsPageLoad.py` to list `YYYYMM` monthly `dateFolders`, and clicking a month button (`handleTileClick2` / `selectedTile2`) fetches the LLM summary and recommendations.

### 4. Specify Module-Level Env Setup, `importlib` Loading for `nlp-query-pageload`, and Target Mocking in `test_event_lambdas.py` [`egm-codebase-details`, `egm-implementation-readiness`] - Severity: Major
*   **Affected Scope:** [Lines 333-343](docs/designs/event_search.md#L333-L343) (`#### 7. ../../lambda_backend/test_event_lambdas.py (Create)`)
*   **Discrepancy Description:** `saveEvent.py` (lines 8–13) and `nlpQueryPageLoad.py` (lines 6–7) read `os.environ['table_name']` / `os.environ['bucket_name']` and initialize `boto3` clients (`table` and `s3`) at module import time, and `nlp-query-pageload` has a hyphenated directory name that cannot be imported via a standard dotted Python `import`.
*   **Rationale:** Patching `boto3` only inside test methods will fail at module import time with `KeyError` or `botocore.exceptions.NoRegionError`, and will not intercept calls on the pre-bound `saveEvent.table` and `nlpQueryPageLoad.s3` module globals.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Specifying pre-import `os.environ.setdefault(...)`, `importlib.util.spec_from_file_location`, and module-global mocking (`saveEvent.table`, `nlpQueryPageLoad.s3`, `getEvents.boto3.resource`) makes `test_event_lambdas.py` directly executable without trial-and-error.
*   ***Proposed Edit:***
    *   Location: `Lines 333-343` (`#### 7. lambda_backend/test_event_lambdas.py (Create)`)
    *   Change: Specify setting `os.environ.setdefault('table_name', 'test-events-table')`, `os.environ.setdefault('bucket_name', 'test-bucket')`, and `os.environ.setdefault('AWS_DEFAULT_REGION', 'us-west-2')` before importing the Lambda modules, loading `saveEvent.py`, `getEvents.py`, and `nlpQueryPageLoad.py` via `importlib.util.spec_from_file_location` under `unittest.mock.patch('boto3.resource')` and `unittest.mock.patch('boto3.client')`, and patching `saveEvent.table`, `nlpQueryPageLoad.s3`, and `getEvents.boto3.resource` in the test cases.

### 5. Partition `## Detailed Implementation Plan` into Incremental Phases with Verification Checkpoints [`egm-implementation-readiness`] - Severity: Major
*   **Affected Scope:** [Lines 258-343](docs/designs/event_search.md#L258-L343) (`## Detailed Implementation Plan`)
*   **Discrepancy Description:** The 7 target files are listed in a flat sequence without logical phase groupings or intermediate verification checkpoints required by `implementation-readiness-standard.md` (`## Phasing & Checkpoints`).
*   **Rationale:** Incremental phases ensure each stage of implementation leaves the repository buildable and verified before dependent changes are layered on top.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Grouping the 7 target files into Phase 1 (Backend Lambdas + Python unit tests), Phase 2 (Frontend `eventSearch.js` utility + Jest unit tests), and Phase 3 (`Events_summary.js` UI integration + build verification) adds clear execution checkpoints.
*   ***Proposed Edit:***
    *   Location: `Lines 258-343` (`## Detailed Implementation Plan`)
    *   Change: Organize `### Target Files to Create/Modify` under three phase subheadings (`Phase 1: Backend Lambda Pagination & Timestamp Isolation`, `Phase 2: Frontend Search, Join & Pinning Utility`, `Phase 3: Events_summary.js UI Integration`) with an explicit checkpoint command at the end of each phase.

### 6. Specify Complete State Cleanup (`externalData`, `reviewDate`, `reviewCount`, `summaryLoading`) and Clear Button Props in `src/Events_summary.js` [`egm-codebase-details`, `egm-implementation-readiness`] - Severity: Major
*   **Affected Scope:** [Lines 308-321](docs/designs/event_search.md#L308-L321) (`#### 5. ../../src/Events_summary.js (Modify)`)
*   **Discrepancy Description:** (1) `src/Events_summary.js` declares `externalData` state (line 106) and gates rendering on `{externalData && ...}` (line 374), which must be replaced by `allEvents.length > 0`; (2) `handleTileClick1` omits resetting `setReviewDate('')` and `setReviewCount(null)`, and `handleTileClick2` omits `.finally(() => setSummaryLoading(false))`; and (3) the Clear button markup is not specified.
*   **Rationale:** Under the Zero-Decision Rule, all state transitions, render guards, and UI element props must be explicitly specified.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Specifying removal of `externalData`, resetting `reviewDate` and `reviewCount` on event switch, `.finally()` cleanup in `handleTileClick2`, and an explicit `<Button variant="outlined" onClick={() => setSearchQuery('')}>Clear</Button>` eliminates stale UI state and ambiguity.
*   ***Proposed Edit:***
    *   Location: `Lines 308-321` (`#### 5. src/Events_summary.js (Modify)`)
    *   Change: Explicitly specify removing `externalData` state, gating the search bar and event buttons on `allEvents.length > 0`, resetting `setReviewDate('')` and `setReviewCount(null)` in `handleTileClick1`, adding `.finally(() => setSummaryLoading(false))` in `handleTileClick2`, and rendering `<Button variant="outlined" onClick={() => setSearchQuery('')}>Clear</Button>` next to the search `TextField` when `searchQuery.trim() !== ''`.

### 7. Specify Exact Calendar Round-Trip Check (`isValidEventFolder`) and Tier 4 Sliding-Window / Multi-Token Rules (`scoreEventMatch`) in `src/utils/eventSearch.js` [`egm-implementation-readiness`, `egm-design`] - Severity: Major
*   **Affected Scope:** [Lines 291-307](docs/designs/event_search.md#L291-L307) (`#### 4. ../../src/utils/eventSearch.js (Create)`)
*   **Discrepancy Description:** (1) JavaScript's `new Date(year, month - 1, day)` silently rolls over out-of-range month/day values rather than returning `NaN`, so `isValidEventFolder` must verify round-trip `getFullYear()`, `getMonth()`, and `getDate()` equality; and (2) in `scoreEventMatch` Tier 4, checking only windows of exact length `qt.length` against spaceless `nameLower` misses 1-character deletion typos, and multi-token queries combining an exact/prefix token with a typo token require each token in Tier 4 to match via substring/prefix or bounded edit distance.
*   **Rationale:** Prevents false-positive 8-digit date filtering and false-negative fuzzy matches on deletion typos or multi-word queries.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Specifying exact `getFullYear() / getMonth() / getDate()` equality in `isValidEventFolder` and window lengths `[Math.max(1, qt.length - 1), qt.length, qt.length + 1]` plus substring/prefix inclusion per token in Tier 4 resolves both edge cases cleanly.
*   ***Proposed Edit:***
    *   Location: `Lines 297, 301` (`#### 4. src/utils/eventSearch.js (Create)`)
    *   Change: Update `isValidEventFolder` to verify `month >= 1 && month <= 12 && day >= 1 && day <= 31` and `d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day`. Update `scoreEventMatch` Tier 4 so each query token `qt` (`qt.length >= 3`) matches if `friendlyLower.includes(qt) || nameLower.includes(qt)`, OR `boundedLevenshtein(qt, word, maxDist) <= maxDist` for any word in `friendlyTokens`, OR `boundedLevenshtein(qt, win, maxDist) <= maxDist` for any sliding window `win` of length `qt.length - 1`, `qt.length`, or `qt.length + 1` in `nameLower`.

### 8. Keep High-Altitude Architecture (`Lines 188-216`) Free of Inline Code Expressions [`egm-zoom-out`] - Severity: Major
*   **Affected Scope:** [Lines 186-217](docs/designs/event_search.md#L186-L217) (`### 3. Frontend Join, Sorting, Search & Selection Architecture`)
*   **Discrepancy Description:** Lines 188–216 inline concrete JavaScript expressions (`new Date(year, month - 1, day)`, `b.created_at.localeCompare(a.created_at)`, `searchQuery.trim().toLowerCase().replace(/\s+/g, ' ')`, and React state setters `setSelectedTile2(null)`) that duplicate `## Detailed Implementation Plan`.
*   **Rationale:** Under the Zoom-Out Standard (`3. Anti-Weeds (Altitude Control)`), the Technical Plan should describe architectural invariants and component responsibilities, leaving code-level expressions to the Detailed Implementation Plan.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Rewriting Lines 188–216 in terms of architectural contracts and keeping the concrete JavaScript expressions in `## Detailed Implementation Plan` improves readability and eliminates duplication.
*   ***Proposed Edit:***
    *   Location: `Lines 186-217` (`### 3. Frontend Join, Sorting, Search & Selection Architecture`)
    *   Change: Replace inline JavaScript expressions and React setter calls in `Lines 188-216` with plain-English descriptions of the filtering, inner-join, sorting, 4-tier fuzzy scoring, and bounded 5-button + 1-pinned-button invariants.

### 9. Clarify `'tennis-admin'` Cognito Group and Companion Survey App / Sibling Views [`egm-comprehension`] - Severity: Nit
*   **Affected Scope:** [Line 39](docs/designs/event_search.md#L39) (`## Non-Goals`) and [Line 145](docs/designs/event_search.md#L145) (`#### DynamoDB Schema`)
*   **Discrepancy Description:** Line 145 mentions `(excluding 'tennis-admin')` without explaining what `'tennis-admin'` is, and Line 39 mentions `Food_reviews.js` and `App.js` without noting their role as sibling views sharing `nlpQueryPageLoad.py`.
*   **Rationale:** Brief inline descriptions remove institutional-knowledge assumptions.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** One phrase on Line 39 and Line 145 resolves the gap cleanly.
*   ***Proposed Edit:***
    *   Location: `Line 39` (`## Non-Goals`) and `Line 145` (`#### DynamoDB Schema`)
    *   Change: Note on Line 39 that `Food_reviews.js` and `App.js` (court check-ins) are sibling views that also call `nlpQueryPageLoad.py`, and note on Line 145 that `'tennis-admin'` is a cross-tenant administrative Cognito group filtered out when extracting the tenant's `business_name`.

### 10. Document Why `nlpEventsPageLoad.py` Is Excluded in `## Non-Goals` [`egm-zoom-out`] - Severity: Nit
*   **Affected Scope:** [Lines 34-40](docs/designs/event_search.md#L34-L40) (`## Non-Goals`)
*   **Discrepancy Description:** `lambda_backend/nlp-events-pageload/nlpEventsPageLoad.py` lists `YYYYMM` monthly subfolders for a single selected event without pagination, and is not mentioned in `## Non-Goals`.
*   **Rationale:** Explicitly stating why `nlpEventsPageLoad.py` is out of scope prevents scope creep during implementation.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Adding one bullet in `## Non-Goals` clarifies that per-event `YYYYMM` monthly subfolders grow at most by 12 prefixes per year (>80 years to reach S3's 1,000-prefix limit).
*   ***Proposed Edit:***
    *   Location: `Lines 34-40` (`## Non-Goals`)
    *   Change: Add a bullet under `## Non-Goals` stating that modifying `lambda_backend/nlp-events-pageload/nlpEventsPageLoad.py` is out of scope because `YYYYMM` monthly folders under a single event grow by at most 12 prefixes per year.

### 11. Add `Risks & Limits` Bullet Under `## Non-Functional Requirements` [`egm-structural`, `egm-design`] - Severity: Nit
*   **Affected Scope:** [Lines 246-255](docs/designs/event_search.md#L246-L255) (`## Non-Functional Requirements`)
*   **Discrepancy Description:** `feature-spec-standard.md` (`## Risks & Limits`) requires explicit documentation of scalability limits, failure modes, and mitigations under Non-Functional Requirements.
*   **Rationale:** Consolidates the ~10,000-event scale bound and `Promise.allSettled` S3-only fallback into `## Non-Functional Requirements`.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Adding a `Risks & Limits` bullet under `## Non-Functional Requirements` satisfies the structural template without adding new mechanisms.
*   ***Proposed Edit:***
    *   Location: `Lines 246-255` (`## Non-Functional Requirements`)
    *   Change: Add a `Risks & Limits` bullet documenting the ~10,000-event tenant scale bound (within AWS Lambda's 6 MB payload ceiling and API Gateway's 29-second timeout) and the `Promise.allSettled` fallback to raw S3 folder names if `getEvents.py` fails.

### 12. Initialize `items = []` Before `try:` in `getEvents.py` [`egm-codebase-details`] - Severity: Nit
*   **Affected Scope:** [Lines 277-283](docs/designs/event_search.md#L277-L283) (`#### 2. ../../lambda_backend/get_events/getEvents.py (Modify)`)
*   **Discrepancy Description:** In `getEvents.py`, `items` is currently assigned only inside the `try:` block while `json.dumps(items)` runs after `except Exception as e:`.
*   **Rationale:** Initializing `items = []` before `try:` prevents `UnboundLocalError` if the first `table.query` call raises an exception.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Explicitly stating `items = []` initialization before `try:` prevents a latent crash path.
*   ***Proposed Edit:***
    *   Location: `Line 282` (`#### 2. lambda_backend/get_events/getEvents.py (Modify)`)
    *   Change: Specify initializing `items = []` before the `try:` block prior to entering the `while True` pagination loop.

### 13. Normalize Target File Headings to Repository-Relative Paths & Calibrate Verification Label [`egm-style`, `egm-implementation-readiness`] - Severity: Nit
*   **Affected Scope:** [Lines 260-353](docs/designs/event_search.md#L260-L353) (`## Detailed Implementation Plan`)
*   **Discrepancy Description:** Target file headings use `../../` prefixes while the Verification Plan mixes `/Users/syedjaffry/src/nlp_query_app`, `./src/App.test.js`, and repo-relative paths, and labels unit-level CUJ checks as `E2E/Integration`.
*   **Rationale:** `implementation-readiness-standard.md` requires consistent repository-relative paths and calibrated verification descriptions.
*   ***AI Suggestion:*** PROPOSE FIX
*   ***Justification:*** Normalizing all file paths to repository-relative paths (`lambda_backend/...`, `src/...`) and labeling the final verification bullet `CUJ Scenario Verification (Unit)` aligns with the standard.
*   ***Proposed Edit:***
    *   Location: `Lines 262-352` (`## Detailed Implementation Plan`)
    *   Change: Remove `../../` and `./` prefixes so all paths are repository-relative, replace `/Users/syedjaffry/src/nlp_query_app` with "the repository root", and rename `E2E/Integration` on Line 352 to `CUJ Scenario Verification (Unit)`.
