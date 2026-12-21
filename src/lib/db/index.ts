import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const make = () => {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. See README.md.");
  // prepare:false is required by Supabase's transaction pooler (port 6543).
  return drizzle(postgres(url, { prepare: false, max: 5, idle_timeout: 20 }), { schema });
};
const g = globalThis as unknown as { __db?: ReturnType<typeof make> };
export const db = () => (g.__db ??= make());
export * from "./schema";
