import { NextResponse } from "next/server";
import {
  getStorageKind,
  readLocalObject,
  sanitizeKeyPart,
  verifyLocalStorageToken,
  writeLocalObject,
} from "@/lib/storage";

export async function PUT(
  request: Request,
  context: { params: Promise<{ key: string[] }> }
): Promise<NextResponse> {
  if (getStorageKind() !== "local") {
    return NextResponse.json({ error: "Local storage disabled" }, { status: 403 });
  }

  const { key } = await context.params;
  const objectKey = key.map(decodeURIComponent).join("/");
  const url = new URL(request.url);
  const exp = Number(url.searchParams.get("exp") || "0");
  const sig = url.searchParams.get("sig") || "";

  if (!verifyLocalStorageToken(objectKey, "PUT", exp, sig)) {
    return NextResponse.json({ error: "Signature tidak valid atau kedaluwarsa" }, { status: 403 });
  }

  const bytes = new Uint8Array(await request.arrayBuffer());
  await writeLocalObject(objectKey, bytes);
  return NextResponse.json({ ok: true, objectKey, size: bytes.byteLength });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ key: string[] }> }
): Promise<NextResponse> {
  if (getStorageKind() !== "local") {
    return NextResponse.json({ error: "Local storage disabled" }, { status: 403 });
  }

  const { key } = await context.params;
  const objectKey = key.map(decodeURIComponent).join("/");
  const url = new URL(request.url);
  const exp = Number(url.searchParams.get("exp") || "0");
  const sig = url.searchParams.get("sig") || "";
  const filename = sanitizeKeyPart(url.searchParams.get("filename") || "download");

  if (!verifyLocalStorageToken(objectKey, "GET", exp, sig)) {
    return NextResponse.json({ error: "Signature tidak valid atau kedaluwarsa" }, { status: 403 });
  }

  try {
    const buffer = await readLocalObject(objectKey);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "File tidak ditemukan" }, { status: 404 });
  }
}
