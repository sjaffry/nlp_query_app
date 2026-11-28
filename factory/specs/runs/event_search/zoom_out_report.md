# Goldfish Review Report

**Target:** `/Users/syedjaffry/src/nlp_query_app/docs/designs/event_search.md` (`1..359`)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-zoom-out` | completed |
| `egm-inventive-catalyst` | completed |

## Inventive Catalyst Summary (`egm-inventive-catalyst`)

No false compromise detected. The foundational technical contradiction—keeping the initial `/Events_summary` view fast and uncluttered (5 human-readable buttons) while keeping thousands of historical S3 event folders searchable without provisioning backend search infrastructure or modifying `nlp-query-pageload` IAM permissions—is resolved in the architecture using **Preliminary Action** (recording lexicographically sortable ISO-8601 UTC `created_at` strings at creation time and executing a parallel `Promise.allSettled` fetch and client-side inner join on page load) and **Beforehand Cushioning** (capping rendered buttons at 5 across both default and search modes, pinning the active event selection when it falls outside the top 5, and falling back to raw S3 folder names if the DynamoDB metadata query fails), with secondary operational trade-offs explicitly documented.

## Prioritized Findings (Blockers -> Major -> Nits)

### 1. `Promise.all` vs. `Promise.allSettled` Inconsistency in High-Level Overview - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** `Lines 24-30` (`## The Problem` and `## Goals`)
* **Discrepancy Description**: Lines 24 and 30 state that `src/Events_summary.js` fetches S3 event folders and DynamoDB event metadata concurrently via `Promise.all`, whereas `## Technical Plan (Architecture)` (`Lines 102, 178`), `## Alternatives Considered` (`Line 230`), and `## Detailed Implementation Plan` (`Lines 311, 315`) specify `Promise.allSettled` so that a transient `getEvents.py` failure degrades gracefully to S3 folder names instead of rejecting the entire page load.
* **Rationale & Recommendation**: Update `Line 24` and `Line 30` to reference `Promise.allSettled` so the high-level summary and goals match the fault-tolerant concurrency mechanism specified in the architecture and implementation plan.

### 2. Low-Level Implementation Expressions in High-Altitude Architecture Section - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** `Lines 188-216` (`### 3. Frontend Join, Sorting, Search & Selection Architecture (src/Events_summary.js)`)
* **Discrepancy Description**: Under the Zoom-Out Standard (`3. Anti-Weeds (Altitude Control)`), high-level architecture sections should focus on component responsibilities, data flows, and invariants rather than low-level code expressions. Lines 188–216 inline concrete JavaScript variable names, regex literals (`/^\d{8}$/`), string method chains (`b.created_at.localeCompare(a.created_at)`), and React state setter calls (`setSelectedTile2(null)`, `setDateFolders(null)`) that duplicate the code-level specifications in `## Detailed Implementation Plan` (`Lines 291-321`).
* **Rationale & Recommendation**: Keep `### 3. Frontend Join, Sorting, Search & Selection Architecture` focused on the architectural contracts (filtering non-event prefixes, inner-joining S3 keys with DynamoDB metadata, sorting by timestamp descending with alphabetical fallback, 4-tier match ranking, and bounding rendered buttons to 5 plus 1 pinned active event) and leave concrete JavaScript helper signatures and state setter calls to `## Detailed Implementation Plan`.

### 3. Explicit Scope Boundary for `nlpEventsPageLoad.py` Date-Folder Listing - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** `Lines 34-40` (`## Non-Goals`)
* **Discrepancy Description**: `lambda_backend/nlp-events-pageload/nlpEventsPageLoad.py` shares the same `list_subfolders` pattern as `nlpQueryPageLoad.py` (`s3.list_objects_v2` without `NextContinuationToken`) to list `YYYYMM` monthly subfolders under a selected event (`Line 136`), but is not mentioned in `## Non-Goals`.
* **Rationale & Recommendation**: Leaving `nlpEventsPageLoad.py` unmodified adheres to YAGNI because `YYYYMM` monthly folders under a single event grow at most by 12 prefixes per year (>80 years to reach S3's 1,000-prefix page limit). Optionally note in `## Non-Goals` that `nlpEventsPageLoad.py` is intentionally excluded for this reason.
