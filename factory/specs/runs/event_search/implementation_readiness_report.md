# Goldfish Review Report

**Target:** `/Users/syedjaffry/src/nlp_query_app/docs/designs/event_search.md` (`258..359`)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-implementation-readiness` | completed |
| `egm-codebase-details` | completed |
| `egm-style` | completed |

## Prioritized Findings (Blockers -> Major -> Nits)

### Module-Level `os.environ` and `boto3` Initialization & Hyphenated Path Import in `test_event_lambdas.py` - Severity: Major
* **Reviewer Lens:** `egm-codebase-details`, `egm-implementation-readiness`
* **Affected Scope:** `Lines 333-343` (`#### 7. ../../lambda_backend/test_event_lambdas.py (Create)`)
* **Discrepancy Description**: Line 338 specifies writing `unittest.TestCase` tests "using `unittest.mock.patch` for `boto3`" across `saveEvent.py`, `getEvents.py`, and `nlpQueryPageLoad.py`. In the actual codebase: (1) `lambda_backend/save_event/saveEvent.py` (lines 8–13) executes `dynamodb = boto3.resource('dynamodb')`, `table_name = os.environ['table_name']`, and `table = dynamodb.Table(table_name)` at module import time; (2) `lambda_backend/nlp-query-pageload/nlpQueryPageLoad.py` (lines 6–7) executes `s3 = boto3.client('s3')` and `bucket_name = os.environ['bucket_name']` at module import time and resides in a hyphenated directory (`nlp-query-pageload`) that cannot be imported via a standard dotted Python import path; and (3) only `lambda_backend/get_events/getEvents.py` (lines 35–45) initializes `boto3.resource('dynamodb')` and reads `os.environ['table_name']` inside `lambda_handler`.
* **Rationale & Recommendation**: Patching `boto3` only inside test methods will fail at module import time with `KeyError` (`'table_name'` / `'bucket_name'`) or `botocore.exceptions.NoRegionError`, and will not intercept calls to the pre-bound `saveEvent.table` or `nlpQueryPageLoad.s3` module globals. Update item 7 to specify setting `os.environ.setdefault('table_name', 'test-events-table')`, `os.environ.setdefault('bucket_name', 'test-bucket')`, and `os.environ.setdefault('AWS_DEFAULT_REGION', 'us-west-2')` prior to importing the Lambda modules, loading `nlpQueryPageLoad.py` via `importlib.util.spec_from_file_location` (or `sys.path`), and patching `saveEvent.table`, `nlpQueryPageLoad.s3`, and `getEvents.boto3.resource`.

### Missing Incremental Phasing and Verification Checkpoints - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness`
* **Affected Scope:** `Lines 258-343` (`## Detailed Implementation Plan`)
* **Discrepancy Description**: The Implementation Readiness Standard (`## Phasing & Checkpoints`) requires partitioning the implementation plan into logical, incremental phases that each leave the codebase in a stable, buildable, and testable state. Lines 258–343 list 7 target files in a flat sequence without phase boundaries or intermediate verification checkpoints.
* **Rationale & Recommendation**: Partition the implementation plan into explicit incremental phases with build/test checkpoints: (1) **Phase 1: Backend Lambda Pagination & Timestamp Isolation** (`saveEvent.py`, `getEvents.py`, `nlpQueryPageLoad.py`, and `lambda_backend/test_event_lambdas.py`, verified via `python3 -m unittest lambda_backend/test_event_lambdas.py`); (2) **Phase 2: Frontend Search & Join Utility** (`src/utils/eventSearch.js` and `src/App.test.js`, verified via `CI=true npm test -- --watchAll=false`); and (3) **Phase 3: `Events_summary.js` UI Integration** (`src/Events_summary.js` and component/build verification via `npm run build`).

### Incomplete State Cleanup and Legacy `externalData` Render Gate in `src/Events_summary.js` - Severity: Major
* **Reviewer Lens:** `egm-codebase-details`, `egm-implementation-readiness`
* **Affected Scope:** `Lines 308-321` (`#### 5. ../../src/Events_summary.js (Modify)`)
* **Discrepancy Description**: Comparing the proposed changes against `src/Events_summary.js` leaves three implementation gaps:
  1. `src/Events_summary.js` currently declares `const [externalData, setExternalData] = useState(null)` (line 106) and gates the event button container on `{externalData && (<Box ...>)}` (line 374). Line 316 replaces `setExternalData(res.data)` with `setAllEvents(joinAndSortEvents(...))`, but lines 314–320 do not specify removing `externalData` state or updating the `{externalData && ...}` render guard.
  2. In `handleTileClick1(selectedEventName)` (line 317), the plan resets `selectedTile2`, `dateFolders`, `summary`, and `recommendations`, but omits resetting `reviewDate` (`setReviewDate('')`) and `reviewCount` (`setReviewCount(null)`). Because `src/components/Dashboard.js` (line 111) displays `Summary of {reviewCount} comments`, switching events leaves stale comment counts on screen. In addition, `handleTileClick2` (lines 194–228 of `src/Events_summary.js`) only calls `setSummaryLoading(false)` in `.then()` rather than `.finally()`.
  3. Line 319 requires "a clear button when `searchQuery` is non-empty" without specifying its component props or label.
