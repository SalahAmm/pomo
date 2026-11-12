import { connection } from "next/server";
import { exportJson, exportSessionsCsv } from "@/features/settings/backup";

export async function GET(request: Request) {
  await connection();
  const url = new URL(request.url);
  const format = url.searchParams.get("format") === "csv" ? "csv" : "json";
  const body = format === "csv" ? await exportSessionsCsv() : await exportJson();
  const date = new Date().toISOString().slice(0, 10);
  return new Response(body, {
    headers: {
      "Content-Type":
        format === "csv" ? "text/csv; charset=utf-8" : "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="pomo-${date}.${format}"`,
      "Cache-Control": "no-store",
    },
  });
}
