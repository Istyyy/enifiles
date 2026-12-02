import { NextResponse } from "next/server";
import { findJobByShareToken } from "@/lib/jobs-store";
import { createPresignedDownloadUrl } from "@/lib/storage";

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> }
): Promise<NextResponse> {
  const { token } = await context.params;
  const job = await findJobByShareToken(token);

  if (!job || job.status !== "completed" || !job.outputKey || !job.outputFilename) {
    return NextResponse.json(
      { error: "Link unduhan tidak ditemukan atau sudah kedaluwarsa" },
      { status: 404 }
    );
  }

  const downloadUrl = await createPresignedDownloadUrl({
    objectKey: job.outputKey,
    downloadFilename: job.outputFilename,
    expiresInSeconds: 300,
  });

  if (downloadUrl.startsWith("/")) {
    return NextResponse.redirect(new URL(downloadUrl, request.url));
  }
  return NextResponse.redirect(downloadUrl);
}
