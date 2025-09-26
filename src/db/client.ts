import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema.js";

// Pick DB URL based on environment
const isDocker = process.env.NODE_ENV === "docker";
const dbUrl = isDocker
  ? process.env.DATABASE_URL_DOCKER
  : process.env.DATABASE_URL;

if (!dbUrl) {
  throw new Error("DATABASE_URL is not set in environment variables");
}

const pool = new Pool({
  connectionString: dbUrl,
});

export const db = drizzle(pool, { schema });
