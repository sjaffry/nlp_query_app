# Software Factory Architecture & Implementation Plan for `nlp_query_app`

> [!IMPORTANT]
> The **Software Factory pattern** shifts development from interactive, file-by-file prompting to a deterministic, spec-driven production system where autonomous agent pipelines transform **Natural Language Specifications (NLSpecs)** into verified changes validated against a **Digital Twin Universe (DTU)** and **Holdout Scenarios**.

---

## 1. Executive Summary & Current Baseline

`nlp_query_app` already contains early artifacts of the **Specification Stage** ([concepts_brief.md](file:///Users/syedjaffry/src/nlp_query_app/concepts_brief.md), [design_draft.md](file:///Users/syedjaffry/src/nlp_query_app/design_draft.md), and the multi-lens review reports such as [consolidated_review_report.md](file:///Users/syedjaffry/src/nlp_query_app/consolidated_review_report.md)). However, it currently lacks the **execution harness**, **local Digital Twin environment**, and **independent holdout verification loop** required to close the factory loop end-to-end.

Today, running or verifying changes locally hits three architectural bottlenecks:
1. **Hardcoded Cloud Dependencies:** All 7 route components ([src/App.js](file:///Users/syedjaffry/src/nlp_query_app/src/App.js), [src/Events_summary.js](file:///Users/syedjaffry/src/nlp_query_app/src/Events_summary.js), [src/Food_reviews.js](file:///Users/syedjaffry/src/nlp_query_app/src/Food_reviews.js), [src/Create_event.js](file:///Users/syedjaffry/src/nlp_query_app/src/Create_event.js), [src/Ad_hoc_summary.js](file:///Users/syedjaffry/src/nlp_query_app/src/Ad_hoc_summary.js), [src/Conversational_qna.js](file:///Users/syedjaffry/src/nlp_query_app/src/Conversational_qna.js), [src/Court_checkins.js](file:///Users/syedjaffry/src/nlp_query_app/src/Court_checkins.js)) and [src/components/Dashboard.js](file:///Users/syedjaffry/src/nlp_query_app/src/components/Dashboard.js) hardcode live `us-west-2` API Gateway URLs and require a live Amazon Cognito User Pool (`us-west-2_W2pBiCMgs`).
2. **Disconnected Frontend & Backend Codebases:** The Python/Node.js handlers in [lambda_backend/](file:///Users/syedjaffry/src/nlp_query_app/lambda_backend) are deployed via manual Docker/ECR shell scripts (`build.sh`) and cannot be invoked directly by the local React frontend during agentic testing.
3. **Absence of Automated Verification Gates:** [src/App.test.js](file:///Users/syedjaffry/src/nlp_query_app/src/App.test.js) still contains broken Create React App boilerplate (`getByText(/learn react/i)`), and there are no backend unit tests or holdout behavioral scenarios yet.

---

## 2. Target Software Factory Architecture

```mermaid
flowchart TD
    subgraph Pillar1["1. Specification & Adversarial Review Factory"]
        Idea["Feature Intent / Bug Report"] --> Brief["Concept Brief (concepts_brief.md)"]
        Brief --> Draft["NLSpec Draft (docs/specs/<feature>.md)"]
        Draft --> Swarm["Multi-Lens Review Swarm (egm-design, egm-zoom-out, egm-comprehension, egm-implementation-readiness)"]
        Swarm --> Synth["Synthesized Approved NLSpec"]
    end

    subgraph Pillar2["2. Multi-Agent Implementation Pipeline (Attractor Loop)"]
        Synth --> Orchestrator["Factory Orchestrator (run_workflow / cmux + agy)"]
        Orchestrator --> WorkerBE["Backend Worker (lambda_backend/*)"]
        Orchestrator --> WorkerFE["Frontend Worker (src/*)"]
        WorkerBE --> Integrate["Candidate Build Worktree"]
        WorkerFE --> Integrate
    end

    subgraph Pillar3["3. Digital Twin Universe (DTU)"]
        DTUAuth["Cognito Auth Twin (Deterministic JWT & Tenant Groups)"]
        DTUApi["Local API Gateway Twin (Routes to lambda_backend/*.py & Mock LLM)"]
        DTUState["In-Memory S3 + DynamoDB State Seeded per Scenario"]
    end

    subgraph Pillar4["4. Independent Holdout Verification & Convergence"]
        Integrate --> Gate1["Static & Unit Gate (ESLint, Jest, Python unittest)"]
        Gate1 --> Gate2["Holdout Scenario Runner (CUJ Evaluation against DTU + cmux browser)"]
        DTUAuth -.-> Gate2
        DTUApi -.-> Gate2
        DTUState -.-> Gate2
        Gate2 -->|"Failure Trajectory / Diff"| Orchestrator
        Gate2 -->|"100% Scenario Satisfaction"| ReadyPR["Verified Deliverable / Branch"]
    end
```

---

## 3. Required Components to Build the Software Factory

### Component 1: Specification Pipeline & Adversarial Review Harness (`factory/specs/`)

In a Software Factory, **specifications are the primary source of truth**. Every change or improvement begins as a structured NLSpec before any implementation agent touches code.

| Subcomponent | Purpose | Implementation in `nlp_query_app` |
| :--- | :--- | :--- |
| **NLSpec Template & Schema** | Enforces unambiguous contracts: Problem, Goals/Non-Goals, Critical User Journeys (CUJs), Data Model/API Contracts, and file-by-file execution instructions. | Standardize under `docs/specs/<feature_slug>.md` (following the structure already established in [design_draft.md](file:///Users/syedjaffry/src/nlp_query_app/design_draft.md)). |
| **Adversarial Review Swarm (`egm-*`)** | Eliminates architectural flaws, YAGNI bloat, and ambiguity before coding begins. | Orchestrate `egm-design`, `egm-zoom-out`, `egm-comprehension`, `egm-codebase-details`, `egm-inventive-catalyst`, and `egm-implementation-readiness`, aggregated by `egm-synthesizer`. |
| **CUJ Extraction Contract** | Separates public implementation instructions from holdout acceptance criteria. | Every NLSpec must define numbered `CUJ-1..N` blocks with explicit `Given / When / Then` assertions that feed directly into the Holdout Evaluator. |

---

### Component 2: Digital Twin Universe (DTU) (`factory/dtu/`)

Because autonomous agents cannot safely or deterministically test against production AWS Cognito, S3, DynamoDB, or Bedrock, the factory requires a **Digital Twin Universe (DTU)** that emulates all external AWS services locally in memory.

#### 2.1 Centralized API Endpoint Registry (`src/config/apiEndpoints.js`)
Replace hardcoded `https://*.execute-api.us-west-2.amazonaws.com/Prod` URLs across all React components with a single configuration module controlled by `REACT_APP_API_MODE=dtu|aws`:

| Logical Endpoint | Production AWS URL | Local DTU Route (`http://localhost:4000`) | Backing Lambda / Twin |
| :--- | :--- | :--- | :--- |
| `QUERY_PAGELOAD` | `https://xd65osve7l.execute-api.us-west-2.amazonaws.com/Prod` | `GET /pageload/query` | [nlpQueryPageLoad.py](file:///Users/syedjaffry/src/nlp_query_app/lambda_backend/nlp-query-pageload/nlpQueryPageLoad.py) |
| `EVENTS_PAGELOAD` | `https://u1z1f2m7z4.execute-api.us-west-2.amazonaws.com/Prod` | `GET /pageload/events` | [nlpEventsPageLoad.py](file:///Users/syedjaffry/src/nlp_query_app/lambda_backend/nlp-events-pageload/nlpEventsPageLoad.py) |
| `EVENTS_CRUD` | `https://ozzxo9l5r1.execute-api.us-west-2.amazonaws.com/Prod` | `GET,PUT,DELETE /events` | [getEvents.py](file:///Users/syedjaffry/src/nlp_query_app/lambda_backend/get_events/getEvents.py), [saveEvent.py](file:///Users/syedjaffry/src/nlp_query_app/lambda_backend/save_event/saveEvent.py), [deleteEvent.py](file:///Users/syedjaffry/src/nlp_query_app/lambda_backend/delete_event/deleteEvent.py) |
| `LLM_SUMMARY` | `https://foy4lujjik.execute-api.us-west-2.amazonaws.com/Prod` | `GET /llm/summary` | Deterministic Bedrock Summary Twin |
| `ADHOC_SUMMARY` | `https://gcgvfmgyl7.execute-api.us-west-2.amazonaws.com/Prod` | `GET /llm/adhoc-summary` | Deterministic Ad-hoc Summary Twin |
| `LLM_QNA` | `https://yyea5arxea.execute-api.us-west-2.amazonaws.com/Prod` | `GET /llm/qna` | Deterministic RAG Q&A Twin |
| `S3_PRESIGN` | `https://gq1wvizjv4.execute-api.us-west-2.amazonaws.com/Prod` | `GET /s3/presign` + `PUT /s3/upload` | [getS3SignedUrl.js](file:///Users/syedjaffry/src/nlp_query_app/lambda_backend/get-s3-signed-url/getS3SignedUrl.js) + Local S3 Twin |
| `DOWNLOAD_REVIEWS` | `https://vead3g93ib.execute-api.us-west-2.amazonaws.com/Prod` | `GET /reviews/download` | [downloadReviews.py](file:///Users/syedjaffry/src/nlp_query_app/lambda_backend/download-reviews/downloadReviews.py) |
| `COURT_CHECKINS` | `https://hdv5dh94pi.execute-api.us-west-2.amazonaws.com/Prod` | `GET /checkins` | Deterministic Court Check-ins Twin |

#### 2.2 Cognito & Auth Digital Twin (in [src/withAuth.js](file:///Users/syedjaffry/src/nlp_query_app/src/withAuth.js))
* When `REACT_APP_AUTH_MODE=dtu` is set, [src/withAuth.js](file:///Users/syedjaffry/src/nlp_query_app/src/withAuth.js) bypasses the live Cognito network call and injects a deterministic, configurable Cognito session payload (e.g., `cognito:groups: ['acme-tennis', 'tennis-admin']`, `given_name: 'Syed'`, and a validly structured unsigned/mock JWT string that the Python Lambdas' `jwt.get_unverified_claims(token)` in [nlpQueryPageLoad.py](file:///Users/syedjaffry/src/nlp_query_app/lambda_backend/nlp-query-pageload/nlpQueryPageLoad.py#L14) can decode directly!).
* This allows both the React UI and the actual Python Lambda handlers (which decode `event['headers']['Authorization']` via `python-jose`) to execute real end-to-end multi-tenant flows locally with zero live AWS dependencies.

#### 2.3 Stateful In-Memory AWS Twin Server (`factory/dtu/server.py`)
* A lightweight Python HTTP server that intercepts `boto3.client('s3')` and `boto3.resource('dynamodb')` using an in-memory state store (or `unittest.mock` adapter) and invokes the actual `lambda_handler(event, context)` functions in [lambda_backend/](file:///Users/syedjaffry/src/nlp_query_app/lambda_backend).
* Exposes a control endpoint (`POST /__dtu/seed` and `POST /__dtu/reset`) so test harnesses can seed specific scenarios (e.g., 500 events in DynamoDB, 480 S3 folders, legacy un-timestamped events, or simulated 500 errors) in milliseconds.

---

### Component 3: Multi-Agent Execution & Orchestration Harness (`factory/workflows/`)

The orchestration layer coordinates specialized coding agents to implement an approved NLSpec without human intervention during the code-fix cycle.

1. **Programmatic Workflow Scripts (`run_workflow`)**:
   * **`factory/workflows/spec_review.py`**: Runs the parallel Goldfish/EGM review swarm over a draft spec and synthesizes the final implementation plan.
   * **`factory/workflows/implement_spec.py`**:
     * **Phase 1 (Backend + DTU):** Dispatches a backend agent (`workspace="branch"` or `"inherit"`) to implement `lambda_backend/` changes and pass Python unit tests.
     * **Phase 2 (Frontend):** Dispatches a frontend agent to implement `src/` changes and pass Jest unit tests + production build check (`npm run build`).
     * **Phase 3 (Holdout Convergence Loop):** Runs the external Holdout Verifier; if any CUJ fails, feeds the structured failure trace back to the implementation agent for up to $N$ repair iterations.
2. **Interactive Visual Factory via `cmux` + `agy` (`factory/scripts/cmux_factory.sh`)**:
   * For observable local runs, spawns dedicated `cmux` panes for:
     * **Pane 1:** Local React App + DTU Server (`npm run start:dtu`)
     * **Pane 2:** Live `cmux browser` surface inspecting the UI
     * **Pane 3 & 4:** Parallel `agy` worker instances executing backend/frontend tasks and reporting completion back to the coordinator.

---

### Component 4: Independent Verification & Holdout Scenario Suite (`factory/holdouts/`)

To prevent circular validation ("reward hacking" where an agent writes weak tests to pass its own buggy code), verification is separated into **Developer Self-Checks** and **Isolated Holdout Scenarios**.

| Verification Tier | Visibility to Coding Agents | Tooling & Scope |
| :--- | :--- | :--- |
| **Tier 1: Static & Build Gate** | Visible (agents run this continuously) | `npm run build` (zero webpack/syntax errors) and Python syntax/import validation across `lambda_backend/`. |
| **Tier 2: Unit Test Gate** | Visible (defined in NLSpec) | `python3 -m unittest` for Lambda pagination/timestamp logic (`lambda_backend/test_event_lambdas.py`) and Jest (`npm test -- --watchAll=false`) for React utilities (`src/utils/eventSearch.test.js`). |
| **Tier 3: Holdout Behavioral Scenarios** | **Read-Only / Isolated from Coding Agents** (`factory/holdouts/`) | Automated scenario runner that seeds the DTU (`POST /__dtu/seed`) with edge-case datasets (e.g., >1,000 S3 folders, 1 MB+ DynamoDB pages, legacy events without `created_at`, transient DynamoDB 500 failure) and drives the live browser (`cmux browser` snapshot/eval) to verify every Critical User Journey end-to-end. |
| **Tier 4: LLM-as-a-Judge UI/UX Satisfaction** | Isolated Evaluator Agent | Independent verifier agent inspects `cmux browser` screenshots and DOM snapshots against the NLSpec's visual and ergonomic requirements (e.g., max 6 rendered event buttons, pinned selection state, responsive drawer). |

---

## 4. Phased Implementation Roadmap

```mermaid
flowchart LR
    P1["Phase 1: Spec Pipeline & EGM Review Harness"] --> P2["Phase 2: DTU & Auth/API Layer"]
    P2 --> P3["Phase 3: Test & Holdout Harness"]
    P3 --> P4["Phase 4: Implementation Orchestrator"]
    P4 --> P5["Phase 5: First End-to-End Factory Run"]
```

### Phase 1: Build the Specification Pipeline & Adversarial Review Harness (`factory/specs/`)
While the repo contains the *outputs* of a previous one-off spec review in the root directory ([concepts_brief.md](file:///Users/syedjaffry/src/nlp_query_app/concepts_brief.md), [design_draft.md](file:///Users/syedjaffry/src/nlp_query_app/design_draft.md), [consolidated_review_report.md](file:///Users/syedjaffry/src/nlp_query_app/consolidated_review_report.md)), the **repeatable machinery** to author, review, validate, and extract holdouts from future specs does not yet exist in the repo. Phase 1 builds:
1. **NLSpec Template (`factory/specs/template.md`) & Archive Cleanup:** Organize the loose root-level review artifacts into `factory/specs/runs/event_search/` and establish `docs/specs/<feature_slug>.md` as the canonical spec location.
2. **Spec Structural Linter & Holdout CUJ Extractor (`factory/specs/validate_spec.py`):** A script that validates required sections (`Overview`, `The Problem`, `Goals`, `Non-Goals`, `Critical User Journeys`, `Technical Plan`, phased `Detailed Implementation Plan` with verification checkpoints) and automatically extracts the `CUJ` `Given / When / Then` blocks into `factory/holdouts/specs/<feature_slug>.json` for the Holdout Evaluator.
3. **Executable Adversarial Review Workflow (`factory/workflows/spec_pipeline.py`):** A `run_workflow` script that takes a feature request or draft spec, orchestrates the multi-stage Goldfish/EGM subagent swarm (`egm-zoom-out`, `egm-inventive-catalyst`, `egm-comprehension`, `egm-design`, `egm-structural`, `egm-style`, `egm-implementation-readiness`, `egm-codebase-details`, and `egm-synthesizer`), applies revisions to the spec until **0 Blockers and 0 Majors** remain, and gates entry into the implementation pipeline via `validate_spec.py`.

### Phase 2: Build the Digital Twin Universe (DTU) & Configurable Auth/API Layer (`factory/dtu/`)
1. Create `src/config/apiEndpoints.js` and replace the hardcoded API Gateway URLs in [src/App.js](file:///Users/syedjaffry/src/nlp_query_app/src/App.js), [src/Events_summary.js](file:///Users/syedjaffry/src/nlp_query_app/src/Events_summary.js), [src/Food_reviews.js](file:///Users/syedjaffry/src/nlp_query_app/src/Food_reviews.js), [src/Create_event.js](file:///Users/syedjaffry/src/nlp_query_app/src/Create_event.js), [src/Ad_hoc_summary.js](file:///Users/syedjaffry/src/nlp_query_app/src/Ad_hoc_summary.js), [src/Conversational_qna.js](file:///Users/syedjaffry/src/nlp_query_app/src/Conversational_qna.js), [src/Court_checkins.js](file:///Users/syedjaffry/src/nlp_query_app/src/Court_checkins.js), and [src/components/Dashboard.js](file:///Users/syedjaffry/src/nlp_query_app/src/components/Dashboard.js).
2. Add `REACT_APP_AUTH_MODE=dtu` support in [src/withAuth.js](file:///Users/syedjaffry/src/nlp_query_app/src/withAuth.js) so the UI can be viewed and tested locally without requiring live Cognito credentials.
3. Build `factory/dtu/server.py` to serve the 9 API Gateway endpoints locally, backed by the real Python Lambda handlers in [lambda_backend/](file:///Users/syedjaffry/src/nlp_query_app/lambda_backend) and an in-memory S3/DynamoDB/Bedrock state store.

### Phase 3: Build the Verification & Holdout Scenario Harness (`factory/holdouts/`)
1. Replace the broken CRA boilerplate test in [src/App.test.js](file:///Users/syedjaffry/src/nlp_query_app/src/App.test.js) with a real smoke test suite.
2. Create `factory/holdouts/run_holdouts.py` to consume the extracted CUJ contracts (`factory/holdouts/specs/<feature_slug>.json`), seed the DTU (`POST /__dtu/seed`), and execute the Critical User Journeys (CUJ 1–4 from [design_draft.md](file:///Users/syedjaffry/src/nlp_query_app/design_draft.md#L46-L71) plus baseline smoke CUJs for all 7 routes).

### Phase 4: Build the Multi-Agent Implementation Orchestrator (`factory/workflows/implement_spec.py`)
1. Create `factory/workflows/implement_spec.py` (for `run_workflow` and/or `cmux` + `agy` workers) that ingests a validated NLSpec (`validate_spec.py` pass), dispatches Backend and Frontend implementation agents, runs unit + build + holdout gates, and loops until 100% of holdout scenarios pass.

### Phase 5: Execute the First Full Factory Run
1. Validate [docs/designs/event_search.md](file:///Users/syedjaffry/src/nlp_query_app/docs/designs/event_search.md) through `validate_spec.py`, feed it into `implement_spec.py`, and verify all 4 CUJs live in the `cmux` browser pane.

---

## 5. Key Decisions for Alignment

1. **Local Auth & Backend Twin Mode (`REACT_APP_AUTH_MODE=dtu`):** Should we enable the DTU auth bypass and local API twin by default for local development (`npm run start:dtu`) so you can immediately browse and interact with all 7 screens locally in the `cmux` browser without needing live AWS Cognito/API Gateway sessions?
2. **Orchestration Runtime Preference:** Do you prefer running the factory's multi-agent coding workers via Antigravity's built-in `run_workflow` Python orchestrator, via visible `cmux` panes running `agy` instances, or supporting both?
