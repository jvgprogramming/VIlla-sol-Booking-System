import "server-only";
import { z } from "zod";
import { sql } from "@/lib/db";
import { receiptStorage } from "@/lib/supabase";
import { removeReceipts } from "./storage.service";

export async function expiredBatch() {
  return sql<{ id: string }[]>`
    select id from public.demo_sessions where expires_at <= now()
    order by expires_at limit 25`;
}

export async function cleanupExpired(id: string) {
  z.uuid().parse(id);
  return sql.begin(async tx => {
    const [session] = await tx`
      select id from public.demo_sessions where id = ${id}
      and expires_at <= now() for update skip locked`;
    if (!session) return false;

    // Include orphaned uploads as well as keys still referenced by bookings.
    const bucket = receiptStorage();
    for (let batch = 0; batch < 10; batch++) {
      const { data, error } = await bucket.list(id, { limit: 100 });
      if (error) throw new Error("Could not inspect demo storage");
      if (!data.length) {
        await tx`delete from public.demo_sessions where id = ${id} and expires_at <= now()`;
        return true;
      }
      const keys = data.map(file => {
        if (!file.name.endsWith(".webp") || !z.uuid().safeParse(file.name.slice(0,-5)).success)
          throw new Error("Unexpected object in demo folder");
        return id + "/" + file.name;
      });
      await removeReceipts(keys);
    }
    throw new Error("Storage cleanup incomplete");
  });
}
