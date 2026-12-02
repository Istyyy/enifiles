import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isBlockedExecutable } from "@/lib/formats";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  createPresignedUploadUrl,
  getStorageKind,
  sanitizeKeyPart,
} from "@/lib/storage";

const presignSchema = z.object({
  filename: z.string().min(1).max(200),
  contentType: z.string().min(1).max(120).default("application/octet-stream"),
  size: z.number().int().positive(),
});

export async function POST(request: Request): Promise<NextResponse> {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`presign:${ip}`, 40, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak permintaan upload. Coba lagi sebentar." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid" }, { status: 400 });
  }

  const parsed = presignSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Metadata file tidak valid", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { filename, contentType, size } = parsed.data;
  if (isBlockedExecutable(filename)) {
    return NextResponse.json(
      { error: "File executable tidak diizinkan untuk pemrosesan server" },
      { status: 400 }
    );
  }

  const maxMb = Number(process.env.MAX_SERVER_FILE_SIZE_MB || 50);
  if (size > maxMb * 1024 * 1024) {
    return NextResponse.json(
      { error: `Ukuran file melebihi batas server (${maxMb} MB)` },
      { status: 413 }
    );
  }

  const jobId = randomUUID();
  const safeName = sanitizeKeyPart(filename);
  const objectKey = `uploads/${jobId}/${safeName}`;

  try {
    const uploadUrl = await createPresignedUploadUrl({
      objectKey,
      contentType,
      expiresInSeconds: 600,
    });

    return NextResponse.json({
      jobId,
      objectKey,
      uploadUrl,
      storageProvider: getStorageKind(),
      headers: {
        "Content-Type": contentType,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal membuat presigned upload URL",
      },
      { status: 500 }
    );
  }
}
