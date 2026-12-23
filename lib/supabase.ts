import "server-only";
import { createClient } from "@supabase/supabase-js";
import { storageConfig } from "@/config/env";

const { url, key } = storageConfig();

export const supabaseAdmin = createClient(url, key, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});

export function receiptStorage() {
  return supabaseAdmin.storage.from("booking-receipts");
}
