"""ADK 2.0 Graph Workflow implementation of the EGM Adversarial Spec Pipeline.

Equivalent to `factory/workflows/spec_pipeline.py`, expressed declaratively
using Google ADK 2.0's `Workflow`, `JoinNode`, `Agent`, `Event`, and explicit
graph edges (fan-out/fan-in barriers, conditional convergence routing, and a
back-edge revision loop).

Requires `google-adk>=2.0.0` and `pydantic>=2.0.0` at runtime.
"""

from __future__ import annotations

import os
import subprocess
from pathlib import Path
from typing import Any

from google.adk import Event
from google.adk.agents import Agent
from google.adk.workflow import END, START, JoinNode, Workflow
from pydantic import BaseModel, Field

EGM_PLUGIN_DIR = Path(
    os.environ.get("EGM_PLUGIN_DIR", "/Users/syedjaffry/.gemini/config/plugins/egm")
)
EGM_AGENTS_DIR = EGM_PLUGIN_DIR / "agents"
EGM_STANDARDS_DIR = EGM_PLUGIN_DIR / "resources" / "document_standards"
DEFAULT_MODEL = os.environ.get("ADK_SPEC_MODEL", "gemini-2.5-flash")


class ReviewerFindings(BaseModel):
    """Structured findings returned by each Goldfish reviewer agent."""

    reviewer: str = Field(description="EGM reviewer persona name.")
    findings_markdown: str = Field(
        description="Markdown findings tagged with 🔴 Blocker, 🟡 Major, or 🟢 Nit."
    )


class SynthesisReport(BaseModel):
    """Consolidated review summary produced by egm-synthesizer."""

    blockers: int = Field(description="Total deduplicated 🔴 Blocker count.")
    majors: int = Field(description="Total deduplicated 🟡 Major count.")
    nits: int = Field(description="Total deduplicated 🟢 Nit count.")
    report_path: str = Field(description="Path to the consolidated Markdown report.")
    summary: str = Field(description="Concise summary of critical findings.")


class RevisionResult(BaseModel):
    """Result of drafting or revising the NLSpec in the Elephant context."""

    updated_spec_path: str = Field(description="Path to the written/updated NLSpec.")
    changes_summary: str = Field(description="Summary of applied spec changes.")


def _load_egm_instruction(
    agent_filename: str,
    *,
    standard_name: str | None = None,
    extra: str = "",
) -> str:
    """Load an EGM Goldfish persona prompt and optional document standard."""
    agent_path = EGM_AGENTS_DIR / agent_filename
    persona = (
        agent_path.read_text(encoding="utf-8")
        if agent_path.is_file()
        else f"Act as the EGM `{agent_filename}` reviewer persona."
    )
    parts = [
        persona,
        "Read the target specification at `{spec_path}` directly from disk.",
    ]
    if standard_name:
        std_path = EGM_STANDARDS_DIR / f"{standard_name}.md"
        if std_path.is_file():
            parts.append(f"## Document Standard ({standard_name})\n\n{std_path.read_text(encoding='utf-8')}")
        else:
            parts.append(f"Apply the `{standard_name}` document standard.")
    if extra:
        parts.append(extra)
    return "\n\n".join(parts)


# ---------------------------------------------------------------------------
# Graph Nodes: Function / Router Nodes
# ---------------------------------------------------------------------------


def entry_router(ctx: Any) -> Event:
    """Route to initial drafting if `spec_path` is unset, else start Stage 5."""
    state = getattr(ctx, "state", {})
    state.setdefault("iteration", 1)
    state.setdefault("max_iterations", 3)
    if state.get("spec_path"):
        spec_path = Path(state["spec_path"])
        state.setdefault("feature_slug", spec_path.stem)
        return Event(route="REVIEW")
    if not state.get("feature_request") or not state.get("feature_slug"):
        raise ValueError(
            "Session state must provide `spec_path` or both `feature_request` and `feature_slug`."
        )
    state["spec_path"] = f"docs/specs/{state['feature_slug']}.md"
    return Event(route="DRAFT")


def stage5_dispatch(ctx: Any) -> Event:
    """Ensure run directory exists and fan out Stage 5 reviewers."""
    state = getattr(ctx, "state", {})
    slug = state["feature_slug"]
    iteration = int(state.get("iteration", 1))
    run_dir = Path("factory/specs/runs") / slug
    run_dir.mkdir(parents=True, exist_ok=True)
    state["consolidated_report_path"] = str(
        run_dir / f"consolidated_review_round_{iteration}.md"
    )
    return Event(output={"spec_path": state["spec_path"], "iteration": iteration})


