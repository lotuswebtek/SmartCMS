import { createDecipheriv, createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { gunzipSync } from "node:zlib";

const dir = path.join(process.cwd(), ".data", "backups", "backups", "db");
const files = (await readdir(dir))
  .filter((name) => name.endsWith(".sql.gz.enc"))
  .sort();
const latest = files.at(-1);
if (!latest) {
  throw new Error("No database backup found.");
}
const payload = await readFile(path.join(dir, latest));
const secret =
  process.env.BACKUP_ENCRYPTION_KEY?.trim() || "smartcms-local-backup-key";
const key = createHash("sha256").update(secret).digest();
const iv = payload.subarray(0, 12);
const tag = payload.subarray(12, 28);
const encrypted = payload.subarray(28);
const decipher = createDecipheriv("aes-256-gcm", key, iv);
decipher.setAuthTag(tag);
const plain = gunzipSync(
  Buffer.concat([decipher.update(encrypted), decipher.final()]),
);
const out = path.join(process.cwd(), ".data", "smartcms-restored.sql");
await writeFile(out, plain);
console.log(`Wrote ${out} from ${latest}`);
