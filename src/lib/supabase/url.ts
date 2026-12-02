/**
 * Trims surrounding whitespace and accidental wrapping quotes from environment values.
 */
export function normalizeEnvValue(rawValue: string | undefined): string {
  if (!rawValue) return "";
  return rawValue.trim().replace(/^['"]+|['"]+$/g, "").trim();
}

/**
 * Normalizes `NEXT_PUBLIC_SUPABASE_URL` to a strict `{protocol}//{host}` origin
 * (e.g. `https://<project-ref>.supabase.co`), stripping trailing slashes or
 * accidental path segments (`/auth/v1`, `/rest/v1`, etc.) that cause Supabase's
 * gateway to reject requests with `Invalid path specified in request URL`.
 */
export function normalizeSupabaseUrl(rawUrl: string | undefined): string {
  const cleaned = normalizeEnvValue(rawUrl);
  if (!cleaned) {
    return "";
  }

  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "";
    }
    return parsed.origin;
  } catch {
    return "";
  }
}

/**
 * Resolves a clean `{protocol}//{host}` application origin without trailing slashes,
 * double slashes, or path suffixes, preferring an explicit browser/forwarded origin
 * and falling back to `NEXT_PUBLIC_APP_URL` or `http://localhost:3000`.
 */
export function resolveCleanAppOrigin(preferredOrigin?: string | null): string {
  const envAppUrl = normalizeEnvValue(process.env.NEXT_PUBLIC_APP_URL);
  const candidates = [preferredOrigin, envAppUrl, "http://localhost:3000"];

  for (const candidate of candidates) {
    const cleaned = normalizeEnvValue(candidate ?? undefined);
    if (!cleaned) continue;

    try {
      const parsed = new URL(cleaned);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.origin;
      }
    } catch {
      // Try next fallback candidate
    }
  }

  return "http://localhost:3000";
}

const LOCAL_HOSTNAMES = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
  "[::1]",
]);

function isLocalHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase();
  return LOCAL_HOSTNAMES.has(normalized) || normalized.endsWith(".localhost");
}

function parseHttpOrigin(raw: string | null | undefined): URL | null {
  const cleaned = normalizeEnvValue(raw ?? undefined);
  if (!cleaned) return null;
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Resolves the origin used for server-side redirects (e.g. after sign out).
 *
 * - Always prefers the configured public origin (`NEXT_PUBLIC_SITE_URL`, then
 *   `NEXT_PUBLIC_APP_URL`, then Render's `RENDER_EXTERNAL_URL`).
 * - In production, request headers (`x-forwarded-host` / `host`) are NEVER trusted
 *   and localhost-style origins are rejected, preventing Host Header Injection
 *   and `localhost:10000` redirects behind Render's proxy. Returns `null` when no
 *   trusted origin is configured so callers can fall back to a relative redirect.
 * - Outside production, a syntactically valid forwarded/host header or request
 *   origin is allowed for local development convenience.
 */
export function resolveTrustedRedirectOrigin(
  headers: Headers,
  requestOrigin?: string | null
): string | null {
  const isProduction = process.env.NODE_ENV === "production";

  const configured = [
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.RENDER_EXTERNAL_URL,
  ]
    .map(parseHttpOrigin)
    .filter((parsed): parsed is URL => parsed !== null)
    .filter((parsed) => !isProduction || !isLocalHostname(parsed.hostname));

  if (configured.length > 0) {
    return configured[0].origin;
  }

  if (isProduction) {
    return null;
  }

  const forwardedHost = headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto =
    headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "http";
  const hostHeader = headers.get("host")?.trim();

  const candidates = [
    forwardedHost ? `${forwardedProto}://${forwardedHost}` : null,
    hostHeader ? `${forwardedProto}://${hostHeader}` : null,
    requestOrigin,
  ];

  for (const candidate of candidates) {
    const parsed = parseHttpOrigin(candidate);
    if (parsed) return parsed.origin;
  }

  return "http://localhost:3000";
}

/**
 * Constructs a clean Magic Link callback URL (`${origin}/auth/callback`)
 * without double slashes or extra query parameters so it matches Supabase's
 * Redirect URLs allowlist cleanly.
 */
export function buildAuthCallbackUrl(preferredOrigin?: string | null): string {
  const origin = resolveCleanAppOrigin(preferredOrigin);
  return `${origin}/auth/callback`;
}
