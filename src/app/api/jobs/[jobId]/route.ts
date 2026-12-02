import { NextResponse } from "next/server";
import { getJob, removeJobRecord } from "@/lib/jobs-store";
import { createPresignedDownloadUrl, deleteStoredObject } from "@/lib/storage";

export async function GET(
  _request: Request,
  context: { params: Promise<{ jobId: string }> }
): Promise<NextResponse> {
  const { jobId } = await context.params;
  const job = await getJob(jobId);

  if (!job) {
    return NextResponse.json(
      { error: "Job tidak ditemukan atau sudah kedaluwarsa" },
      { status: 404 }
    );
  }

  let downloadUrl: string | undefined;
  if (job.status === "completed" && job.outputKey && job.outputFilename) {
    downloadUrl = await createPresignedDownloadUrl({
      objectKey: job.outputKey,
      downloadFilename: job.outputFilename,
      expiresInSeconds: 900,
    });
  }

  return NextResponse.json({
    jobId: job.jobId,
    status: job.status,
    outputFilename: job.outputFilename,
    outputSize: job.outputSize,
    downloadUrl,
    shareToken: job.shareToken,
    expiresAt: job.expiresAt,
    error: job.error,
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ jobId: string }> }
): Promise<NextResponse> {
  const { jobId } = await context.params;
  const job = await getJob(jobId);

  if (!job) {
    return NextResponse.json({ deleted: true });
  }

  await Promise.allSettled([
    deleteStoredObject(job.inputKey),
    job.outputKey ? deleteStoredObject(job.outputKey) : Promise.resolve(),
  ]);
  await removeJobRecord(jobId);

  return NextResponse.json({ deleted: true, jobId });
}
