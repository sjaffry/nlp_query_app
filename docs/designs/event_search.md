# Recent Events Default View & Client-Side Event Search

*   **Author:** Syed
*   **Status:** Draft
*   **Date:** 2026-11-07

--------------------------------------------------------------------------------

## Overview

The customer survey feedback analysis application (`nlp_query_app`) allows business administrators to review AI-generated summaries and recommendations from customer feedback collected per event. Customers submit feedback through a companion survey application that writes responses asynchronously to Amazon S3 under `transcribe-output/{business_name}/events/{event_name}/{YYYYMM}/`, alongside legacy non-event sibling prefixes (`'archive'` for archived files, `'vanilla'` for general non-event feedback, and 8-digit `YYYYMMDD` daily folders). On `/Events_summary`, administrators follow a two-step drill-down: clicking an event button (`handleTileClick1`) invokes `lambda_backend/nlp-events-pageload/nlpEventsPageLoad.py` to list that event's `YYYYMM` monthly `dateFolders`, and clicking a month button (`handleTileClick2` / `selectedTile2`) fetches the LLM-generated summary and recommendations for that month.

As a business uses the application over months and years, hundreds or thousands of event feedback folders accumulate under `transcribe-output/{business_name}/events/`. This design updates the events feedback analysis workflow (`src/Events_summary.js` and its supporting AWS Lambda endpoints) so that administrators see the 5 most recently created events with feedback by default, labeled with their human-readable `friendly_name` rather than raw S3 folder keys, and can locate any historical event through a bounded client-side fuzzy search input without rendering thousands of buttons in the browser DOM or provisioning dedicated backend search infrastructure.

## The Problem

Today, `src/Events_summary.js` and its backend Lambdas have four limitations that degrade usability and completeness as event counts grow:

1.  **Unbounded DOM rendering on initial page load**: `src/Events_summary.js` renders a Material UI `<Button>` for every S3 subfolder returned by `lambda_backend/nlp-query-pageload/nlpQueryPageLoad.py`. When a business accumulates hundreds or thousands of events, rendering all event buttons on screen crowds the interface, forces the user to visually scan an unorganized wall of buttons, and slows browser rendering.
2.  **Missing creation timestamps for recency ordering**: `src/Events_summary.js` lists S3 `CommonPrefixes` via `nlpQueryPageLoad.py`, which S3 returns strictly in UTF-8 alphabetical order without timestamps. Meanwhile, `lambda_backend/save_event/saveEvent.py` writes event metadata (`business_name`, `event_name`, `friendly_name`, `active`, `event_url`) to DynamoDB without recording a `created_at` attribute. Neither data store can identify the most recently created events today.
3.  **Unformatted S3 folder names and broken selection state under filtering**: When an administrator creates an event in `src/Create_event.js` (for example, `"Summer Tennis Open 2026"`), `saveEvent.py` strips spaces and lowercases the name to produce the S3/DynamoDB key `event_name` (`"summertennisopen2026"`). Because `Events_summary.js` only reads S3 folder prefixes today, buttons display the concatenated lowercase `event_name` instead of `friendly_name`. Furthermore, `Events_summary.js` tracks the selected button by its array index (`selectedTile === index`); when the displayed button list changes dynamically during search, array indices shift and highlight the wrong event button.
4.  **Unpaginated S3 and DynamoDB reads**: `nlpQueryPageLoad.py` calls `s3.list_objects_v2` once without following `NextContinuationToken` (truncating at 1,000 S3 prefixes), and `getEvents.py` and `saveEvent.py` call `table.query` once without following `LastEvaluatedKey` (truncating at 1 MB of DynamoDB data).

The proposed solution records an immutable ISO-8601 UTC `created_at` timestamp in DynamoDB when events are created, paginates S3 and DynamoDB queries across all pages, fetches S3 event folders and DynamoDB event metadata in parallel (`Promise.allSettled`) on `Events_summary.js` to join them in browser memory, renders the 5 most recently created events with S3 feedback by default, pins the currently selected event button if it lies outside the visible 5, and provides a client-side fuzzy search input over `friendly_name` and `event_name` capped at 5 rendered match buttons.

## Goals

*   **Record immutable event creation timestamps**: Store an ISO-8601 UTC `created_at` string (`YYYY-MM-DDTHH:MM:SS.ffffffZ`) in DynamoDB (`lambda_backend/save_event/saveEvent.py`) when a new event is created (`if_not_exists(created_at, :ca)`), while isolating active-status toggles (`active = 'Y'` / `active = 'N'`) so deactivating or activating existing events never overwrites or backfills `created_at` on legacy records.
*   **Eliminate S3 and DynamoDB truncation limits**: Paginate `s3.list_objects_v2` in `lambda_backend/nlp-query-pageload/nlpQueryPageLoad.py` using `NextContinuationToken` and paginate `table.query` in `lambda_backend/get_events/getEvents.py` and `lambda_backend/save_event/saveEvent.py` using `LastEvaluatedKey`.
*   **Default to the 5 most recent events with feedback**: In `src/Events_summary.js`, fetch S3 folders and DynamoDB metadata concurrently via `Promise.allSettled` (falling back to raw S3 folder names sorted alphabetically if the DynamoDB metadata request fails), exclude non-event folders (`'archive'`, `'vanilla'`, and 8-digit `YYYYMMDD` date prefixes), inner-join S3 folders with DynamoDB metadata on `event_name`, and render up to 5 buttons ordered by `created_at` descending (with legacy non-timestamped S3 events sorted alphabetically after timestamped events).
*   **Display human-readable labels while preserving S3 routing keys**: Display `friendly_name` (falling back to `event_name` for legacy S3-only folders) on event buttons while passing the canonical `event_name` to downstream S3 date-folder and LLM summary APIs and keying active selection state by `event_name`.
*   **Provide bounded client-side fuzzy search with pinned selection**: Allow administrators to search across all joined events by `friendly_name` and `event_name` with typo and token/substring tolerance in under 5 milliseconds for up to 10,000 events, rendering at most 5 matching buttons (plus a match count notice when more than 5 events match) and keeping the currently selected event button pinned on screen even when the search input is cleared or modified.

