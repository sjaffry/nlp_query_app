# Recent Events Default View & Client-Side Event Search

* **Author:** Syed
* **Date:** 2026-11-07

## Overview

As businesses accumulate hundreds or thousands of events in the feedback analysis app, `src/Events_summary.js` currently fetches every S3 folder under `transcribe-output/{business_name}/events/` and renders a button for each folder using the raw S3 folder key (such as `summeropen2026`) rather than the human-readable `friendly_name` stored in DynamoDB (such as `Summer Open 2026`). In addition, `lambda_backend/nlp-query-pageload/nlpQueryPageLoad.py` and `lambda_backend/get_events/getEvents.py` only read the first page of S3 and DynamoDB results (capped at 1,000 keys and 1 MB respectively), and DynamoDB does not record when an event was created.

This feature records an immutable ISO-8601 UTC `created_at` timestamp in DynamoDB when an event is created, paginates S3 and DynamoDB queries across all pages, fetches S3 event folders (`nlpQueryPageLoad.py`) and DynamoDB event metadata (`getEvents.py`) in parallel via `Promise.all` on `src/Events_summary.js` to join them client-side, renders the 5 most recently created events with S3 feedback by default (plus pins the active event if selected from search), and provides a bounded client-side fuzzy search input over `friendly_name` and `event_name` without rendering thousands of DOM buttons or provisioning backend search infrastructure.

## Analysis

### 1. Contradiction Elimination & Ideal Final Result (Inventive Catalyst Lens)

* **Technical Contradiction**: Keeping initial page render fast and visually clean (showing only 5 recent event buttons with human-readable names) conflicts with keeping thousands of historical events discoverable without adding backend search infrastructure, altering Lambda IAM roles, or breaking existing S3 folder routing.
* **Inventive Resolution Patterns**:
  * **Preliminary Action (Parallel Fetch & Client-Side Join with Lexicographical UTC Timestamps)**: Store `created_at` as an ISO-8601 UTC string (`YYYY-MM-DDTHH:MM:SS.ffffffZ`) at event creation time in `saveEvent.py`. On `Events_summary.js` page load, fetch paginated S3 folder prefixes (`nlpQueryPageLoad.py`) and paginated DynamoDB event items (`getEvents.py`) concurrently via `Promise.all`, inner-joining on `event_name` in browser memory and sorting deterministically by `created_at` descending before rendering.
    * *Secondary Trade-off*: `Events_summary.js` makes two concurrent GET requests on initial page load instead of one, avoiding any IAM role or environment variable changes to `nlp-query-pageload`. If `getEvents.py` fails transiently while `nlpQueryPageLoad.py` succeeds, the UI can fall back to S3 folder names sorted alphabetically.
  * **Beforehand Cushioning (Bounded DOM Rendering & Pinned Active Selection)**: Cap the rendered event buttons to 5 in both default and active search modes while pinning the currently selected event button so it remains visible even when the search input is cleared or changed.
    * *Secondary Trade-off*: When a broad search query (such as a single character) matches more than 5 events, users see the top 5 ranked matches and a count indicator (`"Showing top 5 of M matching events — keep typing to narrow results"`) rather than scrolling through hundreds of buttons.
* **Ideal Final Result (IFR)**: The page renders at most 5–6 event buttons at any moment, displays human-readable event names while routing all downstream S3/LLM calls by the canonical S3 `event_name`, and searches thousands of historical events in memory in under 5 milliseconds with zero new AWS services and zero Lambda IAM permission changes.

### 2. Architecture, Cost & Quota Risks (Design Critic Lens)

* **Blocker Resolved — Deactivation Stamping `created_at` on Legacy Events in `saveEvent.py`**:
  * In `lambda_backend/save_event/saveEvent.py` (lines 99–113), when an event is marked active (`active == 'Y'`), the handler queries DynamoDB for the previously active event (`old_item`), sets `old_item["active"] = 'N'`, and passes `old_item` into `upsert_item(old_item)`.
  * Unconditionally applying `created_at = if_not_exists(created_at, :ca)` inside `upsert_item` would stamp legacy events with today's timestamp when they are deactivated or toggled, promoting old events into the 5 most recent events.
  * **Resolution**: Separate active-status toggling from event creation in `saveEvent.py`. When `active == 'N'` (new event creation from `Create_event.js`), apply `SET friendly_name = :fn, event_url = :url, active = :act, created_at = if_not_exists(created_at, :ca)`. When `active == 'Y'` (activating an existing event), paginate the query for currently active items and update both the deactivated item(s) and the newly activated item using a targeted `SET active = :act` update without modifying `created_at`.
