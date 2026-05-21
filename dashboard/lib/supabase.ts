import { createClient } from "@supabase/supabase-js";

// Server-only client. Uses the service-role key, which must never reach the browser.
// It's only imported from server components / server functions (lib/queries.ts).
export const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false } },
);
