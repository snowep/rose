import { db } from "@/db";
import { env } from "@/lib/env";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  // Check database readiness by querying a minimal operation
  let dbReady = false;
  try {
    // A simple query to verify DB connection and schema
    await db.query.councilMembers.findFirst();
    dbReady = true;
  } catch {
    dbReady = false;
  }

  const status = dbReady ? "ok" : "initializing";
  const httpStatus = dbReady ? 200 : 503;

  return NextResponse.json(
    {
      name: env.NEXT_PUBLIC_APP_NAME,
      status,
      version: env.NEXT_PUBLIC_APP_VERSION,
      environment: env.NODE_ENV,
      database: dbReady ? "ready" : "initializing",
      timestamp: new Date().toISOString(),
    },
    { status: httpStatus },
  );
}
