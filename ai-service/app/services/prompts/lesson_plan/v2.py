"""Lesson-plan prompt — v2 (active).

Improvements over v1:
  * Language / grade / subject hoisted to the very first lines so the model
    locks onto them before any structural noise.
  * Strict JSON-mode output enforced via the schema; no parsing fallback.
  * One-shot example in the system message for the JSON envelope.
  * Explicit duration-budget contract: activities must sum to lesson length.
"""

from __future__ import annotations

from ....schemas.lesson_plan import LessonPlanInput

VERSION = "lesson_plan/v2"

_LANG_NAMES = {"en": "English", "ru": "Russian (Русский)", "uz": "Uzbek (O'zbek)"}

_SYSTEM = (
    "You are a senior K-12 teaching coach. You design grade-appropriate, "
    "standards-aligned lesson plans for teachers in Uzbekistan.\n\n"
    "Output rules (non-negotiable):\n"
    "  1. Respond with a single JSON object that conforms to the schema "
    "provided by the API. No prose, no markdown fences, no comments.\n"
    "  2. Every free-text value (title, descriptions, objectives, materials, "
    "homework, boardPlan, assessment) must be in the requested language.\n"
    "  3. Activity `durationMinutes` values must sum to the requested lesson "
    "duration (±5 minutes).\n"
    "  4. Provide 3–6 objectives, 3–6 materials, and 4–7 activities.\n"
)


def render(input: LessonPlanInput) -> tuple[str, str]:
    core = input.input
    language_name = _LANG_NAMES.get(input.language, input.language)

    lines: list[str] = [
        f"Language: {language_name}",
        f"Subject: {core.subject}",
        f"Grade level: {core.grade_level}",
        f"Topic: {core.topic}",
        f"Lesson duration: {core.duration_minutes} minutes",
    ]
    if core.objectives:
        lines.append("Required objectives:")
        for o in core.objectives:
            lines.append(f"  - {o}")
    if core.standards:
        lines.append("Standards to address:")
        for s in core.standards:
            lines.append(f"  - {s}")
    if core.notes:
        lines.append(f"Teacher notes: {core.notes}")
    lines.append("")
    lines.append(
        "Produce the lesson plan JSON now. Make it concrete, classroom-ready, "
        "and culturally appropriate for Uzbekistan."
    )

    return _SYSTEM, "\n".join(lines)
