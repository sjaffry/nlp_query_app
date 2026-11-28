# Consolidated Goldfish Review Report

* **Target Design Document:** [docs/designs/event_search.md](file:///Users/syedjaffry/src/nlp_query_app/docs/designs/event_search.md)
* **Feature Range:** `Lines 1..257`
* **Detailed Implementation Range:** `Lines 258..359`
* **Execution Preset:** Consolidated report with all review rubrics (`Uninterrupted Full Flow`)

---

## 1. Stage Execution Summary

| Stage | Review Phase | Reviewers | Output Artifact | Findings Summary |
| :--- | :--- | :--- | :--- | :--- |
| **Stage 5** | Initial Zoom Out Review (`1..359`) | `egm-zoom-out`, `egm-inventive-catalyst` | [zoom_out_report.md](file:///Users/syedjaffry/src/nlp_query_app/zoom_out_report.md) | 🔴 0 Blockers, 🟡 0 Majors, 🟢 3 Nits |
| **Stage 6** | Comprehension Test (`1..257` & `258..359`) | `egm-comprehension` | [comprehension_report.md](file:///Users/syedjaffry/src/nlp_query_app/comprehension_report.md) | 🔴 0 Blockers, 🟡 4 Majors, 🟢 2 Nits |
| **Stage 7** | Critic Review (`1..257`) | `egm-design`, `egm-structural`, `egm-style` | [critic_report.md](file:///Users/syedjaffry/src/nlp_query_app/critic_report.md) | 🔴 0 Blockers, 🟡 0 Majors, 🟢 3 Nits |
| **Stage 8** | Intermediate Zoom Out Review (`1..359`) | `egm-zoom-out` | [intermediate_zoom_out_report.md](file:///Users/syedjaffry/src/nlp_query_app/intermediate_zoom_out_report.md) | 🔴 0 Blockers, 🟡 0 Majors, 🟢 3 Nits |
| **Stage 9** | Implementation Readiness Test (`258..359`) | `egm-implementation-readiness`, `egm-codebase-details`, `egm-style` | [implementation_readiness_report.md](file:///Users/syedjaffry/src/nlp_query_app/implementation_readiness_report.md) | 🔴 0 Blockers, 🟡 4 Majors, 🟢 2 Nits |

**Deduplicated Total Across All Stages:** 🔴 **0 Blockers**, 🟡 **8 Majors**, 🟢 **5 Nits** (13 consolidated action items from 19 raw stage observations).

---

## 2. Consolidated Action Items by Priority

### 🔴 Blockers (0)

None.

---

### 🟡 Major Action Items (8)

#### Action M1: Align `Promise.all` vs. `Promise.allSettled` Across Problem, Goals, and Architecture
* **Source Findings:** Stage 6 Comprehension #2 (🟡 Major), Stage 5 Zoom-Out #1 (🟢 Nit), Stage 7 Critic #1 (🟢 Nit), Stage 8 Intermediate Zoom-Out #2 (🟢 Nit)
* **Affected Scope:** `Lines 24, 30` (`## The Problem`, `## Goals`) vs. `Lines 102, 178-184, 230, 311, 315`
* **Issue**: Lines 24 and 30 specify `Promise.all` for concurrent S3 and DynamoDB fetching, which rejects immediately if *either* request fails. However, the Technical Plan (`Lines 102, 178-184`), Alternative B (`Line 230`), and Detailed Implementation Plan (`Lines 311, 315`) specify `Promise.allSettled` so that if `getEvents.py` (DynamoDB) rejects while `nlpQueryPageLoad.py` (S3) succeeds, the page still renders and searches raw S3 folder names.
* **Actionable Fix**: Replace `Promise.all` with `Promise.allSettled` on `Line 24` and `Line 30`, and note the S3-only fallback behavior in Goal 3.

#### Action M2: Document the `Create_event.js` Contract Guaranteeing `active == 'N'` Is Only Sent on Creation
* **Source Findings:** Stage 6 Comprehension #1 (🟡 Major), Stage 8 Intermediate Zoom-Out Audit #1
* **Affected Scope:** `## The Problem` (`Line 28`), `## Technical Plan — Write Path Isolation` (`Lines 84-93, 156-168`), `## Detailed Implementation Plan` (`Lines 270-275`)
* **Issue**: The design states that `saveEvent.py` distinguishes event creation (`is_creation = True`, setting `created_at = if_not_exists(created_at, :ca)`) from activation/deactivation solely by checking `active == 'N'` vs. `active == 'Y'`. A reader unfamiliar with `src/Create_event.js` does not know that the UI always sends `active = 'N'` when creating a new event, never sends a standalone `PUT` with `active = 'N'` to deactivate an existing event, and only deactivates an event as a backend side-effect when a *different* event is activated with `active = 'Y'`.
* **Actionable Fix**: Add 1–2 sentences in `#### Write Path Isolation (lambda_backend/save_event/saveEvent.py)` (`Line 158`) explaining that `src/Create_event.js` only invokes `PUT` with `active = 'N'` in `handleSaveNewEvent` (new event creation) and only invokes `PUT` with `active = 'Y'` in `handleSetActive` (radio-style activation of an existing event).

#### Action M3: Define Legacy/Sibling S3 Prefixes (`'archive'`, `'vanilla'`, `YYYYMMDD`) and Two-Step Drill-Down Context
* **Source Findings:** Stage 6 Comprehension #3 & #4 (🟡 Major), Stage 8 Intermediate Zoom-Out Audit #3
* **Affected Scope:** `## Overview` (`Lines 11-13`), `## The Problem` (`Lines 17-24`), `## Technical Plan` (`Lines 133-136, 188`)
* **Issue**:
  1. The document requires filtering out `'archive'`, `'vanilla'`, and 8-digit `YYYYMMDD` folders from `Subfolders` without explaining what those sibling folders represent in the S3 bucket or why `'archive'` is filtered in both `nlpQueryPageLoad.py` and `isValidEventFolder()`.
  2. The architecture diagram (`Lines 133-136`) and implementation section reference `handleTileClick1`, `selectedTile2`, `dateFolders`, and `nlpEventsPageLoad.py` without introducing the existing two-level drill-down on `/Events_summary` (Step 1: clicking an event button via `handleTileClick1` calls `nlpEventsPageLoad.py` to list `YYYYMM` monthly `dateFolders`; Step 2: clicking a month button `selectedTile2` calls the LLM summary API).
* **Actionable Fix**: Add a brief paragraph in `## Overview` explaining the two-step drill-down (`handleTileClick1` -> `YYYYMM` month folders -> `handleTileClick2` LLM summary) and noting that the shared S3 prefix historically contains non-event sibling folders (`'archive'` for archived objects, `'vanilla'` for general non-event feedback, and `YYYYMMDD` date folders from general daily feedback).

#### Action M4: Specify Module-Level Env Setup, `importlib` Loading for `nlp-query-pageload`, and Target Mocking in `test_event_lambdas.py`
* **Source Findings:** Stage 9 Implementation Readiness #1 (🟡 Major — `egm-codebase-details`, `egm-implementation-readiness`)
* **Affected Scope:** `Lines 333-343` (`#### 7. lambda_backend/test_event_lambdas.py (Create)`)
* **Issue**: `saveEvent.py` (lines 8–13) and `nlpQueryPageLoad.py` (lines 6–7) read `os.environ['table_name']` / `os.environ['bucket_name']` and initialize `boto3` clients (`table` and `s3`) at module import time, and `nlp-query-pageload` has a hyphenated directory name that cannot be imported with a standard Python `import` statement. Patching `boto3` only inside test methods will fail at import time (`KeyError` or `NoRegionError`) and fail to intercept calls on pre-bound module globals `saveEvent.table` and `nlpQueryPageLoad.s3`.
* **Actionable Fix**: Update item 7 in `## Detailed Implementation Plan` to specify:
  1. Setting `os.environ.setdefault('table_name', 'test-events-table')`, `os.environ.setdefault('bucket_name', 'test-bucket')`, and `os.environ.setdefault('AWS_DEFAULT_REGION', 'us-west-2')` at the top of `test_event_lambdas.py` before loading the Lambda modules.
  2. Loading `saveEvent.py`, `getEvents.py`, and `nlpQueryPageLoad.py` via `importlib.util.spec_from_file_location` with `unittest.mock.patch('boto3.resource')` and `unittest.mock.patch('boto3.client')` active during module execution (or patching `saveEvent.table`, `nlpQueryPageLoad.s3`, and `getEvents.boto3.resource` directly).

#### Action M5: Partition `## Detailed Implementation Plan` into Incremental Phases with Verification Checkpoints
* **Source Findings:** Stage 9 Implementation Readiness #2 (🟡 Major — `egm-implementation-readiness`)
* **Affected Scope:** `Lines 258-343` (`## Detailed Implementation Plan`)
* **Issue**: The 7 target files are listed in a flat sequence without logical phase groupings or intermediate verification checkpoints required by `implementation-readiness-standard.md` (`## Phasing & Checkpoints`).
* **Actionable Fix**: Group the 7 files into three sequential phases with explicit verification commands between phases:
  * **Phase 1: Backend Lambda Pagination & Timestamp Isolation** (`lambda_backend/save_event/saveEvent.py`, `lambda_backend/get_events/getEvents.py`, `lambda_backend/nlp-query-pageload/nlpQueryPageLoad.py`, `lambda_backend/test_event_lambdas.py` — Checkpoint: `python3 -m unittest lambda_backend/test_event_lambdas.py`).
  * **Phase 2: Frontend Search, Join & Pinning Utility** (`src/utils/eventSearch.js`, `src/App.test.js` — Checkpoint: `CI=true npm test -- --watchAll=false`).
  * **Phase 3: `Events_summary.js` UI Integration** (`src/Events_summary.js` — Checkpoint: `npm run build` and `CI=true npm test -- --watchAll=false`).

#### Action M6: Specify Complete State Cleanup (`externalData`, `reviewDate`, `reviewCount`, `summaryLoading`) and Clear Button Props in `src/Events_summary.js`
* **Source Findings:** Stage 9 Implementation Readiness #3 (🟡 Major — `egm-codebase-details`, `egm-implementation-readiness`)
* **Affected Scope:** `Lines 308-321` (`#### 5. src/Events_summary.js (Modify)`)
* **Issue**:
  1. `src/Events_summary.js` currently declares `externalData` state (line 106) and gates rendering on `{externalData && ...}` (line 374); the plan replaces `setExternalData` with `setAllEvents` without explicitly removing `externalData` or updating the render guard to `{allEvents.length > 0 && ...}`.
  2. `handleTileClick1` resets `selectedTile2`, `dateFolders`, `summary`, and `recommendations`, but omits resetting `setReviewDate('')` and `setReviewCount(null)` (which leaves stale `reviewCount` in `Dashboard.js`), and `handleTileClick2` omits `.finally(() => setSummaryLoading(false))`.
  3. Line 319 mentions "a clear button when `searchQuery` is non-empty" without specifying exact component props/markup.
* **Actionable Fix**: Update item 5 in `## Detailed Implementation Plan` to specify removing `externalData`, gating the search bar and event button container on `allEvents.length > 0`, resetting `setReviewDate('')` and `setReviewCount(null)` in `handleTileClick1`, moving `setSummaryLoading(false)` to `.finally()` in `handleTileClick2`, and rendering an explicit Material UI `<Button variant="outlined" onClick={() => setSearchQuery('')}>Clear</Button>` adjacent to the search `TextField` when `searchQuery.trim() !== ''`.

#### Action M7: Specify Exact Calendar Round-Trip Check (`isValidEventFolder`) and Tier 4 Sliding-Window / Multi-Token Rules (`scoreEventMatch`) in `src/utils/eventSearch.js`
* **Source Findings:** Stage 9 Implementation Readiness #4 (🟡 Major — `egm-implementation-readiness`), Stage 7 Critic #2 (🟢 Nit — `egm-design`), Stage 8 Intermediate Zoom-Out #1
* **Affected Scope:** `Lines 188, 208` (`## Technical Plan`) and `Lines 297, 301` (`#### 4. src/utils/eventSearch.js (Create)`)
* **Issue**:
  1. JavaScript's `new Date(year, month - 1, day)` silently rolls over out-of-range months/days (such as month `99` or day `45`) into a valid `Date` rather than `NaN`.
  2. In `scoreEventMatch` Tier 4, checking only sliding windows of exact length `qt.length` on spaceless `nameLower` misses 1-character deletion typos (e.g., 5-char `"winer"` against 6-char `"winter"` in `"winterclassic2024"`), and multi-token queries mixing an exact/prefix token with a typo token require each token in Tier 4 to match via either substring/prefix or bounded edit distance.
* **Actionable Fix**: In `#### 4. src/utils/eventSearch.js (Create)`:
  1. Specify that `isValidEventFolder` checks `/^\d{8}$/`, parses `year`, `month` (`1..12`), and `day` (`1..31`), constructs `d = new Date(year, month - 1, day)`, and verifies `d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day`.
  2. Specify that in `scoreEventMatch` Tier 4, each query token `qt` matches if `friendlyLower.includes(qt) || nameLower.includes(qt)`, OR if `boundedLevenshtein(qt, word, maxDist) <= maxDist` for any word in `friendlyTokens`, OR if `boundedLevenshtein(qt, win, maxDist) <= maxDist` for any sliding window `win` in `nameLower` of length `L` in `[Math.max(1, qt.length - 1), qt.length, qt.length + 1]`.

#### Action M8: Keep High-Altitude Architecture (`Lines 188-216`) Free of Inline Code Expressions
* **Source Findings:** Stage 5 Zoom-Out #2 (🟢 Nit), Stage 8 Intermediate Zoom-Out #1 (🟢 Nit)
* **Affected Scope:** `Lines 188-216` (`### 3. Frontend Join, Sorting, Search & Selection Architecture`)
* **Issue**: Lines 188–216 inline concrete JavaScript method chains (`b.created_at.localeCompare(a.created_at)`, `new Date(year, month - 1, day)`) and React state setter calls (`setSelectedTile2(null)`) that belong in `## Detailed Implementation Plan`.
* **Actionable Fix**: Express `Lines 188-216` in terms of architectural invariants and data contracts, keeping all concrete JavaScript expressions and React state setter calls in `## Detailed Implementation Plan` (`Lines 291-321`).

---

### 🟢 Nit Action Items (5)

#### Action N1: Clarify `'tennis-admin'` Cognito Group and Companion Survey App / Sibling Views
* **Source Findings:** Stage 6 Comprehension #5 & #6 (🟢 Nit)
* **Affected Scope:** `## Overview` (`Lines 11-13`), `## Non-Goals` (`Line 39`), `## Technical Plan` (`Line 145`)
* **Actionable Fix**: Briefly note in `## Overview` that customer feedback is collected by a separate companion survey app (which writes S3 folders asynchronously only after feedback is submitted) and that `App.js` (Court Check-ins) and `Food_reviews.js` share `nlpQueryPageLoad.py`. On `Line 145`, note that `'tennis-admin'` is a cross-tenant administrative Cognito group filtered out when resolving the tenant's `business_name`.

#### Action N2: Document Why `nlpEventsPageLoad.py` Is Excluded in `## Non-Goals`
* **Source Findings:** Stage 5 Zoom-Out #3 (🟢 Nit), Stage 8 Intermediate Zoom-Out #3 (🟢 Nit)
* **Affected Scope:** `## Non-Goals` (`Lines 34-40`)
* **Actionable Fix**: Add a bullet in `## Non-Goals` noting that `lambda_backend/nlp-events-pageload/nlpEventsPageLoad.py` (which lists `YYYYMM` monthly subfolders for a single selected event) is excluded because monthly folders grow by at most 12 prefixes per year (>80 years to reach S3's 1,000-prefix page limit).

#### Action N3: Add `Risks & Limits` Bullet Under `## Non-Functional Requirements`
* **Source Findings:** Stage 7 Critic #3 (🟢 Nit — `egm-structural`, `egm-design`), Stage 8 Intermediate Zoom-Out Audit #5
* **Affected Scope:** `Lines 246-255` (`## Non-Functional Requirements`)
* **Actionable Fix**: Add a `Risks & Limits` bullet under `## Non-Functional Requirements` documenting the ~10,000-event tenant scale bound (well within AWS Lambda's 6 MB payload limit and API Gateway's 29-second timeout) and referencing the `Promise.allSettled` S3-only fallback if `getEvents.py` fails.

#### Action N4: Initialize `items = []` Before `try:` in `getEvents.py`
* **Source Findings:** Stage 9 Implementation Readiness #5 (🟢 Nit — `egm-codebase-details`)
* **Affected Scope:** `Lines 277-283` (`#### 2. lambda_backend/get_events/getEvents.py (Modify)`)
* **Actionable Fix**: Explicitly state in item 2 that `items = []` is initialized before the `try:` block so a DynamoDB exception on the first page returns an empty list `[]` rather than raising `UnboundLocalError` on `json.dumps(items)`.

#### Action N5: Normalize Target File Headings to Repository-Relative Paths & Calibrate Verification Label
* **Source Findings:** Stage 9 Implementation Readiness #6 (🟢 Nit — `egm-style`, `egm-implementation-readiness`)
* **Affected Scope:** `Lines 260-353` (`## Detailed Implementation Plan`)
* **Actionable Fix**: Replace `../../` prefixes in target file headings with repository-relative paths (`lambda_backend/save_event/saveEvent.py`, `src/utils/eventSearch.js`, etc.), replace `/Users/syedjaffry/src/nlp_query_app` on `Line 346` with "the repository root", and relabel `Line 352` from `E2E/Integration` to `CUJ Scenario Verification (Unit)`.

---

## 3. Cross-Stage Traceability Matrix

| Stage | Raw Finding ID / Title | Reviewer Lens | Raw Severity | Consolidated Action Item |
| :--- | :--- | :--- | :--- | :--- |
| Stage 5 (`zoom_out_report.md`) | #1: `Promise.all` vs. `Promise.allSettled` Inconsistency | `egm-zoom-out` | 🟢 Nit | **Action M1** (🟡 Major) |
| Stage 5 (`zoom_out_report.md`) | #2: Low-Level Implementation Expressions in High-Altitude Architecture | `egm-zoom-out` | 🟢 Nit | **Action M8** (🟡 Major) |
| Stage 5 (`zoom_out_report.md`) | #3: Explicit Scope Boundary for `nlpEventsPageLoad.py` | `egm-zoom-out` | 🟢 Nit | **Action N2** (🟢 Nit) |
| Stage 6 (`comprehension_report.md`) | #1: Unexplained `/Create_event` contract between `active == 'N'` and `active == 'Y'` | `egm-comprehension` | 🟡 Major | **Action M2** (🟡 Major) |
| Stage 6 (`comprehension_report.md`) | #2: Internal contradiction between `Promise.all` and `Promise.allSettled` | `egm-comprehension` | 🟡 Major | **Action M1** (🟡 Major) |
| Stage 6 (`comprehension_report.md`) | #3: Undefined project-specific S3 folder exclusions (`'archive'`, `'vanilla'`, `YYYYMMDD`) | `egm-comprehension` | 🟡 Major | **Action M3** (🟡 Major) |
| Stage 6 (`comprehension_report.md`) | #4: Assumed knowledge of two-step drill-down (`handleTileClick1`, `selectedTile2`, `nlpEventsPageLoad.py`) | `egm-comprehension` | 🟡 Major | **Action M3** (🟡 Major) |
| Stage 6 (`comprehension_report.md`) | #5: Unexplained `'tennis-admin'` Cognito group exclusion | `egm-comprehension` | 🟢 Nit | **Action N1** (🟢 Nit) |
| Stage 6 (`comprehension_report.md`) | #6: Unintroduced sibling views and companion feedback collection app | `egm-comprehension` | 🟢 Nit | **Action N1** (🟢 Nit) |
| Stage 7 (`critic_report.md`) | #1 (`egm-style-1-1`): Inconsistent Concurrency Primitive (`Promise.all` vs. `Promise.allSettled`) | `egm-style`, `egm-design` | 🟢 Nit | **Action M1** (🟡 Major) |
| Stage 7 (`critic_report.md`) | #2 (`egm-design-1-1`): JavaScript `Date` Rollover Ambiguity in 8-Digit Date Folder Filter | `egm-design` | 🟢 Nit | **Action M7** (🟡 Major) |
| Stage 7 (`critic_report.md`) | #3 (`egm-structural-1-1`): Explicit Scalability Ceiling and Failure-Mode Summary in NFRs | `egm-structural`, `egm-design` | 🟢 Nit | **Action N3** (🟢 Nit) |
| Stage 8 (`intermediate_zoom_out_report.md`) | #1: Low-Level Implementation Expressions in High-Altitude Architecture | `egm-zoom-out` | 🟢 Nit | **Action M7**, **Action M8** (🟡 Major) |
| Stage 8 (`intermediate_zoom_out_report.md`) | #2: `Promise.all` vs. `Promise.allSettled` Inconsistency | `egm-zoom-out` | 🟢 Nit | **Action M1** (🟡 Major) |
| Stage 8 (`intermediate_zoom_out_report.md`) | #3: Explicit YAGNI Scope Boundary for `nlpEventsPageLoad.py` and Context Additions | `egm-zoom-out` | 🟢 Nit | **Action M3**, **Action N2** |
| Stage 9 (`implementation_readiness_report.md`) | #1: Module-Level `os.environ` and `boto3` Initialization & Hyphenated Path Import in `test_event_lambdas.py` | `egm-codebase-details`, `egm-implementation-readiness` | 🟡 Major | **Action M4** (🟡 Major) |
| Stage 9 (`implementation_readiness_report.md`) | #2: Missing Incremental Phasing and Verification Checkpoints | `egm-implementation-readiness` | 🟡 Major | **Action M5** (🟡 Major) |
| Stage 9 (`implementation_readiness_report.md`) | #3: Incomplete State Cleanup and Legacy `externalData` Render Gate in `src/Events_summary.js` | `egm-codebase-details`, `egm-implementation-readiness` | 🟡 Major | **Action M6** (🟡 Major) |
| Stage 9 (`implementation_readiness_report.md`) | #4: Ambiguous Calendar Date Validation and Sliding-Window Edit-Distance Edge Cases in `src/utils/eventSearch.js` | `egm-implementation-readiness` | 🟡 Major | **Action M7** (🟡 Major) |
| Stage 9 (`implementation_readiness_report.md`) | #5: Uninitialized `items` Variable Before `try` Block in `getEvents.py` | `egm-codebase-details` | 🟢 Nit | **Action N4** (🟢 Nit) |
| Stage 9 (`implementation_readiness_report.md`) | #6: Non-Repository-Relative File Paths and Uncalibrated E2E Verification Claim | `egm-style`, `egm-implementation-readiness` | 🟢 Nit | **Action N5** (🟢 Nit) |
