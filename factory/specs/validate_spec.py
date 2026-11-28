#!/usr/bin/env python3
"""NLSpec Structural Linter & Holdout CUJ Extractor.

Validates that a feature specification markdown file contains all required
sections, phased implementation checkpoints, and well-formed Critical User
Journeys (CUJs), and extracts the CUJ Given/When/Then blocks into
``factory/holdouts/specs/<feature_slug>.json``.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Sequence

REQUIRED_SECTIONS: list[tuple[str, re.Pattern[str]]] = [
    ("Overview", re.compile(r"^overview$", re.IGNORECASE)),
    ("The Problem", re.compile(r"^the problem$", re.IGNORECASE)),
    ("Goals", re.compile(r"^goals$", re.IGNORECASE)),
    ("Non-Goals", re.compile(r"^non-goals$", re.IGNORECASE)),
    (
        "Critical User Journeys",
        re.compile(r"^critical user journeys(\s*\(cujs\))?$", re.IGNORECASE),
    ),
    (
        "Technical Plan",
        re.compile(r"^technical plan(\s*\(.*\))?$", re.IGNORECASE),
    ),
    (
        "Detailed Implementation Plan",
        re.compile(r"^detailed implementation plan$", re.IGNORECASE),
    ),
]

H1_RE = re.compile(r"^#\s+(.+?)\s*$")
H2_RE = re.compile(r"^##\s+(.+?)\s*$")
CUJ_HEADING_RE = re.compile(r"^###\s+CUJ[\s\-]+(\d+)\s*:\s*(.+?)\s*$", re.IGNORECASE)
PHASE_HEADING_RE = re.compile(r"^#{3,4}\s+Phase\s+\d+\b", re.IGNORECASE | re.MULTILINE)
CHECKPOINT_RE = re.compile(r"verification\s+checkpoint", re.IGNORECASE)
GWT_RE = re.compile(
    r"^\s*(?:[-*]\s+)?\*\*(Given|When|Then)\s*:?\*\*\s*:?\s*(.+?)\s*$",
    re.IGNORECASE,
)


@dataclass
class CUJ:
    """Structured Critical User Journey extracted from an NLSpec."""

    id: str
    number: int
    title: str
    given: str
    when: str
    then: str


@dataclass
class ValidationResult:
    """Result of validating an NLSpec document."""

    valid: bool
    title: str
    errors: list[str]
    cujs: list[CUJ]


def _split_h2_sections(lines: Sequence[str]) -> tuple[str, dict[str, str]]:
    """Extract the H1 title and map each H2 heading to its body text."""
    title = ""
    sections: dict[str, list[str]] = {}
    current_heading: str | None = None

    for line in lines:
        if not title:
            h1_match = H1_RE.match(line)
            if h1_match:
                title = h1_match.group(1).strip()
                continue

        h2_match = H2_RE.match(line)
        if h2_match:
            current_heading = h2_match.group(1).strip()
            sections.setdefault(current_heading, [])
            continue

        if current_heading is not None:
            sections[current_heading].append(line)

    return title, {heading: "\n".join(body).strip() for heading, body in sections.items()}


def _extract_cujs(cuj_section_body: str) -> tuple[list[CUJ], list[str]]:
    """Parse ### CUJ N: <Title> blocks and validate Given/When/Then clauses."""
    cujs: list[CUJ] = []
    errors: list[str] = []

    current_num: int | None = None
    current_title: str = ""
    clauses: dict[str, list[str]] = {}
    active_clause: str | None = None

    def flush_current() -> None:
        if current_num is None:
            return
        given = " ".join(clauses.get("given", [])).strip()
        when = " ".join(clauses.get("when", [])).strip()
        then = " ".join(clauses.get("then", [])).strip()
        cuj_id = f"CUJ-{current_num}"
        missing = [
            name for name, val in (("Given", given), ("When", when), ("Then", then)) if not val
        ]
        if missing:
            errors.append(
                f"{cuj_id} ({current_title}) is missing required clause(s): {', '.join(missing)}."
            )
        else:
            cujs.append(
                CUJ(
                    id=cuj_id,
                    number=current_num,
                    title=current_title,
                    given=given,
                    when=when,
                    then=then,
                )
            )

    for line in cuj_section_body.splitlines():
        heading_match = CUJ_HEADING_RE.match(line)
        if heading_match:
            flush_current()
            current_num = int(heading_match.group(1))
            current_title = heading_match.group(2).strip()
            clauses = {}
            active_clause = None
            continue

        if current_num is None:
            continue

        gwt_match = GWT_RE.match(line)
        if gwt_match:
            active_clause = gwt_match.group(1).lower()
            clauses.setdefault(active_clause, []).append(gwt_match.group(2).strip())
            continue

        # Support wrapped continuation lines under an active Given/When/Then bullet.
        stripped = line.strip()
        if active_clause and stripped and not stripped.startswith("#") and not stripped.startswith("---"):
            clauses[active_clause].append(stripped)
        elif not stripped:
            active_clause = None

    flush_current()

    if not cujs and not errors:
        errors.append(
            "Critical User Journeys section must define at least one '### CUJ N: <Title>' block."
        )

    return cujs, errors


