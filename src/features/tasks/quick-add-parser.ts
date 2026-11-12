import { clamp } from "@/lib/format";

export interface ParsedQuickAdd {
  title: string;
  estimatedPomodoros: number;
  projectName: string | null;
}

const ESTIMATE_PATTERN = /(?:^|\s)(?:~(\d{1,2})|(\d{1,2})p|est:(\d{1,2}))(?=\s|$)/gi;
const PROJECT_PATTERN = /(?:^|\s)#([\p{L}\p{N}_-]+)/gu;

export function parseQuickAdd(input: string): ParsedQuickAdd | null {
  const text = input.trim();
  if (!text) {
    return null;
  }

  let estimatedPomodoros = 0;
  for (const match of text.matchAll(ESTIMATE_PATTERN)) {
    const raw = match[1] ?? match[2] ?? match[3];
    if (raw !== undefined) {
      estimatedPomodoros = clamp(Number.parseInt(raw, 10), 0, 20);
    }
  }

  let projectName: string | null = null;
  for (const match of text.matchAll(PROJECT_PATTERN)) {
    const raw = match[1]?.trim();
    if (raw) {
      projectName = raw;
    }
  }

  const title = text
    .replace(ESTIMATE_PATTERN, " ")
    .replace(PROJECT_PATTERN, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!title) {
    return null;
  }

  return {
    title,
    estimatedPomodoros,
    projectName,
  };
}