* **Major Resolved — Unbounded DOM Rendering on Single-Character Search Queries**:
  * **Resolution**: Cap rendered buttons during active search to the top 5 matches and display a match count indicator (`"Showing top 5 of M matching events — keep typing to narrow results"`).

### 3. Codebase Minimization & Reuse (Zoom-Out / YAGNI Lens)

* **Major Resolved — Client-Side Join Reusing `getEvents.py` and `nlpQueryPageLoad.py`**:
  * Performing the join client-side in `src/Events_summary.js` via `Promise.all` reuses `nlp-query-pageload` (S3) and `get_events` (DynamoDB) with their existing IAM roles and environment variables. Both Lambdas only require pagination loops (`NextContinuationToken` for S3 `list_objects_v2` in `nlpQueryPageLoad.py` and `LastEvaluatedKey` for DynamoDB `table.query` in `getEvents.py`).
* **Major Resolved — Lightweight In-Memory Fuzzy Matching**:
  * Over an in-memory array of up to 10,000 short strings (`friendly_name` and `event_name`), a lightweight client-side fuzzy/token scorer (ranking exact/prefix/substring matches above bounded edit-distance/subsequence matches) executes in under 5 milliseconds without external search infrastructure.

### 4. Migration, Serialization & Backward Compatibility (Implementation Readiness Lens)

* **Blocker Resolved — `boto3` `Decimal` Serialization Crash in `json.dumps()`**:
  * `saveEvent.py` and `getEvents.py` use `boto3.resource('dynamodb')` and serialize responses with standard `json.dumps()`. Storing `created_at` as an ISO-8601 UTC string in `YYYY-MM-DDTHH:MM:SS.ffffffZ` format (`datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ")`) avoids `decimal.Decimal` serialization errors and sorts identically in chronological and lexicographical order.
* **Blocker Resolved — Zero Breaking Changes to `nlpQueryPageLoad.py` Contract**:
  * Because the join happens client-side in `Events_summary.js`, `nlpQueryPageLoad.py` continues returning `{"Business name": business_name, "Subfolders": subfolders}` unchanged, preserving full compatibility with `src/App.js` and `src/Food_reviews.js`.

### 5. UX, Ergonomics & Operational Debuggability (Comprehension, Codebase Details & Structural Lenses)

* **Blocker Resolved — Stuck Loading Spinner in `Events_summary.js`**:
  * Move `setPageLoading(false)` into `finally` blocks in `src/Events_summary.js` so API errors do not leave the loading spinner running indefinitely.
* **Major Resolved — Pinned Active Event Button When Search Is Cleared**:
  * If the user selects an event (`eventName`) from search results and then clears or edits the search input, pin/append the selected event button to the rendered button group whenever `eventName` is not already among the 5 visible buttons.
* **Major Resolved — Keying Selection State by `eventName` Instead of Array Index**:
  * Remove `selectedTile` index state in `src/Events_summary.js` and highlight the active event button strictly when `eventName === event.event_name`. Reset `selectedTile2`, `dateFolders`, `summary`, and `recommendations` when switching events.
* **Major Resolved — Filtering Invalid Folders Before Slicing to 5**:
  * Exclude `'archive'`, `'vanilla'`, and 8-digit `YYYYMMDD` date folders *before* joining, sorting, and slicing to 5 so the default view always displays 5 valid events when at least 5 exist.

## Goals vs. Non-Goals

