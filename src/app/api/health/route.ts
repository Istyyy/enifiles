import { NextResponse } from "next/server";
import { getR2Config, getStorageKind } from "@/lib/storage";

export async function GET(): Promise<NextResponse> {
  const storage = getStorageKind();
  const r2 = getR2Config();
  const workerUrl = process.env.WORKER_URL || "http://localhost:4000";

  let workerHealthy = false;
  try {
    const res = await fetch(`${workerUrl}/health`, {
      signal: AbortSignal.timeout(2000),
    });
    workerHealthy = res.ok;
  } catch {
    workerHealthy = false;
  }

  return NextResponse.json({
    ok: true,
    storageProvider: storage,
    r2Configured: storage === "r2" ? Boolean(r2.endpoint && r2.accessKeyId && r2.secretAccessKey) : false,
    workerHealthy,
    timestamp: new Date().toISOString(),
  });
}
