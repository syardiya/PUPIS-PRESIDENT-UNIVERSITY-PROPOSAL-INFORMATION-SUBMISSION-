import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import type { Database } from "./database.types";
import { normalizeEnvValue, normalizeSupabaseUrl } from "./url";

/**
 * Returns the `Authorization: Bearer <access_token>` JWT of the current request, if any.
 * The token is never trusted by itself: callers must verify it with `supabase.auth.getUser(token)`.
 */
export async function getRequestBearerToken(): Promise<string | null> {
  const authHeader = (await headers()).get("authorization") ?? "";
  if (!authHeader.toLowerCase().startsWith("bearer ")) return null;
  const token = authHeader.slice(7).trim();
  return token || null;
}

export async function createClient(): Promise<SupabaseClient<Database>> {
  const supabaseUrl = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const supabaseAnonKey = normalizeEnvValue(
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      "Missing or invalid NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY environment variables."
    );
  }

  const cookieStore = await cookies();
  const bearerToken = await getRequestBearerToken();

  return createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    // Forward the caller's JWT so PostgREST/Storage evaluate RLS as that user
    // for API clients (Postman, cURL) that authenticate via Bearer token.
    ...(bearerToken
      ? { global: { headers: { Authorization: `Bearer ${bearerToken}` } } }
      : {}),
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // `setAll` can be invoked from a Server Component where cookies are read-only.
          // Session refresh cookies are persisted by Next.js Proxy (`proxy.ts`).
        }
      },
    },
  });
}
