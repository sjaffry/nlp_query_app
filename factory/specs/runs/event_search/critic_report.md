# Goldfish Review Report (Stage 7: Critic Review)

**Target:** `/Users/syedjaffry/src/nlp_query_app/docs/designs/event_search.md` (`Lines 1-257`)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-design` | completed |
| `egm-structural` | completed |
| `egm-style` | completed |

## Prioritized Findings (Blockers -> Major -> Nits)

* **Blockers:** 0
* **Majors:** 0
* **Nits:** 3

### 1. Inconsistent Concurrency Primitive (`Promise.all` vs. `Promise.allSettled`) - Severity: Nit
* **Finding ID:** `egm-style-1-1` (co-flagged by `egm-design`)
* **Reviewer Lens:** `egm-style`, `egm-design`
* **Affected Scope:** `Lines 24, 30` (`## The Problem`, `## Goals`) vs. `Lines 102, 178-184, 230` (`## Technical Plan`, `## Alternatives Considered`)
* **Discrepancy Description**: Lines 24 and 30 state that `src/Events_summary.js` fetches S3 event folders and DynamoDB metadata concurrently via `Promise.all`, whereas the Technical Plan (`Lines 102, 178-184`) and Alternative B (`Line 230`) specify `Promise.allSettled`. Because `Promise.all` short-circuits on the first rejection, using `Promise.all` would discard a resolved S3 response if `getEvents.py` rejects, contradicting the graceful degradation requirement in `Line 184`.
* **Rationale & Recommendation**: Replace `Promise.all` with `Promise.allSettled` in `Lines 24` and `30` so the problem summary, goals, and architecture sections consistently specify non-short-circuiting parallel requests.

### 2. JavaScript `Date` Rollover Ambiguity in 8-Digit Date Folder Filter - Severity: Nit
* **Finding ID:** `egm-design-1-1`
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** `Line 188` (`#### Filtering, Inner Join, and Deterministic Sort`)
* **Discrepancy Description**: Line 188 specifies excluding 8-digit strings matching `/^\d{8}$/` where `new Date(year, month - 1, day)` is valid. In JavaScript, `new Date(year, month - 1, day)` silently rolls over out-of-range month and day values (such as month `99` or day `45`) into a valid future `Date` rather than returning `NaN`, which would cause `isNaN(date.getTime())` to treat any 8-digit number as a valid calendar date.
* **Rationale & Recommendation**: Specify in `Line 188` that calendar validation checks exact year/month/day round-trip equality (`date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day` with month `1..12`) so non-date 8-digit numeric event identifiers are not filtered out.

### 3. Explicit Scalability Ceiling and Failure-Mode Summary in Non-Functional Requirements - Severity: Nit
* **Finding ID:** `egm-structural-1-1` (co-flagged by `egm-design`)
* **Reviewer Lens:** `egm-structural`, `egm-design`
* **Affected Scope:** `Lines 246-255` (`## Non-Functional Requirements`)
* **Discrepancy Description**: `feature-spec-standard.md` (`## Risks & Limits`) requires explicit documentation of scalability limits, failure modes, and mitigations. While partial failure handling (`Lines 182-184`) and in-memory scale (`Line 224`) appear in earlier sections, `## Non-Functional Requirements` does not explicitly summarize the synchronous API Gateway/Lambda payload and timeout bounds or failure mitigations under a `Risks & Limits` entry.
* **Rationale & Recommendation**: Add a `Risks & Limits` bullet under `## Non-Functional Requirements` (`Lines 246-255`) documenting the ~10,000-event tenant scale bound (well within AWS Lambda's 6 MB response payload limit and API Gateway's 29-second timeout) and referencing the `Promise.allSettled` S3-only fallback when DynamoDB metadata fails.
