import type { MigrationTask } from "./types.js";

export function selectTasks(
  tasks: MigrationTask[],
  selector: string,
): MigrationTask[] {
  const selected =
    selector === "all"
      ? tasks
      : tasks.filter(
          (task) => task.key === selector || task.groups.includes(selector),
        );
  if (selected.length === 0) {
    throw new Error(
      `Unknown migration target "${selector}". Use all, users, classrooms, or one of: ${tasks
        .map((task) => task.key)
        .join(", ")}`,
    );
  }
  return topologicalSort(selected);
}

export function topologicalSort(tasks: MigrationTask[]): MigrationTask[] {
  const selected = new Map(tasks.map((task) => [task.key, task]));
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const ordered: MigrationTask[] = [];

  const visit = (task: MigrationTask) => {
    if (visited.has(task.key)) return;
    if (visiting.has(task.key))
      throw new Error(`Migration DAG cycle detected at ${task.key}`);
    visiting.add(task.key);
    for (const dependency of task.dependsOn) {
      const parent = selected.get(dependency);
      if (parent) visit(parent);
    }
    visiting.delete(task.key);
    visited.add(task.key);
    ordered.push(task);
  };

  for (const task of tasks) visit(task);
  return ordered;
}
