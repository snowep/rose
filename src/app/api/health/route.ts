import { env } from "@/lib/env";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    name: env.NEXT_PUBLIC_APP_NAME,
    status: "ok",
    version: env.NEXT_PUBLIC_APP_VERSION,
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
  });
}