def convergence_router(ctx: Any) -> Event:
    """Check Blocker/Major counts; loop back to revise or proceed to validation."""
    state = getattr(ctx, "state", {})
    report = state.get("synthesis_report", {})
    if isinstance(report, BaseModel):
        blockers, majors = report.blockers, report.majors
    else:
        blockers = int(report.get("blockers", 0))
        majors = int(report.get("majors", 0))

    if blockers == 0 and majors == 0:
        return Event(route="VALIDATE")

    iteration = int(state.get("iteration", 1))
    max_iterations = int(state.get("max_iterations", 3))
    if iteration >= max_iterations:
        raise RuntimeError(
            f"Spec review did not converge within {max_iterations} rounds: "
            f"{blockers} blocker(s), {majors} major(s) remain."
        )

    state["iteration"] = iteration + 1
    return Event(route="REVISE")


def validate_spec_node(ctx: Any) -> Event:
    """Gate entry into implementation using `factory/specs/validate_spec.py`."""
    state = getattr(ctx, "state", {})
    spec_path = state["spec_path"]
    slug = state["feature_slug"]
    proc = subprocess.run(
        ["python3", "factory/specs/validate_spec.py", spec_path, "--slug", slug],
        capture_output=True,
        text=True,
        check=False,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"validate_spec.py failed:\n{proc.stderr}")
    return Event(
        output={
            "spec_path": spec_path,
            "feature_slug": slug,
            "validation_output": proc.stdout.strip(),
        }
    )


# ---------------------------------------------------------------------------
# Graph Nodes: Elephant & Goldfish Agents
# ---------------------------------------------------------------------------

draft_spec_agent = Agent(
    name="draft_spec_agent",
    model=DEFAULT_MODEL,
    instruction=(
        "Draft a complete NLSpec at `{spec_path}` following `factory/specs/template.md` "
        "for the feature request in `{feature_request}`."
    ),
    output_schema=RevisionResult,
    output_key="draft_result",
)

# Stage 5: Initial Zoom Out
egm_zoom_out_stage5 = Agent(
    name="egm_zoom_out_stage5",
    model=DEFAULT_MODEL,
    instruction=_load_egm_instruction("zoom_out.md", standard_name="zoom-out-standard"),
    output_schema=ReviewerFindings,
    output_key="stage5_zoom_out",
)

egm_inventive_catalyst = Agent(
    name="egm_inventive_catalyst",
    model=DEFAULT_MODEL,
    instruction=_load_egm_instruction(
        "inventive_catalyst.md", standard_name="zoom-out-standard"
    ),
    output_schema=ReviewerFindings,
    output_key="stage5_inventive_catalyst",
)

# Stage 6: Comprehension Test (zero-context, no document standard)
egm_comprehension = Agent(
    name="egm_comprehension",
    model=DEFAULT_MODEL,
    instruction=_load_egm_instruction(
        "comprehension.md",
        standard_name=None,
        extra="Evaluate self-containment without external context. Include a brief paraphrase followed by findings.",
    ),
    output_schema=ReviewerFindings,
    output_key="stage6_comprehension",
)

# Stage 7: Critic Review
egm_design = Agent(
    name="egm_design",
    model=DEFAULT_MODEL,
    instruction=_load_egm_instruction(
        "design_critic.md", standard_name="feature-spec-standard"
    ),
    output_schema=ReviewerFindings,
    output_key="stage7_design",
)

egm_structural = Agent(
    name="egm_structural",
    model=DEFAULT_MODEL,
    instruction=_load_egm_instruction(
        "structural.md", standard_name="feature-spec-standard"
    ),
    output_schema=ReviewerFindings,
    output_key="stage7_structural",
)

egm_style_spec = Agent(
    name="egm_style_spec",
    model=DEFAULT_MODEL,
    instruction=_load_egm_instruction("style.md", standard_name=None),
    output_schema=ReviewerFindings,
    output_key="stage7_style",
)

# Stage 8: Intermediate Zoom Out
egm_zoom_out_stage8 = Agent(
    name="egm_zoom_out_stage8",
    model=DEFAULT_MODEL,
    instruction=_load_egm_instruction(
        "zoom_out.md",
        standard_name="zoom-out-standard",
        extra="Perform Intermediate Zoom Out after comprehension and critic stages.",
    ),
    output_schema=ReviewerFindings,
    output_key="stage8_zoom_out",
)

