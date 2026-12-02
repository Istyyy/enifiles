import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { getLocalStorageRoot } from "@/lib/storage";

export type ServerJobStatus = "queued" | "processing" | "completed" | "failed";

export interface ServerJobRecord {
  jobId: string;
  action: "convert" | "compress" | "protect-pdf" | "unlock-pdf";
  inputKey: string;
  inputFilename: string;
  inputSize: number;
  targetFormat: string;
  outputKey?: string;
  outputFilename?: string;
  outputSize?: number;
  status: ServerJobStatus;
  error?: string;
  shareToken: string;
  createdAt: number;
  expiresAt: number;
}

const globalForJobs = globalThis as unknown as {
  __enifilesJobs?: Map<string, ServerJobRecord>;
};

const jobsMap = globalForJobs.__enifilesJobs ?? new Map<string, ServerJobRecord>();
globalForJobs.__enifilesJobs = jobsMap;

function getJobsDbPath(): string {
  return path.join(getLocalStorageRoot(), "_jobs.json");
}

async function persistJobsToDisk(): Promise<void> {
  try {
    const dbPath = getJobsDbPath();
    await mkdir(path.dirname(dbPath), { recursive: true });
    const now = Date.now();
    const valid = Array.from(jobsMap.values()).filter((j) => j.expiresAt > now);
    await writeFile(dbPath, JSON.stringify(valid), "utf8");
  } catch {
    // non-fatal
  }
}

async function loadJobsFromDiskIfEmpty(): Promise<void> {
  if (jobsMap.size > 0) return;
  try {
    const raw = await readFile(getJobsDbPath(), "utf8");
    const list = JSON.parse(raw) as ServerJobRecord[];
    const now = Date.now();
    for (const item of list) {
      if (item.expiresAt > now) {
        jobsMap.set(item.jobId, item);
      }
    }
  } catch {
    // fresh store
  }
}

export async function saveJob(record: ServerJobRecord): Promise<void> {
  await loadJobsFromDiskIfEmpty();
  jobsMap.set(record.jobId, record);
  await persistJobsToDisk();
}

export async function getJob(jobId: string): Promise<ServerJobRecord | undefined> {
  await loadJobsFromDiskIfEmpty();
  const job = jobsMap.get(jobId);
  if (!job) return undefined;
  if (Date.now() > job.expiresAt) {
    jobsMap.delete(jobId);
    await persistJobsToDisk();
    return undefined;
  }
  return job;
}

export async function findJobByShareToken(
  token: string
): Promise<ServerJobRecord | undefined> {
  await loadJobsFromDiskIfEmpty();
  const now = Date.now();
  for (const job of jobsMap.values()) {
    if (job.shareToken === token && job.expiresAt > now) {
      return job;
    }
  }
  return undefined;
}

export async function removeJobRecord(jobId: string): Promise<void> {
  await loadJobsFromDiskIfEmpty();
  jobsMap.delete(jobId);
  await persistJobsToDisk();
}
