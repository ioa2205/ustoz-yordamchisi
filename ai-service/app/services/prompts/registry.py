"""Prompt registry.

Each feature has one or more versioned prompt modules. The registry maps the
*active* version per feature, so rolling back is a one-line change. The full
version string (`lesson_plan/v2`) is persisted on every `AiUsageEvent` so we
can reconstruct what ran even if a file is later deleted.
"""

from __future__ import annotations

from collections.abc import Callable
from typing import Protocol


class PromptRenderer(Protocol):
    """Every prompt module exposes `VERSION` and `render(input) -> (sys, user)`."""

    VERSION: str

    def render(self, *args: object, **kwargs: object) -> tuple[str, str]: ...


# (feature, version) → callable returning (system_instruction, user_prompt)
RenderFn = Callable[..., tuple[str, str]]


def _import_renderer(module_path: str) -> tuple[str, RenderFn]:
    from importlib import import_module

    mod = import_module(module_path)
    return mod.VERSION, mod.render  # type: ignore[attr-defined]


# ── Active versions ───────────────────────────────────────────────────────
# When rolling back, change the right-hand path here. The old version stays
# importable and callable so reproducibility tests can still resolve it.
ACTIVE_VERSIONS: dict[str, str] = {
    "lesson_plan": "app.services.prompts.lesson_plan.v2",
    "refine_lesson": "app.services.prompts.refine_lesson.v1",
    "visual_board": "app.services.prompts.visual_board.v1",
    "resource": "app.services.prompts.resource.v1",
    "presentation": "app.services.prompts.presentation.v1",
    "rubric": "app.services.prompts.rubric.v1",
    "assess_work": "app.services.prompts.assess_work.v1",
    "batch_analysis": "app.services.prompts.batch_analysis.v1",
    "analyze_class": "app.services.prompts.analyze_class.v1",
    "analyze_student": "app.services.prompts.analyze_student.v1",
    "parent_message": "app.services.prompts.parent_message.v1",
    "morning_briefing": "app.services.prompts.morning_briefing.v1",
    "intervention_suggestions": "app.services.prompts.intervention_suggestions.v1",
    "learning_goals": "app.services.prompts.learning_goals.v1",
    "teacher_summary": "app.services.prompts.teacher_summary.v1",
    "student_summary": "app.services.prompts.student_summary.v1",
}


def get_active(feature: str) -> tuple[str, RenderFn]:
    """Return `(version_string, render_fn)` for the active prompt of a feature."""
    module_path = ACTIVE_VERSIONS.get(feature)
    if module_path is None:
        raise KeyError(f"No active prompt registered for feature '{feature}'")
    return _import_renderer(module_path)


def get_specific(feature: str, version: str) -> tuple[str, RenderFn]:
    """Resolve an explicit `feature/version` for reproducibility."""
    module_path = f"app.services.prompts.{feature}.{version}"
    return _import_renderer(module_path)