* **In-Scope Goals:**
  * Record an immutable ISO-8601 UTC `created_at` string (`YYYY-MM-DDTHH:MM:SS.ffffffZ`) in DynamoDB (`lambda_backend/save_event/saveEvent.py`) using `if_not_exists(created_at, :ca)` when creating an event, while isolating active-status toggles to update only `active` without stamping `created_at` onto legacy events.
  * Paginate S3 `list_objects_v2` (`NextContinuationToken`) in `lambda_backend/nlp-query-pageload/nlpQueryPageLoad.py` and DynamoDB `table.query` (`LastEvaluatedKey`) in `lambda_backend/get_events/getEvents.py` and `lambda_backend/save_event/saveEvent.py`.
  * Fetch S3 event folders and DynamoDB event records concurrently via `Promise.all` in `src/Events_summary.js`, filter out `'vanilla'` and `YYYYMMDD` date folders, inner-join S3 folders with DynamoDB metadata (`friendly_name`, `created_at`), and sort timestamped events newest-first (`created_at` descending, tie-breaking by `event_name` ascending) followed by legacy non-timestamped S3 events sorted alphabetically by `event_name`.
  * Render up to 5 most recent events by default on `src/Events_summary.js` (displaying `friendly_name` with fallback to `event_name`), provide a client-side fuzzy search input over `friendly_name` and `event_name` capped at 5 rendered matches with a match count indicator, pin the currently selected event button if it falls outside the visible 5 buttons, and key selection state and downstream API calls by `event_name`.
* **Out-of-Scope Non-Goals:**
  * Provisioning external search infrastructure (such as OpenSearch, DynamoDB GSIs, or third-party search services).
  * Modifying IAM roles or environment variables on `nlp-query-pageload`.
  * Backfilling historical `created_at` timestamps for legacy S3 folders by scanning child S3 object modification times (`LastModified`).
  * Modifying `src/Food_reviews.js` or `src/App.js` workflows.

## Alternatives Weighed

* **Backend Search Endpoint / Lucene Index / DynamoDB GSI**: Rejected by author: Event counts per business fit in browser memory (<10,000 records), and only events that have an S3 feedback folder in `transcribe-output/{business_name}/events/` are eligible to display on `Events_summary.js`.
* **Backend Join Inside `nlpQueryPageLoad.py`**: Rejected by author: `nlpQueryPageLoad.py` lacks DynamoDB IAM permissions and `table_name` configuration, and is shared by `App.js` and `Food_reviews.js`. Joining client-side in `Events_summary.js` via `Promise.all` reuses `getEvents.py` and `nlpQueryPageLoad.py` without IAM or response schema changes.
* **Storing `created_at` as a Numeric Unix Epoch in DynamoDB**: Rejected by author: `boto3.resource('dynamodb')` deserializes numbers as `decimal.Decimal`, which crashes `json.dumps()` in `saveEvent.py` and `getEvents.py`. ISO-8601 UTC strings (`YYYY-MM-DDTHH:MM:SS.ffffffZ`) serialize natively and sort lexicographically.
* **Unbounded Search Result Buttons**: Rejected by author: Single-character queries on large accounts would still render hundreds of buttons in the DOM; capping search results to 5 buttons with a match count indicator and pinning the active event preserves rendering speed and selection visibility.

## Key Decisions & Staging for Next Steps

1. **Timestamp Format & Deactivation Isolation (`saveEvent.py`)**: Store `created_at` as an ISO-8601 UTC string (`YYYY-MM-DDTHH:MM:SS.ffffffZ`) using `if_not_exists(created_at, :ca)` only on event creation (`active == 'N'`), and use a dedicated `SET active = :act` update across paginated query results when toggling active status (`active == 'Y'`).
2. **Client-Side Join & Pagination (`nlpQueryPageLoad.py`, `getEvents.py`, `Events_summary.js`)**: Add pagination loops to `nlpQueryPageLoad.py` (`NextContinuationToken`) and `getEvents.py` (`LastEvaluatedKey`), fetch both endpoints in parallel via `Promise.all` in `Events_summary.js`, inner-join on normalized S3 `event_name`, and fall back gracefully to S3 folder names if the metadata call fails.
3. **Bounded Search, Pinned Selection & `event_name` Keying (`Events_summary.js`)**: Render up to 5 buttons in both default (most recent) and search (best fuzzy match) views, show a match count message when more than 5 events match a search query, pin the active `eventName` button whenever it is not in the visible 5, and key selection state strictly by `event_name`.
