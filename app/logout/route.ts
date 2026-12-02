import { NextResponse, type NextRequest } from "next/server";
import { resolveTrustedRedirectOrigin } from "@/src/lib/supabase/url";

function redirectToSignOut(request: NextRequest, status: 307 | 308) {
  const origin = resolveTrustedRedirectOrigin(
    request.headers,
    request.nextUrl.origin
  );
  // Fall back to a relative Location when no trusted origin is available.
  const location = origin
    ? new URL("/auth/signout", origin).toString()
    : "/auth/signout";

  return new NextResponse(null, { status, headers: { Location: location } });
}

export async function POST(request: NextRequest) {
  // 308 preserves the POST method/body
  return redirectToSignOut(request, 308);
}

export async function GET(request: NextRequest) {
  return redirectToSignOut(request, 307);
}
