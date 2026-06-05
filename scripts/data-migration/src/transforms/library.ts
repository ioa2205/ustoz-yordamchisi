import type { LegacyRow, MigrationTask, TargetWrite } from "../types.js";
import {
  bool,
  createdAt,
  date,
  id,
  json,
  locale,
  object,
  optionalInteger,
  optionalString,
  requiredString,
  textArray,
  updatedAt,
} from "./helpers.js";

const TYPE_ALIASES: Record<string, string> = {
  LESSON: "LESSON_PLAN",
  LESSONPLAN: "LESSON_PLAN",
  LESSON_PLAN: "LESSON_PLAN",
  RESOURCE: "RESOURCE",
  PRESENTATION: "PRESENTATION",
  QUIZ: "QUIZ",
};

export const libraryTask: MigrationTask = {
  key: "library-items",
  sourceTable: "library_items",
  targetTables: [
    "LessonPlan",
    "Resource",
    "Presentation",
    "Quiz",
    "LibraryFavorite",
  ],
  dependsOn: ["users"],
  groups: ["all"],
  transform: transformLibraryItem,
};

export function transformLibraryItem(row: LegacyRow) {
  const rawType = requiredString(row, "type")
    .trim()
    .replace(/[\s-]+/g, "_")
    .toUpperCase();
  const itemType = TYPE_ALIASES[rawType];
  if (!itemType) {
    return {
      writes: [],
      quarantineReason: `Unknown LibraryItem type: ${rawType}`,
    };
  }
  const content = object(row.content);
  const writes: TargetWrite[] = [contentWrite(itemType, row, content)];
  if (bool(row, false, "is_favorite", "isFavorite")) {
    writes.push({
      table: "LibraryFavorite",
      data: {
        userId: requiredString(row, "user_id", "owner_id"),
        itemId: id(row),
        itemType,
        createdAt: createdAt(row),
      },
      conflictColumns: ["userId", "itemId"],
    });
  }
  return { writes };
}

function contentWrite(
  itemType: string,
  row: LegacyRow,
  content: LegacyRow,
): TargetWrite {
  const common = {
    id: id(row),
    ownerId: requiredString(row, "user_id", "owner_id"),
    title:
      optionalString(row, "title") ??
      optionalString(content, "title") ??
      "Untitled",
    subject:
      optionalString(row, "subject") ??
      optionalString(content, "subject") ??
      "General",
    gradeLevel:
      optionalString(row, "grade_level") ??
      optionalString(content, "gradeLevel", "grade_level"),
    language: locale(content, "language"),
    tags: textArray(row.tags ?? content.tags),
    promptVersion:
      optionalString(row, "prompt_version") ??
      optionalString(content, "promptVersion", "prompt_version") ??
      "legacy",
    modelUsed:
      optionalString(row, "model_used", "ai_model") ??
      optionalString(content, "modelUsed", "model_used") ??
      "legacy",
    createdAt: createdAt(row),
    updatedAt: updatedAt(row),
    deletedAt: date(row, "deleted_at"),
  };
  if (itemType === "LESSON_PLAN") {
    return {
      table: "LessonPlan",
      data: {
        ...common,
        topicId:
          optionalString(row, "topic_id") ??
          optionalString(content, "topicId", "topic_id"),
        durationMinutes: optionalInteger(
          content,
          "durationMinutes",
          "duration_minutes",
        ),
        objectives: textArray(content.objectives),
        materials: textArray(content.materials),
        activities: json(content.activities, []),
        homework: optionalString(content, "homework"),
        boardPlan: optionalString(content, "boardPlan", "board_plan"),
        imageUrl: optionalString(content, "imageUrl", "image_url"),
      },
    };
  }
  if (itemType === "RESOURCE") {
    return {
      table: "Resource",
      data: {
        ...common,
        content: json(content.content ?? content, {}),
      },
    };
  }
  if (itemType === "PRESENTATION") {
    return {
      table: "Presentation",
      data: {
        ...common,
        slides: json(content.slides, []),
        thumbnailUrl: optionalString(content, "thumbnailUrl", "thumbnail_url"),
      },
    };
  }
  return {
    table: "Quiz",
    data: {
      ...common,
      questions: json(content.questions, []),
    },
  };
}
