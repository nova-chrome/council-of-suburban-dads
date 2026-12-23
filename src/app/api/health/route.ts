import { NextResponse } from "next/server";
import { workflowError } from "../../../outbox";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(
    {
      ok: true,
      mode: "scripted",
      storage: process.env.BLOB_READ_WRITE_TOKEN ? "private-blob" : "sqlite",
      cloud: !process.env.INNGEST_DEV,
      workflowError: workflowError(),
      primitives: 12,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