## Non-Goals

*   **Provisioning backend search infrastructure**: Creating Amazon OpenSearch domains, OpenSearch Serverless collections, DynamoDB Global Secondary Indexes (GSIs), or backend search API endpoints is out of scope.
*   **Modifying IAM roles or environment variables on `nlp-query-pageload`**: Granting DynamoDB permissions to `nlpQueryPageLoad.py` or changing its `Subfolders: string[]` response format is out of scope.
*   **Backfilling historical timestamps from S3 object metadata**: Scanning child S3 objects under each event folder to infer `created_at` from `LastModified` for legacy events is out of scope.
*   **Changing `Food_reviews.js`, `App.js`, or `Conversational_qna.js` workflows**: Search and recency changes apply only to the event feedback workflow (`src/Events_summary.js`) and its shared event-management Lambdas; sibling analytics views that also call `nlpQueryPageLoad.py` (`src/Food_reviews.js` for food review analytics and `src/App.js` for court check-in analytics) and `src/Conversational_qna.js` remain unchanged.
*   **Modifying `lambda_backend/nlp-events-pageload/nlpEventsPageLoad.py` (`YYYYMM` monthly subfolder listing)**: Because an individual event's feedback is bucketed by calendar month (`YYYYMM`), a single event accumulates at most 12 prefixes per year, well below S3's 1,000-key `list_objects_v2` page limit.

## Open Questions

*   None. All architectural questions from ideation have been resolved in [concepts_brief.md](../../concepts_brief.md).

## Critical User Journeys (CUJs)

### CUJ 1: Viewing Most Recent Events on Initial Page Load

*   **Given**: A business administrator belongs to Cognito group `acme-tennis`, which has 500 event records in DynamoDB (480 with S3 feedback folders under `transcribe-output/acme-tennis/events/`, 20 newly created with no S3 feedback yet, and 50 legacy S3 folders lacking a `created_at` attribute in DynamoDB).
*   **When**: The administrator navigates to `/Events_summary`.
*   **Then**: `Events_summary.js` fetches S3 event folders and DynamoDB event metadata in parallel, excludes the 20 events that have no S3 feedback folder, sorts the 430 timestamped S3 events by `created_at` descending followed by the 50 legacy S3 events alphabetically by `event_name`, and renders exactly 5 event buttons corresponding to the 5 most recently created events with feedback, displaying each event's `friendly_name`.

### CUJ 2: Searching for a Historical Event with Fuzzy Matching

*   **Given**: The administrator is on `/Events_summary` with 480 events loaded in memory and wants to inspect feedback for `"Winter Classic 2024"` (S3 folder `"winterclassic2024"`), which is not among the 5 most recent events.
*   **When**: The administrator types `"wintr clasic"` or `"winter 2024"` into the event search text field.
*   **Then**: The client-side fuzzy matcher scores all 480 events against both `friendly_name` and `event_name`, renders at most 5 matching event buttons ordered by match score (then recency), displays a match count indicator if more than 5 events matched, and allows the administrator to click `"Winter Classic 2024"` to load its `YYYYMM` date folders and LLM feedback summary using `event_name = "winterclassic2024"`.

### CUJ 3: Preserving Active Event Selection When Clearing Search

*   **Given**: The administrator searched for `"Winter Classic 2024"` (an older event outside the top 5 most recent), clicked its button so its `YYYYMM` date folders and LLM summary are displayed on screen, and `"Winter Classic 2024"` is the currently active `eventName`.
*   **When**: The administrator clears the search input (or clicks the clear button) to return to the default recent events view.
*   **Then**: The button list displays the 5 most recent events plus the pinned `"Winter Classic 2024"` button highlighted as selected (`eventName === "winterclassic2024"`), and the loaded date folders and LLM summary for `"Winter Classic 2024"` remain intact until another event button is clicked.

### CUJ 4: Toggling Active Event Status Without Corrupting Recency Order

*   **Given**: An administrator on `/Create_event` has a legacy event `"Spring Open 2023"` (which has no `created_at` attribute in DynamoDB and is currently `active = 'Y'`) and activates `"Autumn Invitational 2026"` (`active = 'Y'`).
*   **When**: `Create_event.js` sends the `PUT` request to `saveEvent.py` with `active = 'Y'`.
*   **Then**: `saveEvent.py` updates `"Spring Open 2023"` to `active = 'N'` and `"Autumn Invitational 2026"` to `active = 'Y'` using a targeted `SET active = :act` update without adding or modifying `created_at` on `"Spring Open 2023"`, so `"Spring Open 2023"` does not jump into the 5 most recent events on `/Events_summary`.

