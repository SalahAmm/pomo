import { closeDb, getDb, resolveDataDir } from "../src/db/client";

const db = await getDb();
await db.execute("select 1");
console.log(`Database ready at ${resolveDataDir()}`);
await closeDb();
