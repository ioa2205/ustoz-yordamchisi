import {
  bool,
  createdAt,
  enumValue,
  id,
  optionalString,
  requiredDate,
  requiredString,
  simpleTask,
  updatedAt,
} from "./helpers.js";

export const calendarTasks = [
  simpleTask({
    key: "calendar-categories",
    sourceTable: "calendar_categories",
    targetTable: "CalendarCategory",
    dependsOn: ["users"],
    map: (row) => ({
      id: id(row),
      ownerId: requiredString(row, "owner_id", "user_id"),
      name: requiredString(row, "name"),
      color: optionalString(row, "color"),
      createdAt: createdAt(row),
      updatedAt: updatedAt(row),
    }),
  }),
  simpleTask({
    key: "calendar-events",
    sourceTable: "calendar_events",
    targetTable: "CalendarEvent",
    dependsOn: ["users", "calendar-categories"],
    map: (row) => ({
      id: id(row),
      ownerId: requiredString(row, "owner_id", "user_id"),
      categoryId: optionalString(row, "category_id"),
      title: requiredString(row, "title"),
      description: optionalString(row, "description"),
      location: optionalString(row, "location"),
      type: enumValue(row, "OTHER", ["type"]),
      startsAt: requiredDate(row, "starts_at", "start_time"),
      endsAt: requiredDate(row, "ends_at", "end_time"),
      allDay: bool(row, false, "all_day", "is_all_day"),
      googleEventId: optionalString(row, "google_event_id"),
      createdAt: createdAt(row),
      updatedAt: updatedAt(row),
    }),
  }),
];
