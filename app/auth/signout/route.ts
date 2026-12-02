import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/src/lib/supabase/server";
import { resolveTrustedRedirectOrigin } from "@/src/lib/supabase/url";

async function handleSignOut(request: NextRequest) {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch {
    // Proceed to login redirect even if session was already cleared
  }

  const origin = resolveTrustedRedirectOrigin(
    request.headers,
    request.nextUrl.origin
  );
  // Fall back to a relative Location when no trusted origin is available.
  const location = origin ? new URL("/login", origin).toString() : "/login";

  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: location },
  });

  // Ensure temporary auth cookies are purged
  response.cookies.delete("pupis_auth_next");

  return response;
}

export async function POST(request: NextRequest) {
  return handleSignOut(request);
}

export async function GET(request: NextRequest) {
  return handleSignOut(request);
}