## Technical Plan (Architecture)

### 1. System Data Flow

```text
+-----------------------------------------------------------------------------------+
| 1. Event Creation & Active Toggle (/Create_event -> saveEvent.py)                 |
+-----------------------------------------------------------------------------------+
  [src/Create_event.js]
         |
         | PUT (event_name, active, auth_token)
         v
  [lambda_backend/save_event/saveEvent.py]
         |-- If active == 'N' (Create new event):
         |     UpdateItem: SET friendly_name = :fn, event_url = :url, active = 'N',
         |                     created_at = if_not_exists(created_at, :now_iso8601)
         |
         +-- If active == 'Y' (Activate existing event):
               1. Paginated Query (business_name, Filter: active = 'Y')
               2. For each old active item: UpdateItem SET active = 'N' (no created_at change)
               3. For target event: UpdateItem SET friendly_name = :fn, event_url = :url,
                                                   active = 'Y' (no created_at change)
         |
         v
  [DynamoDB Table: os.environ['table_name']]
  (PK: business_name, SK: event_name, Attrs: friendly_name, active, event_url, created_at)


+-----------------------------------------------------------------------------------+
| 2. Page Load, Client-Side Join & Fuzzy Search (/Events_summary)                   |
+-----------------------------------------------------------------------------------+
  [src/Events_summary.js] (on mount: Promise.allSettled)
         |
         +-----------------------------------------+
         | GET ?get_events=True&keep_warm=false    | GET (Authorization: jwtToken)
         v                                         v
  [nlpQueryPageLoad.py]                     [getEvents.py]
  Paginated s3.list_objects_v2              Paginated table.query
  (NextContinuationToken loop)              (LastEvaluatedKey loop)
  Prefix: transcribe-output/{biz}/events/   PK: business_name
         |                                         |
         | Returns: { Subfolders: string[] }       | Returns: EventItem[]
         +-------------------+---------------------+
                             |
                             v
            [Client-Side Inner Join & Filter]
            1. Exclude 'archive', 'vanilla', and valid YYYYMMDD folders from Subfolders
            2. Match each S3 folder against DynamoDB map by event_name
               (fallback: friendly_name == event_name, created_at == null)
            3. Sort once:
               - Timestamped events: created_at DESC, tie-break event_name ASC
               - Legacy events (created_at == null): event_name ASC after timestamped
                             |
                             v
            [Bounded View & Fuzzy Search Engine]
            - Default (searchQuery == ''): top 5 from sorted list
            - Search (searchQuery != ''): score against friendly_name & event_name
              (Exact > Prefix > Substring/Token > Edit Distance <= 1..2), slice top 5
            - Pinned Selection: if active eventName is not in the 5 visible items,
              append active event object as 6th button
                             |
                             v
            [Click Event Button -> handleTileClick1(event.event_name)]
                             |
                             v
            [nlpEventsPageLoad.py -> LLM Summary API (keyed by event_name)]
```

### 2. Backend Data Model & API Specifications

#### DynamoDB Schema (`os.environ['table_name']`)

