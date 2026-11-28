"""Executable EGM Adversarial Review Workflow for `run_workflow`.

Takes either an existing draft NLSpec (`spec_path`) or a `feature_request`
(`feature_slug`), runs the multi-stage Goldfish/EGM subagent swarm
(`egm-zoom-out`, `egm-inventive-catalyst`, `egm-comprehension`, `egm-design`,
`egm-structural`, `egm-style`, `egm-implementation-readiness`,
`egm-codebase-details`, and `egm-synthesizer`), applies Elephant revisions
until 0 Blockers and 0 Majors remain, and gates entry into implementation via
`factory/specs/validate_spec.py`.
"""

import json
import subprocess
from pathlib import Path

EGM_STANDARDS_DIR = Path(
    "/Users/syedjaffry/.gemini/config/plugins/egm/resources/document_standards"
)

REVIEW_SCHEMA = {
    "type": "object",
    "properties": {
        "reviewer": {"type": "string"},
        "findings_markdown": {"type": "string"},
    },
    "required": ["reviewer", "findings_markdown"],
}

SYNTHESIS_SCHEMA = {
    "type": "object",
    "properties": {
        "blockers": {"type": "integer"},
        "majors": {"type": "integer"},
        "nits": {"type": "integer"},
        "report_path": {"type": "string"},
        "summary": {"type": "string"},
    },
    "required": ["blockers", "majors", "nits", "report_path", "summary"],
}

REVISION_SCHEMA = {
    "type": "object",
    "properties": {
        "updated_spec_path": {"type": "string"},
        "changes_summary": {"type": "string"},
    },
    "required": ["updated_spec_path", "changes_summary"],
}


def _standard_ref(name: str) -> str:
    path = EGM_STANDARDS_DIR / f"{name}.md"
    return str(path) if path.is_file() else f"(standard: {name})"


def _reviewer_prompt(
    *,
    reviewer_role: str,
    spec_path: str,
    standard_name: str | None,
    goldfish_context: list[str],
    extra_instructions: str = "",
) -> str:
    lines = [
        f"Review the specification at `{spec_path}` as `{reviewer_role}`.",
        "Read the target document directly from disk. Do not invent unverified claims.",
    ]
    if standard_name:
        lines.append(
            f"Apply the document standard at `{_standard_ref(standard_name)}`."
        )
    if goldfish_context:
        ctx_list = ", ".join(f"`{p}`" for p in goldfish_context)
        lines.append(f"Baseline context files (GoldfishContext): {ctx_list}.")
    if extra_instructions:
        lines.append(extra_instructions)
    lines.append(
        "Return JSON matching the schema with `reviewer` and `findings_markdown` "
        "(tagging each finding with 🔴 Blocker, 🟡 Major, or 🟢 Nit)."
    )
    return "\n".join(lines)


async def _run_egm_swarm(
    *,
    spec_path: str,
    run_dir: Path,
    goldfish_context: list[str],
    iteration: int,
) -> dict:
    phase(f"EGM Review Swarm (Iteration {iteration})")

    # Stage 5: Initial Zoom Out (egm-zoom-out + egm-inventive-catalyst in parallel)
    stage5_specs = [
        (
            "egm-zoom-out",
            "Stage 5: Initial Zoom Out",
            _reviewer_prompt(
                reviewer_role="egm-zoom-out",
                spec_path=spec_path,
                standard_name="zoom-out-standard",
                goldfish_context=goldfish_context,
            ),
        ),
        (
            "egm-inventive-catalyst",
            "Stage 5: Inventive Catalyst",
            _reviewer_prompt(
                reviewer_role="egm-inventive-catalyst",
                spec_path=spec_path,
                standard_name="zoom-out-standard",
                goldfish_context=goldfish_context,
            ),
        ),
    ]
    stage5_results = await parallel(
        stage5_specs,
        lambda item: agent(
            prompt=item[2],
            schema=REVIEW_SCHEMA,
            role=item[1],
            type_name=item[0],
        ),
    )

    # Stage 6: Comprehension Test (no document standard, no GoldfishContext)
    stage6_result = await agent(
        prompt=_reviewer_prompt(
            reviewer_role="egm-comprehension",
            spec_path=spec_path,
            standard_name=None,
            goldfish_context=[],
            extra_instructions=(
                "Evaluate self-containment without external context. Include a brief "
                "paraphrase followed by comprehension findings."
            ),
        ),
        schema=REVIEW_SCHEMA,
        role="Stage 6: Comprehension Test",
        type_name="egm-comprehension",
    )

    # Stage 7: Critic Review (egm-design, egm-structural, egm-style in parallel)
    stage7_specs = [
        (
            "egm-design",
            "Stage 7: Design Critic",
            _reviewer_prompt(
                reviewer_role="egm-design",
                spec_path=spec_path,
                standard_name="feature-spec-standard",
                goldfish_context=goldfish_context,
            ),
        ),
        (
            "egm-structural",
            "Stage 7: Structural Validator",
            _reviewer_prompt(
                reviewer_role="egm-structural",
                spec_path=spec_path,
                standard_name="feature-spec-standard",
                goldfish_context=goldfish_context,
            ),
        ),
        (
            "egm-style",
            "Stage 7: Style Editor (Spec)",
            _reviewer_prompt(
                reviewer_role="egm-style",
                spec_path=spec_path,
                standard_name=None,
                goldfish_context=goldfish_context,
            ),
        ),
    ]
    stage7_results = await parallel(
        stage7_specs,
        lambda item: agent(
            prompt=item[2],
            schema=REVIEW_SCHEMA,
            role=item[1],
            type_name=item[0],
        ),
    )

    # Stage 8: Intermediate Zoom Out
    stage8_result = await agent(
        prompt=_reviewer_prompt(
            reviewer_role="egm-zoom-out",
            spec_path=spec_path,
            standard_name="zoom-out-standard",
            goldfish_context=goldfish_context,
            extra_instructions="Perform Intermediate Zoom Out after comprehension and critic passes.",
        ),
        schema=REVIEW_SCHEMA,
        role="Stage 8: Intermediate Zoom Out",
        type_name="egm-zoom-out",
    )

    # Stage 9: Implementation Readiness Test
    stage9_specs = [
        (
            "egm-implementation-readiness",
            "Stage 9: Implementation Readiness",
            _reviewer_prompt(
                reviewer_role="egm-implementation-readiness",
                spec_path=spec_path,
                standard_name="implementation-readiness-standard",
                goldfish_context=goldfish_context,
            ),
        ),
        (
            "egm-codebase-details",
            "Stage 9: Codebase Details Auditor",
            _reviewer_prompt(
                reviewer_role="egm-codebase-details",
                spec_path=spec_path,
                standard_name="implementation-readiness-standard",
                goldfish_context=goldfish_context,
            ),
        ),
        (
            "egm-style",
            "Stage 9: Style Editor (Plan)",
            _reviewer_prompt(
                reviewer_role="egm-style",
                spec_path=spec_path,
                standard_name=None,
                goldfish_context=goldfish_context,
            ),
        ),
    ]
    stage9_results = await parallel(
        stage9_specs,
        lambda item: agent(
            prompt=item[2],
            schema=REVIEW_SCHEMA,
            role=item[1],
            type_name=item[0],
        ),
    )

    # Synthesize all findings using egm-synthesizer
    all_reports = [*stage5_results, stage6_result, *stage7_results, stage8_result, *stage9_results]
    report_path = run_dir / f"consolidated_review_round_{iteration}.md"
    synth_prompt = (
        f"Consolidate and deduplicate the following Goldfish review findings for `{spec_path}`.\n"
        f"Write the consolidated Markdown report to `{report_path}` grouped by severity "
        "(🔴 Blocker, 🟡 Major, 🟢 Nit), and return exact integer counts for `blockers`, "
        "`majors`, and `nits`.\n\n"
        f"Raw Reviewer Outputs:\n```json\n{json.dumps(all_reports, indent=2)}\n```"
    )
    return await agent(
        prompt=synth_prompt,
        schema=SYNTHESIS_SCHEMA,
        role=f"Synthesize Review (Round {iteration})",
        type_name="egm-synthesizer",
    )


