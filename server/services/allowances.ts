import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export type AllowanceKey = "vercel" | "neon" | "r2" | "clerk";

export type AllowanceUsage = {
  vercelUsed: number;
  vercelLimit: number;
  neonUsed: number;
  neonLimit: number;
  r2Used: number;
  r2Limit: number;
  clerkUsed: number;
  clerkLimit: number;
};

export const DEFAULT_ALLOWANCES: AllowanceUsage = {
  vercelUsed: 0,
  vercelLimit: 1_000_000,
  neonUsed: 0,
  neonLimit: 100,
  r2Used: 0,
  r2Limit: 10,
  clerkUsed: 0,
  clerkLimit: 50_000,
};

const FILE = path.join(process.cwd(), ".data", "allowances.json");

export async function getAllowanceUsage(): Promise<AllowanceUsage> {
  try {
    const raw = await readFile(FILE, "utf8");
    return { ...DEFAULT_ALLOWANCES, ...(JSON.parse(raw) as AllowanceUsage) };
  } catch {
    return DEFAULT_ALLOWANCES;
  }
}

export async function saveAllowanceUsage(
  usage: AllowanceUsage,
): Promise<AllowanceUsage> {
  await mkdir(path.dirname(FILE), { recursive: true });
  await writeFile(FILE, JSON.stringify(usage, null, 2));
  return usage;
}

export function allowanceAlerts(usage: AllowanceUsage) {
  const rows = [
    {
      key: "vercel" as const,
      label: "Vercel function invocations",
      used: usage.vercelUsed,
      limit: usage.vercelLimit,
    },
    {
      key: "neon" as const,
      label: "Neon compute hours",
      used: usage.neonUsed,
      limit: usage.neonLimit,
    },
    {
      key: "r2" as const,
      label: "Cloudflare R2 storage (GB)",
      used: usage.r2Used,
      limit: usage.r2Limit,
    },
    {
      key: "clerk" as const,
      label: "Clerk monthly active users",
      used: usage.clerkUsed,
      limit: usage.clerkLimit,
    },
  ];
  return rows.map((row) => ({
    ...row,
    percent: row.limit > 0 ? Math.round((row.used / row.limit) * 100) : 0,
    alert: row.limit > 0 && row.used / row.limit >= 0.7,
  }));
}