| Attribute | DynamoDB Type | Role | Description |
| :--- | :--- | :--- | :--- |
| `business_name` | `S` | Partition Key | Tenant Cognito group identifier extracted from `cognito:groups` (excluding `'tennis-admin'`, a cross-tenant administrative Cognito group filtered out when resolving the tenant's `business_name`). |
| `event_name` | `S` | Sort Key | Normalized key: `friendly_name.replace(" ", "").lower()`. Matches S3 folder name under `transcribe-output/{business_name}/events/`. |
| `friendly_name` | `S` | Attribute | Human-readable display name entered by the administrator (for example, `"Summer Open 2026"`). |
| `active` | `S` | Attribute | `'Y'` for the currently active survey event, `'N'` otherwise. |
| `event_url` | `S` | Attribute | SHA-256 hashed survey submission URL for the companion feedback collection app. |
| `created_at` | `S` (Optional) | Attribute | Immutable ISO-8601 UTC creation timestamp formatted as `YYYY-MM-DDTHH:MM:SS.ffffffZ` (`datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ")`). Legacy records created prior to this feature do not have this attribute. |

Storing `created_at` as a fixed-width zero-padded ISO-8601 UTC string (`S`) satisfies two constraints:
1.  `boto3.resource('dynamodb')` deserializes DynamoDB strings as native Python `str` rather than `decimal.Decimal`, preventing `TypeError: Object of type Decimal is not JSON serializable` in `json.dumps()` across `saveEvent.py` and `getEvents.py`.
2.  Fixed-width UTC timestamps in `YYYY-MM-DDTHH:MM:SS.ffffffZ` format sort identically in lexicographical and chronological order.

#### Write Path Isolation (`lambda_backend/save_event/saveEvent.py`)

`saveEvent.py` handles two distinct operations from `src/Create_event.js`:
1.  **Creating a new event (`active == 'N'`)**:
    *   `upsert_item` executes `table.update_item` with:
        `UpdateExpression = 'SET friendly_name = :fn, event_url = :url, active = :act, created_at = if_not_exists(created_at, :ca)'`
    *   If an administrator submits a new event whose normalized `event_name` already exists in DynamoDB, `if_not_exists(created_at, :ca)` preserves the original creation timestamp.
2.  **Activating an existing event (`active == 'Y'`)**:
    *   The handler queries DynamoDB for all items under `business_name` where `active = 'Y'`, looping over `LastEvaluatedKey` until all pages are scanned.
    *   For each previously active item (where `old_item['event_name'] != event_name`), a helper function `set_event_active_status(business_name, old_item['event_name'], 'N')` executes a targeted update:
        `UpdateExpression = 'SET active = :act'`
    *   For the newly activated event, `upsert_item` updates `SET friendly_name = :fn, event_url = :url, active = :act` without setting `created_at`. This prevents legacy events (which lack `created_at`) from being stamped with the current timestamp when activated or deactivated.

#### Read Path Pagination (`getEvents.py` and `nlpQueryPageLoad.py`)

*   **`lambda_backend/get_events/getEvents.py`**: Replace the single `table.query(...)` call with a pagination loop that checks `response.get('LastEvaluatedKey')` and passes `ExclusiveStartKey` until all items for `business_name` are collected. The HTTP 200 response body remains a JSON array of DynamoDB item objects.
*   **`lambda_backend/nlp-query-pageload/nlpQueryPageLoad.py`**: Update `list_subfolders(prefix)` to loop `s3.list_objects_v2(Bucket=bucket_name, Delimiter='/', Prefix=prefix, ...)` while `response.get('IsTruncated')` is `True`, passing `ContinuationToken=response['NextContinuationToken']`. The HTTP 200 response body remains `{"Business name": business_name, "Subfolders": subfolders}` so `src/App.js` and `src/Food_reviews.js` are unaffected.

### 3. Frontend Join, Sorting, Search & Selection Architecture (`src/Events_summary.js`)

#### Parallel Data Fetching & Graceful Degradation

On component mount (`useEffect`), `src/Events_summary.js` executes both requests concurrently using `Promise.allSettled`:
1.  `GET https://xd65osve7l.execute-api.us-west-2.amazonaws.com/Prod?get_events=True&keep_warm=false` (`nlpQueryPageLoad.py` — S3 folders).
2.  `GET https://ozzxo9l5r1.execute-api.us-west-2.amazonaws.com/Prod` (`getEvents.py` — DynamoDB metadata).

*   If the S3 folder request rejects, `Events_summary.js` sets `errorMsg` and clears `pageLoading` inside a `finally` block (fixing the existing stuck-spinner bug).
*   If the S3 folder request succeeds and the DynamoDB request succeeds, `Events_summary.js` builds a metadata lookup map keyed by normalized `event_name`.
*   If the S3 folder request succeeds but the DynamoDB metadata request rejects, `Events_summary.js` logs the metadata error to the console and proceeds with an empty metadata map so the user can still view and search S3 event folders by `event_name`.

#### Filtering, Inner Join, and Deterministic Sort

1.  **Filter non-event S3 prefixes**: Exclude reserved sibling prefixes (`'archive'` and `'vanilla'`) and 8-digit folder names that represent valid `YYYYMMDD` calendar dates, retaining only event feedback folders.
2.  **Inner join**: Match each valid S3 event folder against the DynamoDB metadata map by normalized `event_name`. Events present in DynamoDB without an S3 folder are excluded because they have no feedback to summarize; S3 folders lacking a DynamoDB record fall back to displaying `event_name` as their `friendly_name` and `null` for `created_at`.
3.  **Sort**: Order the joined event list deterministically so that all timestamped events appear first in descending `created_at` order (newest first, breaking ties alphabetically by `event_name`), followed by legacy non-timestamped events in ascending alphabetical order by `event_name`.

#### Client-Side Fuzzy Search Scorer

When the administrator enters a search query, each joined event is evaluated against both its human-readable `friendly_name` and its normalized `event_name` across four prioritized match tiers:
1.  **Tier 1 — Exact match (score `100`)**: The normalized query matches the full `friendly_name` or the space-stripped `event_name`.
2.  **Tier 2 — Prefix match (score `85`)**: The query is a prefix of `friendly_name`, a prefix of `event_name`, or a prefix of any individual word token in `friendly_name`.
3.  **Tier 3 — Substring / multi-token match (score `70`)**: The query appears as a contiguous substring of `friendly_name` or `event_name`, or every whitespace-delimited query token appears as a substring of `friendly_name` or `event_name`.
4.  **Tier 4 — Fuzzy edit-distance match (score `50`)**: Every whitespace-delimited query token of length 3 or greater matches either as a substring or within a bounded Levenshtein edit distance (distance `<= 1` for 3–4 character tokens, `<= 2` for 5+ character tokens) against a word token in `friendly_name` or a sliding substring window of `event_name`.
*   Events with a positive score are ordered by score descending, with ties broken by the deterministic recency/alphabetical comparator.

#### Bounded Button Rendering & Pinned Active Event

*   **Bounded slice**: Both the default view (empty query) and active search results cap rendered event buttons to the top 5 items (`MAX_VISIBLE_EVENTS = 5`).
*   **Pinned active event**: If the administrator has already selected an event (`eventName` is non-null) and that event falls outside the top 5 visible slice (for example, after clearing or editing the search input), the active event is appended as a 6th pinned button so the active selection remains visible in the UI.
*   **Selection keying and state reset**: Active button highlighting is keyed by `event_name` rather than array index. Selecting a different event resets the downstream month selection, review metadata, and summary panels before fetching the newly selected event's `YYYYMM` monthly folders.

## Alternatives Considered

### Alternative A: Backend Search Endpoint / Managed Lucene Index (OpenSearch) or DynamoDB GSI

*   **Pros**: Offloads string indexing and query evaluation from the browser; scales to millions of documents per tenant.
*   **Cons**: Introduces always-on cluster or OpenSearch Serverless OCU minimum costs (~$175–$350/month) and requires an index synchronization pipeline between S3 feedback folders and DynamoDB; a DynamoDB Global Secondary Index (GSI) on `(business_name, created_at)` still cannot filter out events that lack an S3 feedback folder without listing S3 prefixes first.
*   **Reason for Rejection**: Rejected by author: Event counts per business fit in browser memory (<10,000 short strings, ~150 KB uncompressed), and only events with an S3 feedback folder in `transcribe-output/{business_name}/events/` are eligible to display on `Events_summary.js`. Client-side fuzzy matching runs in under 5 milliseconds with zero additional AWS infrastructure.

### Alternative B: Server-Side Join Inside `nlpQueryPageLoad.py`

*   **Pros**: Requires only a single HTTP GET request from `src/Events_summary.js` on initial page load.
*   **Cons**: `nlpQueryPageLoad.py` currently has only S3 permissions (`bucket_name` environment variable) and is shared by `src/App.js` and `src/Food_reviews.js`, which expect `Subfolders` to be `string[]`. Joining on the backend requires modifying IAM roles (`dynamodb:Query`) and environment variables (`table_name`) on the `nlp-query-pageload` Lambda and introducing a dual-field response payload to avoid breaking `App.js` and `Food_reviews.js`.
*   **Reason for Rejection**: Rejected by author: `nlpQueryPageLoad.py` lacks DynamoDB IAM permissions and `table_name` configuration, and is shared by `App.js` and `Food_reviews.js`. Joining client-side in `Events_summary.js` via `Promise.allSettled` reuses `getEvents.py` and `nlpQueryPageLoad.py` without IAM or response schema changes.

### Alternative C: Storing `created_at` as a Numeric Unix Epoch in DynamoDB

*   **Pros**: Compact numeric representation (`N` type in DynamoDB) for epoch milliseconds or seconds.
*   **Cons**: `boto3.resource('dynamodb')` deserializes DynamoDB `N` attributes as Python `decimal.Decimal` instances. Because both `saveEvent.py` (`json.dumps(response["Attributes"])`) and `getEvents.py` (`json.dumps(items)`) serialize DynamoDB items directly with standard `json.dumps()`, any numeric attribute throws `TypeError: Object of type Decimal is not JSON serializable` unless custom JSON encoders are added and maintained across all Lambdas.
*   **Reason for Rejection**: Rejected by author: `boto3.resource('dynamodb')` deserializes numbers as `decimal.Decimal`, which crashes `json.dumps()` in `saveEvent.py` and `getEvents.py`. ISO-8601 UTC strings (`YYYY-MM-DDTHH:MM:SS.ffffffZ`) serialize natively and sort lexicographically.

### Alternative D: Unbounded Search Result Buttons Without Pinned Active Event

*   **Pros**: Slightly simpler UI rendering logic (slicing to 5 only when `searchQuery` is empty).
*   **Cons**: Typing a single common character (such as `"a"` or `"2"`) on a tenant with thousands of events still mounts hundreds or thousands of Material UI `<Button>` components in a single keystroke, freezing the browser thread. Additionally, if a user selects a searched historical event and then clears the search box, the selected event button disappears from the screen while its feedback summary remains displayed below.
*   **Reason for Rejection**: Rejected by author: Single-character queries on large accounts would still render hundreds of buttons in the DOM; capping search results to 5 buttons with a match count indicator and pinning the active event preserves rendering speed and selection visibility.

--------------------------------------------------------------------------------

## Non-Functional Requirements

*   **Security & Privacy**: Both `nlpQueryPageLoad.py` and `getEvents.py` continue extracting `business_name` from the `cognito:groups` claim of the caller's Cognito ID token (`Authorization` header), ensuring tenant isolation across S3 prefixes and DynamoDB partition keys.
*   **Performance & Latency**:
    *   *DOM node cap*: `Events_summary.js` renders at most 6 event buttons at any time (5 top recent or search-matched events + at most 1 pinned active event).
    *   *Client-side search latency*: Scoring and sorting 10,000 event items in browser memory completes in under 5 milliseconds per keystroke without network round-trips.
*   **Rollout & Rollback**:
    *   *Independent deployment order*: Because `nlpQueryPageLoad.py` and `getEvents.py` keep their existing JSON response contracts (`{"Business name": ..., "Subfolders": string[]}` and `EventItem[]`), backend Lambdas and the React frontend can be deployed in any order.
    *   *Legacy data compatibility*: Events created before `saveEvent.py` writes `created_at` (or S3 event folders lacking a DynamoDB row) default to `created_at: null` and `friendly_name: subfolder`, sorting alphabetically after timestamped events without migration scripts.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

### Target Files to Create/Modify

#### Phase 1: Backend Lambda Pagination & Timestamp Isolation

##### 1. `lambda_backend/save_event/saveEvent.py` (Modify)

*   **Type / Scope**: Python AWS Lambda Handler (`save_event`).
*   **Rationale**: Records an immutable ISO-8601 UTC `created_at` string (`YYYY-MM-DDTHH:MM:SS.ffffffZ`) when a new event is created, paginates the query for previously active events when toggling `active = 'Y'`, and isolates active-status updates from event creation so legacy records without `created_at` are never stamped with today's timestamp when activated or deactivated.
*   **Proposed Changes**:
    *   Import `datetime` and `timezone` from the standard library `datetime` module.
    *   Define signature `get_utc_timestamp() -> str` returning the current UTC timestamp formatted as `YYYY-MM-DDTHH:MM:SS.ffffffZ`.
    *   Define signature `set_event_active_status(business_name: str, event_name: str, active: str) -> dict` that executes `table.update_item` on key `(business_name, event_name)` with `UpdateExpression = "SET active = :act"`, `ExpressionAttributeValues = {":act": active}`, and `ReturnValues = "ALL_NEW"`.
    *   Update signature `upsert_item(item: dict, is_creation: bool = True) -> dict`:
        *   When `is_creation` is `True` (`active == 'N'`), execute `table.update_item` with `UpdateExpression = "SET friendly_name = :fn, event_url = :url, active = :act, created_at = if_not_exists(created_at, :ca)"`, binding `:ca` to `item["created_at"]`, and `ReturnValues = "ALL_NEW"`.
        *   When `is_creation` is `False` (`active == 'Y'`), execute `table.update_item` with `UpdateExpression = "SET friendly_name = :fn, event_url = :url, active = :act"` (omitting `created_at`) and `ReturnValues = "ALL_NEW"`.
    *   In `lambda_handler(event, context)`:
        *   When `active_status == 'Y'`, query DynamoDB for all items with `business_name = :bn` and `FilterExpression = 'active = :active'`, looping while `LastEvaluatedKey` is present in the response. For each returned item whose `event_name` differs from the target `event_name`, call `set_event_active_status(business_name, old_item['event_name'], 'N')`.
        *   Construct `new_event` (including `created_at: get_utc_timestamp()` when `active_status == 'N'`) and call `upsert_item(new_event, is_creation=(active_status == 'N'))`.

##### 2. `lambda_backend/get_events/getEvents.py` (Modify)

*   **Type / Scope**: Python AWS Lambda Handler (`get_events`).
*   **Rationale**: Paginates DynamoDB `table.query` across the 1 MB page limit so tenants with hundreds or thousands of events receive their complete metadata list (`event_name`, `friendly_name`, `active`, `event_url`, `created_at`).
*   **Proposed Changes**:
    *   In `lambda_handler(event, context)`, initialize `items = []` before the `try:` block, and replace the single `table.query(...)` call with a `while True` loop that appends each page via `items.extend(response.get('Items', []))` and passes `ExclusiveStartKey = response['LastEvaluatedKey']` on subsequent calls until `'LastEvaluatedKey'` is absent from `response`.

##### 3. `lambda_backend/nlp-query-pageload/nlpQueryPageLoad.py` (Modify)

*   **Type / Scope**: Python AWS Lambda Handler (`nlp-query-pageload`).
*   **Rationale**: Paginates `s3.list_objects_v2` using `NextContinuationToken` so businesses with more than 1,000 S3 event folders receive all folder prefixes rather than truncating at 1,000.
*   **Proposed Changes**:
    *   In `list_subfolders(prefix: str) -> list[str]`, wrap `s3.list_objects_v2(Bucket=bucket_name, Delimiter='/', Prefix=prefix, ...)` in a `while True` loop that appends non-`'archive'` folder names from `CommonPrefixes` and advances `ContinuationToken = response['NextContinuationToken']` while `response.get('IsTruncated')` is truthy.

##### 4. `lambda_backend/test_event_lambdas.py` (Create)

*   **Type / Scope**: Python `unittest` Test Suite (Backend Lambdas).
*   **Rationale**: Validates pagination and `created_at` isolation across `saveEvent.py`, `getEvents.py`, and `nlpQueryPageLoad.py` without requiring live AWS credentials.
*   **Proposed Changes**:
    *   Before importing the Lambda modules, set `os.environ.setdefault('table_name', 'test-events-table')`, `os.environ.setdefault('bucket_name', 'test-bucket')`, and `os.environ.setdefault('AWS_DEFAULT_REGION', 'us-west-2')`, and load `saveEvent.py`, `getEvents.py`, and `nlpQueryPageLoad.py` (located under the hyphenated `lambda_backend/nlp-query-pageload/` directory) using `importlib.util.spec_from_file_location` inside `unittest.mock.patch('boto3.resource')` and `unittest.mock.patch('boto3.client')` contexts.
    *   Add `unittest.TestCase` tests patching `saveEvent.table`, `nlpQueryPageLoad.s3`, and `getEvents.boto3.resource` to verify:
        *   `saveEvent.py` writes an ISO-8601 UTC `created_at` string with `if_not_exists(created_at, :ca)` when `active == 'N'` and serializes via `json.dumps()` without `Decimal` errors.
        *   `saveEvent.py` paginates the active-events query when `active == 'Y'` and updates `active = 'N'` on old active events without adding or modifying `created_at`.
        *   `getEvents.py` initializes `items = []` and follows `LastEvaluatedKey` across multiple DynamoDB query pages.
        *   `nlpQueryPageLoad.py` follows `NextContinuationToken` across multiple S3 `list_objects_v2` pages and excludes `'archive'`.
*   **Phase 1 Verification Checkpoint**: `python3 -m unittest lambda_backend/test_event_lambdas.py`

#### Phase 2: Frontend Search, Join & Pinning Utility

##### 5. `src/utils/eventSearch.js` (Create)

*   **Type / Scope**: JavaScript Pure Utility Module (Folder Filtering, Client-Side Join, Sorting, Fuzzy Scoring, and Bounded Slicing/Pinning).
*   **Rationale**: Isolates the S3 folder filter, client-side S3 + DynamoDB inner join, `created_at` descending / alphabetical fallback comparator, 4-tier fuzzy search scorer, and 5-button slice with pinned active selection into a pure module that `src/Events_summary.js` consumes and `src/App.test.js` unit-tests directly.
*   **Proposed Changes**:
    *   Export constant `MAX_VISIBLE_EVENTS = 5`.
    *   Export function `isValidEventFolder(folderName: string): boolean`: returns `false` for empty strings, `'archive'`, `'vanilla'`, or 8-character numeric strings (`/^\d{8}$/`) that represent a valid calendar date (parsed as `year = Number(folderName.slice(0, 4))`, `month = Number(folderName.slice(4, 6))`, `day = Number(folderName.slice(6, 8))`, where `month >= 1 && month <= 12 && day >= 1 && day <= 31` and `const d = new Date(year, month - 1, day)` satisfies `d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day`); returns `true` otherwise.
    *   Export function `compareEvents(a: EventItem, b: EventItem): number`: orders items with non-null `created_at` before items with `created_at === null`; compares two timestamped items via `b.created_at.localeCompare(a.created_at)` with tie-breaker `a.event_name.localeCompare(b.event_name)`; compares two null-timestamped items via `a.event_name.localeCompare(b.event_name)`.
    *   Export function `joinAndSortEvents(s3Subfolders: string[], dynamoEvents: Array<object>): Array<EventItem>`: builds a `Map` keyed by normalized `event_name` (`item.event_name || item.friendly_name.replace(/\s+/g, '').toLowerCase()`), filters `s3Subfolders` via `isValidEventFolder`, maps each valid S3 folder to `{ event_name: folder, friendly_name: meta?.friendly_name || folder, created_at: meta?.created_at || null }`, and returns a new array sorted with `compareEvents`.
    *   Export function `boundedLevenshtein(a: string, b: string, maxDist: number): number`: calculates the edit distance between strings `a` and `b`, returning `maxDist + 1` early if `Math.abs(a.length - b.length) > maxDist` or if all cells in the current dynamic programming row exceed `maxDist`.
    *   Export function `scoreEventMatch(eventItem: EventItem, rawQuery: string): number`: normalizes `q = rawQuery.trim().toLowerCase().replace(/\s+/g, ' ')` and `qCompact = q.replace(/\s+/g, '')`, and evaluates `friendlyLower = eventItem.friendly_name.toLowerCase()`, `friendlyTokens = friendlyLower.split(/[\s\-_]+/).filter(Boolean)`, and `nameLower = eventItem.event_name.toLowerCase()` across four tiers:
        *   Tier 1 (`100`): `friendlyLower === q || nameLower === qCompact`.
        *   Tier 2 (`85`): `friendlyLower.startsWith(q) || nameLower.startsWith(qCompact) || friendlyTokens.some(tok => tok.startsWith(q))`.
        *   Tier 3 (`70`): `friendlyLower.includes(q) || nameLower.includes(qCompact)` or every token `qt` in `q.split(' ')` satisfies `friendlyLower.includes(qt) || nameLower.includes(qt)`.
        *   Tier 4 (`50`): Every query token `qt` in `q.split(' ')` has `qt.length >= 3` (with `maxDist = qt.length <= 4 ? 1 : 2`) and satisfies either (a) `friendlyLower.includes(qt) || nameLower.includes(qt)`, (b) `boundedLevenshtein(qt, word, maxDist) <= maxDist` for at least one `word` in `friendlyTokens`, or (c) `boundedLevenshtein(qt, win, maxDist) <= maxDist` for at least one contiguous substring window `win` of length `Math.max(1, qt.length - 1)`, `qt.length`, or `qt.length + 1` within `nameLower`.
        *   Returns `0` otherwise.
    *   Export function `getVisibleEvents(allEvents: Array<EventItem>, searchQuery: string, activeEventName: string | null, limit: number = MAX_VISIBLE_EVENTS): { visibleEvents: Array<EventItem>, totalMatches: number, isSearching: boolean }`:
        *   When `searchQuery.trim() === ''`, sets `matchedEvents = allEvents` and `isSearching = false`.
        *   When `searchQuery.trim() !== ''`, filters `allEvents` to items with `scoreEventMatch(item, searchQuery) > 0`, sorts by score descending then `compareEvents`, and sets `isSearching = true`.
        *   Slices `visibleEvents = matchedEvents.slice(0, limit)`.
        *   If `activeEventName` is non-null and not present in `visibleEvents`, finds the matching item in `allEvents` and appends it to `visibleEvents`.

##### 6. `src/App.test.js` (Modify)

*   **Type / Scope**: Jest Unit Test Suite (Frontend).
*   **Rationale**: Replaces the broken boilerplate test (`renders learn react link`) with unit tests covering `src/utils/eventSearch.js`.
*   **Proposed Changes**:
    *   Add unit test cases verifying:
        *   `isValidEventFolder` excludes `'archive'`, `'vanilla'`, and valid `YYYYMMDD` dates while keeping event folder names and rejecting impossible overflow dates such as `'20240231'`.
        *   `joinAndSortEvents` inner-joins S3 folders with DynamoDB metadata, excludes DynamoDB-only events that lack S3 folders, orders timestamped events newest-first (`created_at` descending), and sorts legacy non-timestamped S3 folders alphabetically after timestamped events.
        *   `scoreEventMatch` ranks exact > prefix > substring/multi-token > typo edit-distance (`<= 1..2`) matches across both `friendly_name` and spaceless `event_name` (including 1-character deletion typos and multi-token mixed exact/typo queries).
        *   `getVisibleEvents` caps default and search results at 5 items and pins `activeEventName` as a 6th item when the active event is outside the top 5 slice.
*   **Phase 2 Verification Checkpoint**: `CI=true npm test -- --watchAll=false src/App.test.js`

#### Phase 3: `Events_summary.js` UI Integration

##### 7. `src/Events_summary.js` (Modify)

*   **Type / Scope**: React Page Component (`/Events_summary`).
*   **Rationale**: Integrates parallel S3 + DynamoDB fetching (`Promise.allSettled`), client-side join and sorting, the search `TextField` and match count indicator, bounded 5-button rendering with pinned active selection, `event_name`-based selection highlighting, and `finally`-based loading state cleanup.
*   **Proposed Changes**:
    *   Import `joinAndSortEvents`, `getVisibleEvents`, and `MAX_VISIBLE_EVENTS` from `./utils/eventSearch`.
    *   Remove `externalData` and `selectedTile` state variables; add `allEvents` (`useState([])`) and `searchQuery` (`useState('')`).
    *   In `useEffect` (`fetchInitialData`), invoke `Promise.allSettled` with the `nlpQueryPageLoad` GET request (`https://xd65osve7l.execute-api.us-west-2.amazonaws.com/Prod?get_events=True&keep_warm=false`) and the `getEvents` GET request (`https://ozzxo9l5r1.execute-api.us-west-2.amazonaws.com/Prod`).
    *   If the S3 request fails, set `errorMsg` and alert; if it succeeds, extract `s3Subfolders` and `dynamoEvents` (defaulting `dynamoEvents` to `[]` if the DynamoDB request rejected), call `setAllEvents(joinAndSortEvents(s3Subfolders, dynamoEvents))`, and clear `errorMsg`. Always call `setPageLoading(false)` in a `finally` block.
    *   Change `handleTileClick1(selectedEventName)` signature to take `selectedEventName` only: set `setEventName(selectedEventName)`, `setSelectedTile2(null)`, `setDateFolders(null)`, `setReviewDate('')`, `setReviewCount(null)`, `setResponseText('')`, `setPosText('')`, and `setNegText('')`, and ensure `setPageLoading(false)` runs inside a `.finally(() => setPageLoading(false))` block.
    *   In `handleTileClick2`, append `.finally(() => setSummaryLoading(false))` to the `axios.post` promise chain so `summaryLoading` is always cleared if the summary request fails.
    *   Compute `{ visibleEvents, totalMatches, isSearching } = getVisibleEvents(allEvents, searchQuery, eventName, MAX_VISIBLE_EVENTS)`.
    *   Replace the `{externalData && (` render guard on Line 374 with `{allEvents.length > 0 && (`. Inside this block, render a search `<TextField>` with placeholder `"Search events by name..."` bound to `searchQuery`, an adjacent `<Button variant="outlined" onClick={() => setSearchQuery('')}>Clear</Button>` when `searchQuery.trim() !== ''`, and a status `<Typography>` when `isSearching` is `true` (`"No matching events found."`, `"Showing top 5 of ${totalMatches} matching events — keep typing to narrow results."`, or `"Showing ${totalMatches} matching event(s)."`).
    *   Render `visibleEvents.map((ev) => ...)` using `key={ev.event_name}`, `variant={eventName === ev.event_name ? "contained" : "outlined"}`, label `{ev.friendly_name}`, and `onClick={() => handleTileClick1(ev.event_name)}`.
*   **Phase 3 Verification Checkpoint**: `npm run build && CI=true npm test -- --watchAll=false`

### Verification Plan

*   **Compilation/Build**: `npm run build` from the repository root must complete with exit code `0`.
*   **Unit Tests**:
    *   Frontend: `CI=true npm test -- --watchAll=false` executing `src/App.test.js`.
    *   Backend: `python3 -m unittest lambda_backend/test_event_lambdas.py`.
*   **Static Analysis & Linting**: `python3 -m py_compile lambda_backend/save_event/saveEvent.py lambda_backend/get_events/getEvents.py lambda_backend/nlp-query-pageload/nlpQueryPageLoad.py lambda_backend/test_event_lambdas.py` and React build lint checks during `npm run build`.
*   **Test Coverage Requirement**: 100% function coverage of `src/utils/eventSearch.js` and all pagination/update branches in `saveEvent.py`, `getEvents.py`, and `nlpQueryPageLoad.py`.
*   **CUJ Scenario Verification (Unit)**: Verify CUJs 1–4 against the unit test suites (5-button default recency slice, fuzzy search over `friendly_name` and `event_name` with 5-result cap, pinned active event when clearing search, and isolated `active` status toggle in `saveEvent.py`).

--------------------------------------------------------------------------------

<!-- Provenance: Indicates initial structural drafting via EGM. -->

*Drafted with EGM*
