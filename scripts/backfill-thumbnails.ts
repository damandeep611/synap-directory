import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { and, eq, isNotNull, isNull, ne, notLike, or } from "drizzle-orm";
import * as schema from "../src/db/schema";
import { bookmarks } from "../src/db/schema/content";
import { uploadImageFromUrl } from "../src/lib/cloudinary";
import { fetchUrlMetadata } from "../src/lib/metadata";
import { assertNotLiveDb } from "./lib/guard";

config({ path: ".env" });
assertNotLiveDb();

const BATCH_SIZE = 5;

async function main() {
  const sql = neon(process.env.DATABASE_URL!);
  const db = drizzle(sql, { schema });

  // Pass 1: bookmarks with a URL and no imageUrl
  const missingImageRows = await db
    .select({
      id: bookmarks.id,
      title: bookmarks.title,
      url: bookmarks.url,
    })
    .from(bookmarks)
    .where(
      and(
        isNotNull(bookmarks.url),
        or(isNull(bookmarks.imageUrl), eq(bookmarks.imageUrl, ""))
      )
    );

  console.log(
    `Pass 1: ${missingImageRows.length} bookmark(s) with URL and no imageUrl.`
  );

  let fetchedAndUploaded = 0;
  let pass1NoImage = 0;
  let pass1Failed = 0;

  for (let i = 0; i < missingImageRows.length; i += BATCH_SIZE) {
    const batch = missingImageRows.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async (row) => {
        if (!row.url) return;
        try {
          const meta = await fetchUrlMetadata(row.url);
          if (!meta.imageUrl) {
            pass1NoImage += 1;
            return;
          }
          const cloudUrl = await uploadImageFromUrl(
            meta.imageUrl,
            "devbin/thumbnails"
          );
          if (!cloudUrl) {
            pass1Failed += 1;
            console.warn(`Upload failed for [${row.title}] (${meta.imageUrl})`);
            return;
          }
          await db
            .update(bookmarks)
            .set({ imageUrl: cloudUrl })
            .where(eq(bookmarks.id, row.id));
          fetchedAndUploaded += 1;
        } catch (err) {
          pass1Failed += 1;
          console.error(`Pass 1 error for [${row.title}]:`, err);
        }
      })
    );
    console.log(
      `Pass 1 progress: ${Math.min(i + BATCH_SIZE, missingImageRows.length)}/${missingImageRows.length}`
    );
  }

  // Pass 2: bookmarks whose imageUrl is not on res.cloudinary.com
  const externalImageRows = await db
    .select({
      id: bookmarks.id,
      title: bookmarks.title,
      imageUrl: bookmarks.imageUrl,
    })
    .from(bookmarks)
    .where(
      and(
        isNotNull(bookmarks.imageUrl),
        ne(bookmarks.imageUrl, ""),
        notLike(bookmarks.imageUrl, "https://res.cloudinary.com/%")
      )
    );

  console.log(
    `Pass 2: ${externalImageRows.length} bookmark(s) with non-Cloudinary imageUrl.`
  );

  let migrated = 0;
  let pass2Failed = 0;

  for (let i = 0; i < externalImageRows.length; i += BATCH_SIZE) {
    const batch = externalImageRows.slice(i, i + BATCH_SIZE);
    await Promise.all(
      batch.map(async (row) => {
        if (!row.imageUrl) return;
        try {
          const cloudUrl = await uploadImageFromUrl(
            row.imageUrl,
            "devbin/thumbnails"
          );
          if (!cloudUrl) {
            pass2Failed += 1;
            console.warn(`Re-upload failed for [${row.title}] (${row.imageUrl})`);
            return;
          }
          await db
            .update(bookmarks)
            .set({ imageUrl: cloudUrl })
            .where(eq(bookmarks.id, row.id));
          migrated += 1;
        } catch (err) {
          pass2Failed += 1;
          console.error(`Pass 2 error for [${row.title}]:`, err);
        }
      })
    );
    console.log(
      `Pass 2 progress: ${Math.min(i + BATCH_SIZE, externalImageRows.length)}/${externalImageRows.length}`
    );
  }

  console.log(
    `Done. Pass 1 uploaded: ${fetchedAndUploaded} (no og:image: ${pass1NoImage}, failed: ${pass1Failed}). Pass 2 migrated: ${migrated} (failed: ${pass2Failed}).`
  );
}

main().catch((err) => {
  console.error("backfill-thumbnails failed:", err);
  process.exit(1);
});
