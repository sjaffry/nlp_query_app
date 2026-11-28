# Goldfish Review Report (Stage 8: Intermediate Zoom Out Review)

**Target:** `/Users/syedjaffry/src/nlp_query_app/docs/designs/event_search.md` (`1..359`)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-zoom-out` | completed |

## Audit of Stage 6 (Comprehension) & Stage 7 (Critic) Proposed Additions

All findings from `comprehension_report.md` and `critic_report.md` were evaluated against the Zoom-Out Standard (`resources/document_standards/zoom-out-standard.md`) to ensure proposed mitigations do not introduce YAGNI violations, speculative features, or low-level implementation weeds in high-altitude sections:

1. **Comprehension #1 (`Create_event.js` `active == 'N'` vs. `active == 'Y'` contract) — Preserves Simplicity**: Clarifying in prose that `src/Create_event.js` only sends `active = 'N'` when creating a new event and only deactivates existing events as a backend side-effect of `active = 'Y'` resolves a naive-reader ambiguity (`0. Context Sufficiency`) with zero new code paths, API parameters, or schema changes.
2. **Comprehension #2, Critic #1, & Zoom-Out #1 (`Promise.all` vs. `Promise.allSettled` alignment) — Preserves Simplicity**: Updating `Lines 24` and `30` from `Promise.all` to `Promise.allSettled` aligns the high-level summary with the fault-tolerant parallel fetch already specified in the architecture (`Lines 102, 178-184`) and implementation plan (`Lines 311, 315`).
3. **Comprehension #3, #4, #5, #6 (Context on `'archive'`/`'vanilla'`/`YYYYMMDD` S3 prefixes, two-step Event -> `YYYYMM` drill-down, `'tennis-admin'`, and sibling views) — Preserves Simplicity with Altitude Guardrail**: Adding 1–2 concise sentences in `## Overview` / `## The Problem` explaining the existing two-step drill-down (`handleTileClick1` -> `YYYYMM` month folders -> LLM summary) and legacy S3 sibling folders satisfies `0. Context Sufficiency` without expanding architectural scope. However, low-level React state setter calls (`setSelectedTile2(null)`, `setDateFolders(null)`) must remain in `## Detailed Implementation Plan` (`Line 317`) rather than `## Technical Plan` (`Line 216`).
4. **Critic #2 (JavaScript `Date` rollover check for 8-digit `YYYYMMDD` folders) — Preserves Simplicity with Altitude Guardrail**: Checking round-trip year/month/day equality (`date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day`) in `isValidEventFolder` (`src/utils/eventSearch.js`) prevents `new Date(...)` month/day rollover bugs in 3 lines of pure logic with zero external libraries. To respect `3. Anti-Weeds (Altitude Control)`, place the concrete JavaScript `Date` expression in `## Detailed Implementation Plan` (`Line 297`) and keep `## Technical Plan` (`Line 188`) at the invariant level (*"valid 8-digit `YYYYMMDD` calendar date strings"*).
5. **Critic #3 (`Risks & Limits` summary in `## Non-Functional Requirements`) — Preserves Simplicity**: Documenting the ~10,000-event scale ceiling (within AWS Lambda's 6 MB payload limit and API Gateway's 29-second timeout) and referencing the existing `Promise.allSettled` S3-only fallback adds operational clarity without introducing premature optimizations (such as caching layers, UI cursor pagination, or background queues).

---

## Prioritized Findings (Blockers -> Major -> Nits)

* **Blockers:** 0
* **Majors:** 0
* **Nits:** 3

### 1. Low-Level Implementation Expressions in High-Altitude Architecture Section (Including Stage 7 `Date` Rollover Placement) - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** `Lines 188-216` (`### 3. Frontend Join, Sorting, Search & Selection Architecture (src/Events_summary.js)`) and `Line 297` (`## Detailed Implementation Plan`)
* **Simplicity Rationale**: Under the Zoom-Out Standard (`3. Anti-Weeds (Altitude Control)`), high-level architecture sections must describe component boundaries, data flows, and sorting/ranking invariants rather than inline code expressions. `Lines 188-216` currently embed concrete JavaScript expressions (`new Date(year, month - 1, day)`, `b.created_at.localeCompare(a.created_at)`, `searchQuery.trim().toLowerCase().replace(/\s+/g, ' ')`, and React state setters `setSelectedTile2(null)`, `setDateFolders(null)`) that duplicate `## Detailed Implementation Plan` (`Lines 291-321`). Furthermore, when applying Stage 7 Critic Finding #2 (fixing JavaScript `Date` rollover on 8-digit strings), placing `date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day` into `Line 188` would add more code-level detail to the architecture section. Keep `Lines 188-216` at the architectural contract level and place the exact round-trip `Date` check in `Line 297` (`isValidEventFolder` in `## Detailed Implementation Plan`).

### 2. `Promise.all` vs. `Promise.allSettled` Inconsistency in High-Level Summary - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out` (aligned with `egm-comprehension`, `egm-design`, `egm-style`)
* **Affected Scope:** `Lines 24, 30` (`## The Problem` and `## Goals`)
* **Simplicity Rationale**: `Lines 24` and `30` specify `Promise.all`, whereas `## Technical Plan` (`Lines 102, 178-184`), `## Alternatives Considered` (`Line 230`), and `## Detailed Implementation Plan` (`Lines 311, 315`) specify `Promise.allSettled` so that a `getEvents.py` failure degrades gracefully to S3 folder names without blocking the page. Updating `Lines 24` and `30` to `Promise.allSettled` ensures a single consistent concurrency primitive across the document.

### 3. Explicit YAGNI Scope Boundary for `nlpEventsPageLoad.py` and Concise Context Additions - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** `Lines 9-40` (`## Overview`, `## The Problem`, `## Non-Goals`)
* **Simplicity Rationale**: When addressing Stage 6 Comprehension Findings #1, #3, #4, #5, and #6 (explaining the `Create_event.js` `active = 'N'` creation vs. `active = 'Y'` activation workflow, the two-step Event -> `YYYYMM` month folder drill-down via `nlpEventsPageLoad.py`, and the legacy `'archive'`, `'vanilla'`, and `YYYYMMDD` S3 prefixes), keep those explanations to concise 1–2 sentence descriptions in `## Overview` / `## The Problem` and explicitly note in `## Non-Goals` that `nlpEventsPageLoad.py` is intentionally left unmodified under YAGNI because per-event `YYYYMM` monthly subfolders grow by at most 12 prefixes per year.
