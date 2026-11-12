import { asc, eq, isNull, sql } from "drizzle-orm";
import { newId } from "@/lib/ids";
import type { Project } from "@/lib/domain";
import type { Database } from "../client";
import { projects } from "../schema";
import { mapProject } from "./mappers";

export interface ProjectCreateInput {
  name: string;
  color: string;
}

export interface ProjectUpdateInput {
  name?: string;
  color?: string;
}

export async function listProjects(db: Database): Promise<Project[]> {
  const rows = await db
    .select()
    .from(projects)
    .where(isNull(projects.archivedAt))
    .orderBy(asc(projects.sortOrder), asc(projects.createdAt));
  return rows.map(mapProject);
}

export async function listAllProjects(db: Database): Promise<Project[]> {
  const rows = await db.select().from(projects).orderBy(asc(projects.sortOrder));
  return rows.map(mapProject);
}

export async function getProject(db: Database, id: string): Promise<Project | null> {
  const rows = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
  const row = rows[0];
  return row ? mapProject(row) : null;
}

export async function createProject(db: Database, input: ProjectCreateInput): Promise<Project> {
  const [maxRow] = await db
    .select({ value: sql<number>`coalesce(max(${projects.sortOrder}), -1)` })
    .from(projects);
  const [row] = await db
    .insert(projects)
    .values({
      id: newId("prj"),
      name: input.name,
      color: input.color,
      sortOrder: (maxRow?.value ?? -1) + 1,
    })
    .returning();
  if (!row) {
    throw new Error("Could not create project");
  }
  return mapProject(row);
}

export async function updateProject(
  db: Database,
  id: string,
  input: ProjectUpdateInput,
): Promise<Project> {
  const [row] = await db
    .update(projects)
    .set({
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.color !== undefined ? { color: input.color } : {}),
      updatedAt: new Date(),
    })
    .where(eq(projects.id, id))
    .returning();
  if (!row) {
    throw new Error("Project not found");
  }
  return mapProject(row);
}

export async function archiveProject(db: Database, id: string): Promise<void> {
  await db
    .update(projects)
    .set({ archivedAt: new Date(), updatedAt: new Date() })
    .where(eq(projects.id, id));
}

export async function unarchiveProject(db: Database, id: string): Promise<void> {
  await db
    .update(projects)
    .set({ archivedAt: null, updatedAt: new Date() })
    .where(eq(projects.id, id));
}

export async function deleteProject(db: Database, id: string): Promise<void> {
  await db.delete(projects).where(eq(projects.id, id));
}
