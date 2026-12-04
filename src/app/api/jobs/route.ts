import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { saveJob, type ServerJobRecord } from "@/lib/jobs-store";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  createPresignedDownloadUrl,
  getStorageKind,
  sanitizeKeyPart,
} from "@/lib/storage";
import { stripExtension } from "@/lib/utils";

const createJobSchema = z.object({
  jobId: z.string().uuid(),
  inputKey: z.string().min(5).max(300),
  inputFilename: z.string().min(1).max(200),
  inputSize: z.number().int().nonnegative(),
  action: z.enum(["convert", "compress", "protect-pdf", "unlock-pdf"]),
  targetFormat: z.string().min(1).max(20),
  options: z
    .object({
      qualityPreset: z.enum(["screen", "ebook", "printer", "balanced", "maximum"]).optional(),
      password: z.string().max(128).optional(),
    })
    .optional(),
});

interface WorkerResponse {
  outputKey: string;
  outputFilename: string;
  outputSize: number;
}

export async function POST(request: Request): Promise<NextResponse> {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`jobs:${ip}`, 30, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan job. Coba lagi sebentar." },
      { status: 429 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid" }, { status: 400 });
  }

  const parsed = createJobSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Payload job tidak valid", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  if (!data.inputKey.startsWith(`uploads/${data.jobId}/`)) {
    return NextResponse.json({ error: "inputKey tidak cocok dengan jobId" }, { status: 400 });
  }

  // ponytail: pdf2docx makan RAM ~5-10x ukuran file. 50 MB ~250-500 MB; worker 1 GB, serial.
  const isPdfToDocx =
    data.targetFormat.toLowerCase() === "docx" && /\.pdf$/i.test(data.inputFilename);
  const pdfDocxMaxMb = Number(process.env.PDF_TO_DOCX_MAX_MB || 50);
  if (isPdfToDocx && data.inputSize > pdfDocxMaxMb * 1024 * 1024) {
    return NextResponse.json(
      { error: `PDF ke DOCX dibatasi ${pdfDocxMaxMb} MB di server ini.` },
      { status: 413 }
    );
  }

  const ttlSeconds = Number(process.env.FILE_TTL_SECONDS || 3600);
  const now = Date.now();
  const shareToken = randomBytes(16).toString("hex");

  const record: ServerJobRecord = {
    jobId: data.jobId,
    action: data.action,
    inputKey: data.inputKey,
    inputFilename: sanitizeKeyPart(data.inputFilename),
    inputSize: data.inputSize,
    targetFormat: data.targetFormat,
    status: "processing",
    shareToken,
    createdAt: now,
    expiresAt: now + ttlSeconds * 1000,
  };
  await saveJob(record);

  const workerUrl = process.env.WORKER_URL || "http://localhost:4000";
  const workerSecret = process.env.WORKER_SHARED_SECRET || "enifiles-local-dev-secret";
  const outputBasename = stripExtension(record.inputFilename);

  try {
    const workerRes = await fetch(`${workerUrl}/process`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-worker-secret": workerSecret,
      },
      body: JSON.stringify({
        jobId: data.jobId,
        action: data.action,
        inputKey: data.inputKey,
        inputFilename: record.inputFilename,
        outputBasename,
        targetFormat: data.targetFormat,
        options: data.options ?? {},
        storageProvider: getStorageKind(),
      }),
      signal: AbortSignal.timeout(330_000),
    });

    if (workerRes.status === 429) {
      const errBody = (await workerRes.json().catch(() => ({}))) as { error?: string };
      const message = errBody.error || "Worker sedang sibuk. Coba lagi sebentar.";
      record.status = "failed";
      record.error = message;
      await saveJob(record);
      return NextResponse.json(
        { jobId: record.jobId, status: "failed", error: message },
        { status: 429 }
      );
    }

    if (!workerRes.ok) {
      const errBody = (await workerRes.json().catch(() => ({}))) as { error?: string };
      throw new Error(errBody.error || `Worker merespons HTTP ${workerRes.status}`);
    }

    const result = (await workerRes.json()) as WorkerResponse;
    record.status = "completed";
    record.outputKey = result.outputKey;
    record.outputFilename = result.outputFilename;
    record.outputSize = result.outputSize;
    await saveJob(record);

    const downloadUrl = await createPresignedDownloadUrl({
      objectKey: result.outputKey,
      downloadFilename: result.outputFilename,
      expiresInSeconds: 900,
    });

    return NextResponse.json({
      jobId: record.jobId,
      status: record.status,
      outputFilename: record.outputFilename,
      outputSize: record.outputSize,
      downloadUrl,
      shareToken: record.shareToken,
      expiresAt: record.expiresAt,
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message.includes("fetch failed") || err.message.includes("ECONNREFUSED")
          ? `Conversion Worker tidak terjangkau di ${workerUrl}. Jalankan service worker (Docker / npm run dev di folder worker) untuk pemrosesan dokumen.`
          : err.name === "TimeoutError" || /aborted due to timeout/i.test(err.message)
            ? "Konversi melebihi batas waktu. Coba file yang lebih kecil."
            : err.message
        : "Konversi server gagal";

    record.status = "failed";
    record.error = message;
    await saveJob(record);

    return NextResponse.json(
      { jobId: record.jobId, status: "failed", error: message },
      { status: 502 }
    );
  }
}