* **Rationale & Recommendation**: Update item 5 to: (1) remove `externalData` state and gate the search controls and event buttons container on `allEvents.length > 0`; (2) reset `setReviewDate('')` and `setReviewCount(null)` inside `handleTileClick1`, and move `setSummaryLoading(false)` into a `.finally()` block in `handleTileClick2`; and (3) specify the exact clear button markup (for example, an inline MUI `<Button variant="outlined" onClick={() => setSearchQuery('')}>Clear</Button>` or `InputAdornment` with `aria-label="Clear search"`).

### Ambiguous Calendar Date Validation and Sliding-Window Edit-Distance Edge Cases in `src/utils/eventSearch.js` - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness`
* **Affected Scope:** `Lines 291-307` (`#### 4. ../../src/utils/eventSearch.js (Create)`)
* **Discrepancy Description**: Two algorithmic specifications in `src/utils/eventSearch.js` leave edge-case behavior open to implementer interpretation under the Zero-Decision Rule:
  1. In `isValidEventFolder(folderName)` (line 297, cross-referenced with line 188), JavaScript's `new Date(year, month - 1, day)` rolls over out-of-range months and days rather than returning `NaN` (so any `/^\d{8}$/` string produces `!isNaN(date.getTime()) === true` unless its `getFullYear()`, `getMonth()`, and `getDate()` values are compared back to the parsed integers).
  2. In `scoreEventMatch` Tier 4 (line 301, cross-referenced with line 208), checking sliding windows of only length `qt.length` against a spaceless `event_name` (such as `"winterclassic2024"`) fails on single-character deletion typos (for example, `"winer"` of length 5 against `"winter"` of length 6 has edit distance 2 against every 5-character window in `"winterclassic2024"`). Furthermore, multi-token queries combining an exact/prefix token with a typo token (such as `"winter clasic"` or `"wi clasic"`) require Tier 4's per-token check to accept substring/prefix matches alongside edit-distance matches.
* **Rationale & Recommendation**: Specify that `isValidEventFolder` checks `/^\d{8}$/` with `month >= 1 && month <= 12 && day >= 1 && day <= 31` and verifies `d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day`. For `scoreEventMatch` Tier 4, specify that each query token `qt` matches if it is a substring of `friendlyLower` or `nameLower`, or within `maxDist` of any token in `friendlyTokens` or any sliding window of length `qt.length - 1`, `qt.length`, or `qt.length + 1` in `nameLower`.

### Uninitialized `items` Variable Before `try` Block in `getEvents.py` - Severity: Nit
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** `Lines 277-283` (`#### 2. ../../lambda_backend/get_events/getEvents.py (Modify)`)
* **Discrepancy Description**: In `lambda_backend/get_events/getEvents.py` (lines 48–67), `items` is currently assigned only inside the `try` block while the `except Exception as e:` block logs the exception and falls through to `json.dumps(items)` on line 67. Line 282 states that the `while True` loop accumulates `response.get('Items', [])` into `items`, without explicitly stating that `items = []` is initialized before `try:`.
* **Rationale & Recommendation**: Specify in item 2 that `items = []` is initialized prior to the `try` block so that an exception on the first query page returns an empty JSON array `[]` instead of raising `UnboundLocalError`.

### Non-Repository-Relative File Paths and Uncalibrated E2E Verification Claim - Severity: Nit
* **Reviewer Lens:** `egm-style`, `egm-implementation-readiness`
* **Affected Scope:** `Lines 260-353` (`### Target Files to Create/Modify` and `### Verification Plan`)
* **Discrepancy Description**:
  1. Target file headings (lines 262, 277, 284, 291, 308, 322, 333) use document-relative `../../` paths, whereas the Verification Plan (lines 346–351) mixes a machine-local absolute path (`/Users/syedjaffry/src/nlp_query_app`), `./src/App.test.js`, and repo-relative `lambda_backend/...` paths. The Implementation Readiness Standard (`Target Scope & File Boundary`) requires exact repository-relative file paths.
  2. Line 352 labels the final verification bullet `E2E/Integration: Verify CUJs 1–4 against the test suite...` (`CALIBRATE`), whereas the planned test suites (`src/App.test.js` and `lambda_backend/test_event_lambdas.py`) are unit tests over pure functions and mocked `boto3` calls rather than end-to-end browser/API integration tests.
* **Rationale & Recommendation**: Normalize all target file paths to repository-relative paths (`lambda_backend/save_event/saveEvent.py`, `src/utils/eventSearch.js`, etc.), replace `/Users/syedjaffry/src/nlp_query_app` on line 346 with "the repository root", and calibrate (`CALIBRATE`) line 352 to describe the check accurately as CUJ scenario unit verification across `src/App.test.js` and `lambda_backend/test_event_lambdas.py`.
