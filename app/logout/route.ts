import { NextResponse, type NextRequest } from "next/server";
import { resolveCleanAppOrigin } from "@/src/lib/supabase/url";

function resolveOrigin(request: NextRequest): string {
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

export async function POST(request: NextRequest) {
  const origin = resolveOrigin(request);
  return NextResponse.redirect(new URL("/auth/signout", origin), {
    status: 308, // Permanent redirect preserving POST body/method
  });
}

export async function GET(request: NextRequest) {
  const origin = resolveOrigin(request);
  return NextResponse.redirect(new URL("/auth/signout", origin), {
    status: 307,
  });
}
