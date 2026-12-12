import { GtdStoreData, ProjectItem, TaskItem } from '../types/gtd';

function mergeByUpdatedAt<T extends { id: string; updatedAt: string }>(
  localItems: T[],
  remoteItems: T[]
): T[] {
  const map = new Map<string, T>();

  for (const item of remoteItems) {
    map.set(item.id, item);
  }

  for (const local of localItems) {
    const existing = map.get(local.id);
    if (!existing) {
      map.set(local.id, local);
    } else if (local.updatedAt >= existing.updatedAt) {
      map.set(local.id, local);
    }
  }

  return Array.from(map.values());
}

/**
 * Bidirectional Last-Write-Wins merge per task/project using updatedAt timestamps.
 * Preserves soft-deleted tombstones (deletedAt) so deletions sync across devices.
 */
export function mergeStoreData(
  local: GtdStoreData,
  remote: GtdStoreData
): GtdStoreData {
  const mergedProjects: ProjectItem[] = mergeByUpdatedAt(
    local.projects,
    remote.projects
  );
  const mergedTasks: TaskItem[] = mergeByUpdatedAt(local.tasks, remote.tasks);

  const lastModifiedAt =
    local.lastModifiedAt >= remote.lastModifiedAt
      ? local.lastModifiedAt
      : remote.lastModifiedAt;

  return {
    schemaVersion: 1,
    deviceId: local.deviceId,
    lastModifiedAt,
    tasks: mergedTasks,
    projects: mergedProjects,
  };
}
