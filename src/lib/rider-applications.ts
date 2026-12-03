import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { queryOne } from "@/lib/db";

export const MAX_RIDER_FILE_BYTES = 5 * 1024 * 1024; // 5 MB per document

export const RIDER_APPLICATION_STATUSES = [
  "pending_review",
  "under_review",
  "needs_update",
  "approved",
  "declined",
] as const;

export type RiderApplicationStatus = (typeof RIDER_APPLICATION_STATUSES)[number];

export const RIDER_STATUS_LABELS: Record<RiderApplicationStatus, string> = {
  pending_review: "Pending review",
  under_review: "Under review",
  needs_update: "Update requested",
  approved: "Approved",
  declined: "Declined",
};

export const RIDER_DOCUMENT_FIELDS = {
  drivingLicence: "driving_licence_path",
  panCard: "pan_card_path",
  addressProof: "address_proof_path",
} as const;

export type RiderDocumentType = keyof typeof RIDER_DOCUMENT_FIELDS;

const MIME_TO_EXTENSION: Record<string, "pdf" | "jpg" | "png"> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
};

const uuidSchema = z.string().uuid();

export function isValidUuid(value: string): boolean {
  return uuidSchema.safeParse(value).success;
}

export function hashAccessToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function verifyAccessTokenHash(token: string, expectedHash: string): boolean {
  const actualHex = hashAccessToken(token);
  if (actualHex.length !== expectedHash.length) return false;
  return crypto.timingSafeEqual(
    Buffer.from(actualHex, "hex"),
    Buffer.from(expectedHash, "hex")
  );
}

export function resolvePrivateStorageRoot(): string {
  const configured =
    process.env.RIDER_DOCUMENTS_DIR?.trim() ||
    process.env.LOCAL_STORAGE_DIR?.trim() ||
    "./storage/private";
  const resolved = path.resolve(configured);
  const publicDir = path.resolve(process.cwd(), "public");
  if (resolved === publicDir || resolved.startsWith(`${publicDir}${path.sep}`)) {
    throw new Error(
      "Private rider document storage must not reside inside the public directory."
    );
  }
  return resolved;
}

function hasValidMagicBytes(bytes: Buffer, ext: "pdf" | "jpg" | "png"): boolean {
  if (ext === "pdf") {
    return bytes.byteLength >= 5 && bytes.subarray(0, 5).toString("ascii") === "%PDF-";
  }
  if (ext === "png") {
    return (
      bytes.byteLength >= 8 &&
      bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    );
  }
  return bytes.byteLength >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

export async function saveRiderDocument(
  file: File,
  applicationId: string,
  docType: RiderDocumentType
): Promise<{ storageKey: string; absolutePath: string; mimeType: string; size: number }> {
  const ext = MIME_TO_EXTENSION[file.type.toLowerCase()];
  if (!ext || file.size <= 0 || file.size > MAX_RIDER_FILE_BYTES) {
    throw new Error("Upload a PDF, JPG, or PNG file up to 5 MB.");
  }
  if (!isValidUuid(applicationId)) {
    throw new Error("Invalid application identifier.");
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  if (!hasValidMagicBytes(bytes, ext)) {
    throw new Error("The file content does not match its selected format.");
  }

  const root = resolvePrivateStorageRoot();
  const baseDir = path.join(root, "rider-applications", applicationId);
  await fs.mkdir(baseDir, { recursive: true, mode: 0o700 });

  const fileName = `${docType}.${ext}`;
  const target = path.resolve(baseDir, fileName);
  if (!target.startsWith(`${root}${path.sep}`)) {
    throw new Error("Invalid document target path.");
  }

  await fs.writeFile(target, bytes, { flag: "wx", mode: 0o600 });

  return {
    storageKey: path.posix.join("rider-applications", applicationId, fileName),
    absolutePath: target,
    mimeType: ext === "pdf" ? "application/pdf" : ext === "png" ? "image/png" : "image/jpeg",
    size: bytes.byteLength,
  };
}

export function resolveStoredDocumentPath(storedValue: string): string | null {
  if (!storedValue || storedValue.includes("\0")) return null;
  const root = resolvePrivateStorageRoot();
  const candidate = path.isAbsolute(storedValue)
    ? path.resolve(storedValue)
    : path.resolve(root, storedValue);

  const expectedPrefix = `${path.join(root, "rider-applications")}${path.sep}`;
  if (!candidate.startsWith(expectedPrefix)) {
    return null;
  }
  return candidate;
}

export async function resolveStaffProfileId(userId: string): Promise<string | null> {
  if (!isValidUuid(userId)) return null;
  const row = await queryOne<{ id: string }>("SELECT id FROM profiles WHERE id = $1", [userId]);
  return row?.id ?? null;
}
