import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/src/lib/supabase/server";
import { resolveCleanAppOrigin } from "@/src/lib/supabase/url";

function resolveSignOutRedirectOrigin(request: NextRequest): string {
  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const forwardedProto =
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";

  if (forwardedHost) {
    return resolveCleanAppOrigin(`${forwardedProto}://${forwardedHost}`);
  }

  return resolveCleanAppOrigin(request.nextUrl.origin);
}

async function handleSignOut(request: NextRequest) {
  const redirectOrigin = resolveSignOutRedirectOrigin(request);

  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch {
    // Proceed to login redirect even if session was already cleared
  }

  const response = NextResponse.redirect(new URL("/login", redirectOrigin), {
    status: 303,
  });

  // Ensure client-side auth cookies and temporary tokens are completely purged
  response.cookies.delete("pupis_auth_next");

  return response;
}

export async function POST(request: NextRequest) {
  return handleSignOut(request);
}

export async function GET(request: NextRequest) {
  return handleSignOut(request);
}