async def main() -> dict:
    spec_path = args.get("spec_path")
    feature_request = args.get("feature_request", "")
    feature_slug = args.get("feature_slug")
    goldfish_context = list(args.get("goldfish_context", []))
    max_iterations = int(args.get("max_iterations", 3))

    if not spec_path:
        if not feature_request or not feature_slug:
            raise ValueError(
                "Provide either `spec_path` or both `feature_request` and `feature_slug`."
            )
        phase("Draft Initial NLSpec")
        spec_path = f"docs/specs/{feature_slug}.md"
        draft_prompt = (
            f"Draft a complete NLSpec at `{spec_path}` following `factory/specs/template.md` "
            f"for the following feature request:\n\n{feature_request}"
        )
        await agent(
            prompt=draft_prompt,
            schema=REVISION_SCHEMA,
            role="Draft NLSpec (Elephant)",
            type_name="self",
        )

    slug = feature_slug or Path(spec_path).stem
    run_dir = Path("factory/specs/runs") / slug
    run_dir.mkdir(parents=True, exist_ok=True)

    synthesis: dict = {}
    for iteration in range(1, max_iterations + 1):
        synthesis = await _run_egm_swarm(
            spec_path=spec_path,
            run_dir=run_dir,
            goldfish_context=goldfish_context,
            iteration=iteration,
        )
        blockers = int(synthesis["blockers"])
        majors = int(synthesis["majors"])
        log(
            f"Round {iteration}: blockers={blockers}, majors={majors}, "
            f"nits={synthesis['nits']} -> {synthesis['report_path']}"
        )
        if blockers == 0 and majors == 0:
            break
        if iteration == max_iterations:
            raise RuntimeError(
                f"Spec review did not converge within {max_iterations} rounds: "
                f"{blockers} blocker(s), {majors} major(s) remain."
            )

        phase(f"Apply Elephant Revisions (Round {iteration})")
        revise_prompt = (
            f"Read `{synthesis['report_path']}` and `{spec_path}`. Resolve every "
            "🔴 Blocker and 🟡 Major finding directly in `{spec_path}` while preserving "
            "all required NLSpec sections from `factory/specs/template.md`."
        )
        await agent(
            prompt=revise_prompt,
            schema=REVISION_SCHEMA,
            role=f"Revise NLSpec (Round {iteration})",
            type_name="self",
        )

    phase("Validate Spec & Extract Holdout CUJs")
    proc = subprocess.run(
        ["python3", "factory/specs/validate_spec.py", spec_path, "--slug", slug],
        capture_output=True,
        text=True,
        check=False,
    )
    log(proc.stdout.strip())
    if proc.returncode != 0:
        raise RuntimeError(f"validate_spec.py failed:\n{proc.stderr}")

    return {
        "spec_path": spec_path,
        "feature_slug": slug,
        "synthesis": synthesis,
        "validation_output": proc.stdout.strip(),
    }


await main()

