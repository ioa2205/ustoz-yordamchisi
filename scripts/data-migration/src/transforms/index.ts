import type { MigrationTask } from "../types.js";
import { academicTasks } from "./academics.js";
import { calendarTasks } from "./calendar.js";
import { communityTasks } from "./community.js";
import { integrationsTask } from "./integrations.js";
import { interventionTasks } from "./interventions.js";
import { libraryTask } from "./library.js";
import { systemTasks } from "./system.js";
import { usersTask } from "./users.js";

export const migrationTasks: MigrationTask[] = [
  usersTask,
  integrationsTask,
  ...communityTasks,
  ...academicTasks,
  ...interventionTasks,
  ...calendarTasks,
  libraryTask,
  ...systemTasks,
];
