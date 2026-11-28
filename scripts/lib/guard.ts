export function assertNotLiveDb() {
  const db = process.env.DATABASE_URL;
  const live = process.env.LIVE_DATABASE_URL;
  if (!db) throw new Error("DATABASE_URL is not set");
  if (!live) {
    throw new Error(
      "LIVE_DATABASE_URL is not set. Refusing to write. See phases.md Phase 0."
    );
  }
  if (db === live) {
    throw new Error(
      "DATABASE_URL points at the LIVE database. Refusing to write."
    );
  }
}