# Stage 9: Implementation Readiness Test
egm_implementation_readiness = Agent(
    name="egm_implementation_readiness",
    model=DEFAULT_MODEL,
    instruction=_load_egm_instruction(
        "implementation_readiness.md",
        standard_name="implementation-readiness-standard",
    ),
    output_schema=ReviewerFindings,
    output_key="stage9_impl_readiness",
)

egm_codebase_details = Agent(
    name="egm_codebase_details",
    model=DEFAULT_MODEL,
    instruction=_load_egm_instruction(
        "codebase_details.md",
        standard_name="implementation-readiness-standard",
    ),
    output_schema=ReviewerFindings,
    output_key="stage9_codebase_details",
)

egm_style_plan = Agent(
    name="egm_style_plan",
    model=DEFAULT_MODEL,
    instruction=_load_egm_instruction("style.md", standard_name=None),
    output_schema=ReviewerFindings,
    output_key="stage9_style",
)

# Synthesizer & Elephant Revision
egm_synthesizer = Agent(
    name="egm_synthesizer",
    model=DEFAULT_MODEL,
    instruction=_load_egm_instruction(
        "synthesizer.md",
        extra=(
            "Consolidate all stage findings from session state (`stage5_zoom_out`, "
            "`stage5_inventive_catalyst`, `stage6_comprehension`, `stage7_design`, "
            "`stage7_structural`, `stage7_style`, `stage8_zoom_out`, "
            "`stage9_impl_readiness`, `stage9_codebase_details`, `stage9_style`), "
            "write the consolidated Markdown report to `{consolidated_report_path}`, "
            "and return exact counts for `blockers`, `majors`, and `nits`."
        ),
    ),
    output_schema=SynthesisReport,
    output_key="synthesis_report",
)

revise_spec_agent = Agent(
    name="revise_spec_agent",
    model=DEFAULT_MODEL,
    instruction=(
        "Read `{consolidated_report_path}` and `{spec_path}`. Resolve every "
        "🔴 Blocker and 🟡 Major finding directly in `{spec_path}` while preserving "
        "all required NLSpec sections from `factory/specs/template.md`."
    ),
    output_schema=RevisionResult,
    output_key="revision_result",
)

# ---------------------------------------------------------------------------
# Join Barriers & ADK 2.0 Graph Workflow Definition
# ---------------------------------------------------------------------------

join_stage5 = JoinNode(name="join_stage5")
join_stage7 = JoinNode(name="join_stage7")
join_stage9 = JoinNode(name="join_stage9")

root_workflow = Workflow(
    name="egm_spec_pipeline",
    description=(
        "ADK 2.0 graph workflow orchestrating the multi-stage EGM Goldfish review "
        "swarm, Elephant revision loop, and NLSpec structural validation."
    ),
    edges=[
        # Entry: optional draft -> Stage 5
        (START, entry_router),
        (
            entry_router,
            {
                "DRAFT": draft_spec_agent,
                "REVIEW": stage5_dispatch,
            },
        ),
        (draft_spec_agent, stage5_dispatch),
        # Stage 5 fan-out -> join_stage5 -> Stage 6
        (stage5_dispatch, egm_zoom_out_stage5, join_stage5),
        (stage5_dispatch, egm_inventive_catalyst, join_stage5),
        (join_stage5, egm_comprehension),
        # Stage 7 fan-out -> join_stage7 -> Stage 8
        (egm_comprehension, egm_design, join_stage7),
        (egm_comprehension, egm_structural, join_stage7),
        (egm_comprehension, egm_style_spec, join_stage7),
        (join_stage7, egm_zoom_out_stage8),
        # Stage 9 fan-out -> join_stage9 -> Synthesizer
        (egm_zoom_out_stage8, egm_implementation_readiness, join_stage9),
        (egm_zoom_out_stage8, egm_codebase_details, join_stage9),
        (egm_zoom_out_stage8, egm_style_plan, join_stage9),
        (join_stage9, egm_synthesizer),
        # Convergence gate: back-edge revision loop or final validation -> END
        (egm_synthesizer, convergence_router),
        (
            convergence_router,
            {
                "REVISE": revise_spec_agent,
                "VALIDATE": validate_spec_node,
            },
        ),
        (revise_spec_agent, stage5_dispatch),
        (validate_spec_node, END),
    ],
)

