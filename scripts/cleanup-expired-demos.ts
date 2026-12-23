import { sql } from "@/lib/db";
import { cleanupExpired, expiredBatch } from "@/services/cleanup.service";

async function run() {
  const sessions = await expiredBatch();
  if (process.argv[2] !== "--apply") {
    console.log("Dry run. Expired sessions in next batch (up to 25):", sessions.length);
    return;
  }
  let removed = 0;
  let failed = 0;
  for (const { id } of sessions) {
    try {
      if (await cleanupExpired(id)) removed++;
    } catch {
      failed++;
    }
  }
  console.log({ removed, failed, skipped: sessions.length - removed - failed });
  if (failed) process.exitCode = 1;
}

run().catch(() => {
  console.error("Unable to inspect expired sessions.");
  process.exitCode = 1;
}).finally(() => sql.end());
