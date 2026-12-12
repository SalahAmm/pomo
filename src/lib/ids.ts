export function newId(prefix: "prj" | "tsk" | "sub" | "ses" | "bot"): string {
  return `${prefix}_${crypto.randomUUID()}`;
}
