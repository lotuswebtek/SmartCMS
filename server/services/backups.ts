import { execFile } from "node:child_process";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import { promisify } from "node:util";
import { gzipSync, gunzipSync } from "node:zlib";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { keysToKeep } from "@/lib/backup-retention";
import { createZip } from "@/lib/zip";
import { prisma } from "@/server/db/prisma";
import {
  deleteBackupObject,
  listBackupObjects,
  putBackupObject,
} from "@/server/storage/backups";
import { usesLocalMediaStore } from "@/server/storage/objects";

const execFileAsync = promisify(execFile);

function encryptionKey(): Buffer {
  const secret =
    process.env.BACKUP_ENCRYPTION_KEY?.trim() ||
    (process.env.NODE_ENV === "production" ? "" : "smartcms-local-backup-key");
  if (!secret) {
    throw new Error("BACKUP_ENCRYPTION_KEY is required in production.");
  }
  return createHash("sha256").update(secret).digest();
}

export function encryptBackup(plain: Buffer): Buffer {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]);
}

export function decryptBackup(payload: Buffer): Buffer {
  const iv = payload.subarray(0, 12);
  const tag = payload.subarray(12, 28);
  const encrypted = payload.subarray(28);
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]);
}

async function dumpDatabase(): Promise<Buffer> {
  try {
    const { stdout } = await execFileAsync(
      "docker",
      [
        "exec",
        "smartcms-postgres",
        "pg_dump",
        "-U",
        "smartcms",
        "--no-owner",
        "--no-acl",
        "smartcms",
      ],
      { maxBuffer: 64 * 1024 * 1024, encoding: "buffer" },
    );
    return Buffer.isBuffer(stdout) ? stdout : Buffer.from(stdout);
  } catch {
    const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
    if (!url) {
      throw new Error("Database dump failed.");
    }
    const { stdout } = await execFileAsync(
      "pg_dump",
      ["--no-owner", "--no-acl", url],
      {
        maxBuffer: 64 * 1024 * 1024,
        encoding: "buffer",
      },
    );
    return Buffer.isBuffer(stdout) ? stdout : Buffer.from(stdout);
  }
}

async function prunePrefix(prefix: string) {
  const objects = await listBackupObjects(prefix);
  const keep = keysToKeep(objects);
  for (const object of objects) {
    if (!keep.has(object.key)) {
      await deleteBackupObject(object.key);
    }
  }
}

export async function runDatabaseBackup(): Promise<{ objectKey: string }> {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const objectKey = `backups/db/smartcms-${stamp}.sql.gz.enc`;
  try {
    const dump = await dumpDatabase();
    const packed = encryptBackup(gzipSync(dump));
    await putBackupObject(objectKey, packed);
    await prunePrefix("backups/db");
    await prisma.backupRun.create({
      data: { kind: "database", status: "success", objectKey },
    });
    return { objectKey };
  } catch (error) {
    await prisma.backupRun.create({
      data: {
        kind: "database",
        status: "failed",
        detail: error instanceof Error ? error.message : "Backup failed",
      },
    });
    throw error;
  }
}

async function collectLocalMedia(): Promise<
  Array<{ name: string; data: Buffer }>
> {
  const root = path.join(process.cwd(), ".data", "media");
  const files: Array<{ name: string; data: Buffer }> = [];
  async function walk(dir: string, relative: string) {
    let entries: string[] = [];
    try {
      entries = await readdir(dir);
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry);
      const next = relative ? `${relative}/${entry}` : entry;
      const info = await stat(full);
      if (info.isDirectory()) {
        await walk(full, next);
      } else {
        files.push({
          name: next.replace(/\\/g, "/"),
          data: await readFile(full),
        });
      }
    }
  }
  await walk(root, "");
  return files;
}

export async function runMediaBackup(): Promise<{ objectKey: string }> {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const objectKey = `backups/media/smartcms-media-${stamp}.zip.enc`;
  try {
    const files = usesLocalMediaStore()
      ? await collectLocalMedia()
      : [
          {
            name: "README.txt",
            data: Buffer.from(
              "Media copy uses the live R2 media bucket as the source of truth.\n",
            ),
          },
        ];
    const packed = encryptBackup(createZip(files));
    await putBackupObject(objectKey, packed);
    await prunePrefix("backups/media");
    await prisma.backupRun.create({
      data: { kind: "media", status: "success", objectKey },
    });
    return { objectKey };
  } catch (error) {
    await prisma.backupRun.create({
      data: {
        kind: "media",
        status: "failed",
        detail: error instanceof Error ? error.message : "Media backup failed",
      },
    });
    throw error;
  }
}

export async function latestBackupStatus() {
  const [database, media] = await Promise.all([
    prisma.backupRun.findFirst({
      where: { kind: "database" },
      orderBy: { createdAt: "desc" },
    }),
    prisma.backupRun.findFirst({
      where: { kind: "media" },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  return { database, media };
}

export function unpackBackupForRestore(payload: Buffer): Buffer {
  return gunzipSync(decryptBackup(payload));
}
