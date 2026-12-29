import { NextRequest, NextResponse } from "next/server";
import { getRequestId } from "@/lib/logger";

export async function GET(req: NextRequest) {
  const requestId = getRequestId(req);
  const ready = Boolean(
    process.env.GEMINI_API_KEY && process.env.FIREBASE_VERIFY_KEY
  );

  return NextResponse.json(
    {
      status: ready ? "ok" : "degraded",
      service: "redzai",
      timestamp: new Date().toISOString(),
    },
    {
      status: ready ? 200 : 503,
      headers: {
        "Cache-Control": "no-store",
        "X-Request-Id": requestId,
      },
    }
  );
}