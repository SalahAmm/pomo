export function newId(prefix: "prj" | "tsk" | "sub" | "ses"): string {
  return `${prefix}_${crypto.randomUUID()}`;
}
