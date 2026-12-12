export type GtdBucket = 'inbox' | 'next' | 'waiting' | 'someday';

export type ViewId =
  | GtdBucket
  | 'completed'
  | 'projects'
  | `project:${string}`;

export type ProjectColor = 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky';

export type ProjectStatus = 'active' | 'on_hold' | 'completed';

export type RepeatRule = 'none' | 'daily' | 'weekly' | 'monthly';

export interface SyncMetadata {
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface TaskItem extends SyncMetadata {
  id: string;
  title: string;
  notes: string;
  bucket: GtdBucket;
  projectId: string | null;
  contextTag: string | null;
  waitingFor: string;
  dueDate: string | null;
  dueTime?: string | null;
  repeatRule?: RepeatRule;
  reminderEnabled?: boolean;
  order?: number;
  completed: boolean;
  completedAt: string | null;
}

export interface ProjectItem extends SyncMetadata {
  id: string;
  title: string;
  description: string;
  color: ProjectColor;
  status: ProjectStatus;
  order?: number;
}

export interface GtdStoreData {
  schemaVersion: 1;
  deviceId: string;
  lastModifiedAt: string;
  tasks: TaskItem[];
  projects: ProjectItem[];
}
