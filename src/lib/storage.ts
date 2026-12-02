import { createHmac } from "node:crypto";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export type StorageKind = "local" | "r2";

export function getStorageKind(): StorageKind {
  return process.env.STORAGE_PROVIDER === "r2" ? "r2" : "local";
}

export function getLocalStorageRoot(): string {
  return path.resolve(
    /*turbopackIgnore: true*/ process.cwd(),
    process.env.LOCAL_STORAGE_DIR || "./tmp/enifiles-storage"
  );
}

function getSigningSecret(): string {
  return process.env.WORKER_SHARED_SECRET || "enifiles-local-dev-secret";
}

export function signLocalStorageToken(key: string, method: "PUT" | "GET", expiresAt: number): string {
  return createHmac("sha256", getSigningSecret())
    .update(`${method}:${key}:${expiresAt}`)
    .digest("hex");
}

export function verifyLocalStorageToken(
  key: string,
  method: "PUT" | "GET",
  expiresAt: number,
  token: string
): boolean {
  if (Date.now() > expiresAt) return false;
  const expected = signLocalStorageToken(key, method, expiresAt);
  return expected === token;
}

let cachedR2Client: S3Client | null = null;

export function getR2Config() {
  const accountId = process.env.R2_ACCOUNT_ID || "";
  const accessKeyId = process.env.R2_ACCESS_KEY_ID || "";
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY || "";
  const bucket = process.env.R2_BUCKET_NAME || "enifiles-temp";
  const endpoint =
    process.env.R2_ENDPOINT || (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : "");

  return { accountId, accessKeyId, secretAccessKey, bucket, endpoint };
}

function getR2Client(): S3Client {
  if (cachedR2Client) return cachedR2Client;
  const cfg = getR2Config();
  if (!cfg.endpoint || !cfg.accessKeyId || !cfg.secretAccessKey) {
    throw new Error(
      "Konfigurasi Cloudflare R2 belum lengkap (R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY)"
    );
  }
  cachedR2Client = new S3Client({
    region: "auto",
    endpoint: cfg.endpoint,
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    },
  });
  return cachedR2Client;
}

export function sanitizeKeyPart(name: string): string {
  const base = path.basename(name).replace(/[^a-zA-Z0-9._-]/g, "_");
  return base.slice(0, 120) || "file";
}

export function resolveSafeLocalPath(objectKey: string): string {
  const root = getLocalStorageRoot();
  const normalized = objectKey.replace(/^\/+/, "").replace(/\.\./g, "");
  const fullPath = path.resolve(/*turbopackIgnore: true*/ root, normalized);
  if (!fullPath.startsWith(root)) {
    throw new Error("Object key tidak valid");
  }
  return fullPath;
}

export async function createPresignedUploadUrl(params: {
  objectKey: string;
  contentType: string;
  expiresInSeconds?: number;
}): Promise<string> {
  const ttl = params.expiresInSeconds ?? 600;
  if (getStorageKind() === "r2") {
    const client = getR2Client();
    const { bucket } = getR2Config();
    const cmd = new PutObjectCommand({
      Bucket: bucket,
      Key: params.objectKey,
      ContentType: params.contentType,
    });
    return await getSignedUrl(client, cmd, { expiresIn: ttl });
  }

  const expiresAt = Date.now() + ttl * 1000;
  const sig = signLocalStorageToken(params.objectKey, "PUT", expiresAt);
  const encodedKey = params.objectKey.split("/").map(encodeURIComponent).join("/");
  return `/api/storage/local/${encodedKey}?exp=${expiresAt}&sig=${sig}`;
}

export async function createPresignedDownloadUrl(params: {
  objectKey: string;
  downloadFilename: string;
  expiresInSeconds?: number;
}): Promise<string> {
  const ttl = params.expiresInSeconds ?? 600;
  if (getStorageKind() === "r2") {
    const client = getR2Client();
    const { bucket } = getR2Config();
    const cmd = new GetObjectCommand({
      Bucket: bucket,
      Key: params.objectKey,
      ResponseContentDisposition: `attachment; filename="${sanitizeKeyPart(params.downloadFilename)}"`,
    });
    return await getSignedUrl(client, cmd, { expiresIn: ttl });
  }

  const expiresAt = Date.now() + ttl * 1000;
  const sig = signLocalStorageToken(params.objectKey, "GET", expiresAt);
  const encodedKey = params.objectKey.split("/").map(encodeURIComponent).join("/");
  return `/api/storage/local/${encodedKey}?exp=${expiresAt}&sig=${sig}&filename=${encodeURIComponent(
    sanitizeKeyPart(params.downloadFilename)
  )}`;
}

export async function writeLocalObject(objectKey: string, data: Uint8Array): Promise<void> {
  const fullPath = resolveSafeLocalPath(objectKey);
  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, data);
}

export async function readLocalObject(objectKey: string): Promise<Buffer> {
  const fullPath = resolveSafeLocalPath(objectKey);
  return await readFile(fullPath);
}

export async function getObjectSize(objectKey: string): Promise<number | null> {
  if (getStorageKind() === "local") {
    try {
      const info = await stat(resolveSafeLocalPath(objectKey));
      return info.size;
    } catch {
      return null;
    }
  }
  return null;
}

export async function deleteStoredObject(objectKey: string): Promise<void> {
  if (!objectKey) return;
  if (getStorageKind() === "r2") {
    const client = getR2Client();
    const { bucket } = getR2Config();
    await client.send(
      new DeleteObjectCommand({
        Bucket: bucket,
        Key: objectKey,
      })
    );
    return;
  }

  try {
    await rm(resolveSafeLocalPath(objectKey), { force: true });
  } catch {
    // ignore missing local file
  }
}
