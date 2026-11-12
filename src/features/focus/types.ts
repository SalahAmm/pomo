import type { SessionStatus } from "@/lib/domain";

export interface RecentFocusSession {
  id: string;
  taskTitle: string;
  projectName: string | null;
  status: SessionStatus;
  actualSeconds: number;
  startedAt: string;
}
