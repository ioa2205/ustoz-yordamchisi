"""Pydantic schemas for the lesson-plan endpoints.

The output shape matches the `LessonPlan` Prisma model's Json column
(`activities`), plus the top-level scalars. NestJS shares this contract via
codegen later; for now the field names are the source of truth.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from .common import Locale, ModelChoice, ResponseMeta

LANGUAGE_DEFAULT: Locale = "en"


class LessonPlanInputCore(BaseModel):
    """Required inputs to generate a lesson plan."""

    model_config = ConfigDict(extra="forbid")

    subject: str = Field(..., min_length=1, max_length=120)
    grade_level: str = Field(..., min_length=1, max_length=40, alias="gradeLevel")
    topic: str = Field(..., min_length=1, max_length=200)
    duration_minutes: int = Field(default=45, ge=5, le=240, alias="durationMinutes")
    objectives: list[str] | None = Field(default=None, max_length=20)
    standards: list[str] | None = Field(default=None, max_length=20)
    notes: str | None = Field(default=None, max_length=2000)


class LessonPlanOptions(BaseModel):
    model_config = ConfigDict(extra="forbid")

    model: ModelChoice = "auto"
    temperature: float | None = Field(default=None, ge=0.0, le=2.0)
    max_output_tokens: int | None = Field(default=None, ge=64, le=32768, alias="maxOutputTokens")
    prompt_version: str | None = Field(default=None, alias="promptVersion")


class LessonPlanInput(BaseModel):
    """Top-level request body. Mirrors `POST /v1/lesson-plan`."""

    model_config = ConfigDict(
        extra="forbid",
        populate_by_name=True,
        json_schema_extra={
            "example": {
                "userId": "01HJX8A9TZ",
                "language": "en",
                "input": {
                    "subject": "Math",
                    "gradeLevel": "5",
                    "topic": "Introduction to fractions",
                    "durationMinutes": 45,
                },
                "options": {"model": "auto"},
            }
        },
    )

    user_id: str | None = Field(default=None, alias="userId")
    language: Locale = LANGUAGE_DEFAULT
    input: LessonPlanInputCore
    options: LessonPlanOptions = Field(default_factory=LessonPlanOptions)


class LessonActivity(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str
    duration_minutes: int = Field(..., ge=1, alias="durationMinutes")
    description: str
    interaction: Literal["lecture", "discussion", "group", "individual", "assessment", "other"] = (
        "lecture"
    )


class LessonPlanBody(BaseModel):
    """The actual lesson plan content. Stored verbatim into `LessonPlan`."""

    model_config = ConfigDict(extra="forbid")

    title: str
    subject: str
    grade_level: str = Field(..., alias="gradeLevel")
    duration_minutes: int = Field(..., alias="durationMinutes")
    language: Locale
    objectives: list[str]
    materials: list[str]
    activities: list[LessonActivity]
    homework: str | None = None
    board_plan: str | None = Field(default=None, alias="boardPlan")
    assessment: str | None = None


class LessonPlanOutput(BaseModel):
    """Top-level response. `data` is the plan; `meta` is the usage record."""

    model_config = ConfigDict(extra="forbid")

    data: LessonPlanBody
    meta: ResponseMeta


class RefineLessonInput(BaseModel):
    """Body for `POST /v1/lesson-plan/refine`."""

    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    user_id: str | None = Field(default=None, alias="userId")
    language: Locale = LANGUAGE_DEFAULT
    plan: LessonPlanBody
    instruction: str = Field(..., min_length=1, max_length=2000)
    options: LessonPlanOptions = Field(default_factory=LessonPlanOptions)
