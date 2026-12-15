import { join } from "path";
import { Pool } from "pg";
import { drizzle, NodePgDatabase } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import * as schema from "./schema";
import { seedUser } from "./seed";

export type Db = NodePgDatabase<typeof schema>;

declare global {
  var _db: Promise<Db> | undefined;
}

export default function connect(): Promise<Db> {
  if (global._db) return global._db;

  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL environment variable is not set");

  const pool = new Pool({ connectionString: url, max: 10 });
  pool.on("error", (error) => console.error("[money-talk] PostgreSQL idle connection error:", error.message));
  const db = drizzle({ client: pool, schema });

  global._db = migrate(db, { migrationsFolder: join(process.cwd(), "drizzle") })
    .then(() => seedUser(db))
    .then(() => db)
    .catch((error) => {
      global._db = undefined;
      return pool.end().then(() => {
        throw error;
      });
    });
  return global._db;
}
