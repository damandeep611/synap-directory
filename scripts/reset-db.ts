import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";
import { assertNotLiveDb } from "./lib/guard";

config({ path: ".env" });
assertNotLiveDb();

async function resetDb() {
  const sql = neon(process.env.DATABASE_URL!);
  console.log("Resetting branch database schema...");
  await sql`DROP SCHEMA IF EXISTS drizzle CASCADE`;
  await sql`DROP SCHEMA public CASCADE`;
  await sql`CREATE SCHEMA public`;
  await sql`GRANT ALL ON SCHEMA public TO public`;
  console.log("Database schema reset complete.");
}

resetDb().catch((err) => {
  console.error("Failed to reset database:", err);
  process.exit(1);
});