def validate_spec_text(text: str) -> ValidationResult:
    """Validate an NLSpec markdown string and return structured CUJs."""
    lines = text.splitlines()
    title, sections = _split_h2_sections(lines)
    errors: list[str] = []

    if not title:
        errors.append("Missing top-level '# <Feature Title>' H1 heading.")

    matched_bodies: dict[str, str] = {}
    for canonical_name, pattern in REQUIRED_SECTIONS:
        match_heading = next((h for h in sections if pattern.match(h)), None)
        if match_heading is None:
            errors.append(f"Missing required section: '## {canonical_name}'.")
            continue
        body = sections[match_heading]
        if not body:
            errors.append(f"Required section '## {match_heading}' is empty.")
            continue
        matched_bodies[canonical_name] = body

    cujs: list[CUJ] = []
    if "Critical User Journeys" in matched_bodies:
        cujs, cuj_errors = _extract_cujs(matched_bodies["Critical User Journeys"])
        errors.extend(cuj_errors)

    if "Detailed Implementation Plan" in matched_bodies:
        plan_body = matched_bodies["Detailed Implementation Plan"]
        if not PHASE_HEADING_RE.search(plan_body):
            errors.append(
                "Detailed Implementation Plan must contain at least one phased heading (e.g., '#### Phase 1: ...')."
            )
        if not CHECKPOINT_RE.search(plan_body):
            errors.append(
                "Detailed Implementation Plan must include at least one Verification Checkpoint."
            )

    return ValidationResult(
        valid=len(errors) == 0,
        title=title,
        errors=errors,
        cujs=cujs,
    )


def validate_and_extract(
    spec_path: Path,
    *,
    feature_slug: str | None = None,
    out_dir: Path = Path("factory/holdouts/specs"),
    write_output: bool = True,
) -> tuple[ValidationResult, Path | None]:
    """Validate a spec file on disk and optionally write its holdout CUJ JSON."""
    text = spec_path.read_text(encoding="utf-8")
    result = validate_spec_text(text)
    if not result.valid or not write_output:
        return result, None

    slug = feature_slug or spec_path.stem
    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / f"{slug}.json"
    payload = {
        "feature_slug": slug,
        "spec_path": str(spec_path),
        "title": result.title,
        "cuj_count": len(result.cujs),
        "cujs": [asdict(cuj) for cuj in result.cujs],
    }
    out_path.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    return result, out_path


def main(argv: Sequence[str] | None = None) -> int:
    """CLI entrypoint for NLSpec validation and CUJ extraction."""
    parser = argparse.ArgumentParser(
        description="Validate an NLSpec markdown file and extract holdout CUJs."
    )
    parser.add_argument("spec_path", type=Path, help="Path to the NLSpec markdown file.")
    parser.add_argument(
        "--slug",
        default=None,
        help="Feature slug for the extracted JSON filename (defaults to spec filename stem).",
    )
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=Path("factory/holdouts/specs"),
        help="Directory where extracted CUJ JSON files are written.",
    )
    parser.add_argument(
        "--no-write",
        action="store_true",
        help="Validate only without writing the extracted CUJ JSON file.",
    )
    args = parser.parse_args(argv)

    if not args.spec_path.is_file():
        print(f"ERROR: Spec file not found: {args.spec_path}", file=sys.stderr)
        return 1

    result, out_path = validate_and_extract(
        args.spec_path,
        feature_slug=args.slug,
        out_dir=args.out_dir,
        write_output=not args.no_write,
    )

    if not result.valid:
        print(f"FAILED: {args.spec_path} has {len(result.errors)} validation error(s):", file=sys.stderr)
        for err in result.errors:
            print(f"  - {err}", file=sys.stderr)
        return 1

    print(f"PASSED: {args.spec_path} ({len(result.cujs)} CUJ(s) validated)")
    if out_path is not None:
        print(f"Extracted holdout CUJs -> {out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

