/** Shared report types and deterministic calculations. No filesystem or database access. */
export type UsageStatus = "safe" | "warning" | "critical";
export function usageStatus(percent: number): UsageStatus {
  const displayed = Math.round(percent * 10) / 10;
  return displayed >= 90 ? "critical" : displayed >= 75 ? "warning" : "safe";
}
export function percentage(used: number, total: number): number {
  return total > 0 ? Math.min(100, Math.max(0, (used / total) * 100)) : 0;
}
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );
  return `${(bytes / 1024 ** index).toLocaleString("id-ID", { maximumFractionDigits: index < 2 ? 0 : 1 })} ${units[index]}`;
}
export function parseAvailableMemory(
  platform: string,
  output: string,
  total: number,
): number | null {
  if (platform === "linux") {
    const match = /^MemAvailable:\s+(\d+)\s+kB/m.exec(output);
    return match ? Math.min(total, Number(match[1]) * 1024) : null;
  }
  if (platform === "darwin") {
    const pageSize = /page size of (\d+) bytes/.exec(output);
    const free = /^Pages free:\s+(\d+)/m.exec(output);
    const inactive = /^Pages inactive:\s+(\d+)/m.exec(output);
    const speculative = /^Pages speculative:\s+(\d+)/m.exec(output);
    if (!pageSize || !free || !inactive || !speculative) return null;
    return Math.min(
      total,
      (Number(free[1]) + Number(inactive[1]) + Number(speculative[1])) *
        Number(pageSize[1]),
    );
  }
  return null;
}
export function formatDuration(seconds: number): string {
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  return days
    ? `${days} hari ${hours} jam`
    : hours
      ? `${hours} jam ${minutes % 60} menit`
      : `${minutes} menit`;
}

/** Paths from uploads, HTML descriptions, JSON settings and backup manifests. */
export function extractAssetPaths(value: unknown): string[] {
  const result = new Set<string>();
  function visit(item: unknown) {
    if (typeof item === "string") {
      const text = item
        .replace(/\\\//g, "/")
        .replace(/&(?:quot|apos|#0*34|#0*39|#x0*22|#x0*27);/gi, '"');
      for (const match of text.matchAll(
        /\/(?:uploads|images)\/[^\s"'<>`\)\]\}]+/g,
      )) {
        try {
          const path = decodeURIComponent(match[0].split(/[?#]/)[0]);
          if (
            !path.includes("\0") &&
            !path.includes("\\") &&
            !path.split("/").some((part) => part === ".." || part === ".")
          )
            result.add(path);
        } catch {
          /* Malformed encodings are not filesystem paths. */
        }
      }
    } else if (Array.isArray(item)) item.forEach(visit);
    else if (item && typeof item === "object")
      Object.values(item).forEach(visit);
  }
  visit(value);
  return [...result];
}

export interface AssetFile {
  path: string;
  bytes: number;
  modifiedAt: string;
  hash?: string;
}
export interface AssetReference {
  tenantId: string | null;
  source: string;
}
export interface AuditedAsset extends AssetFile {
  status: "referenced" | "protected" | "recent" | "candidate";
  tenants: string[];
  sources: string[];
}
export function classifyAssets(
  files: AssetFile[],
  references: Map<string, AssetReference[]>,
  protectedPaths: Map<string, string[]>,
  now = Date.now(),
): AuditedAsset[] {
  const grace = 7 * 24 * 60 * 60 * 1000;
  return files.map((file) => {
    const refs = references.get(file.path) ?? [];
    const protectedBy = protectedPaths.get(file.path) ?? [];
    const sources = [
      ...new Set([...refs.map((ref) => ref.source), ...protectedBy]),
    ];
    const tenants = [
      ...new Set(refs.flatMap((ref) => (ref.tenantId ? [ref.tenantId] : []))),
    ];
    const status = refs.length
      ? "referenced"
      : protectedBy.length
        ? "protected"
        : now - Date.parse(file.modifiedAt) < grace
          ? "recent"
          : "candidate";
    return { ...file, status, sources, tenants };
  });
}
export function duplicateGroups(files: AssetFile[]) {
  const groups = new Map<string, AssetFile[]>();
  for (const file of files)
    if (file.hash) {
      const key = `${file.bytes}:${file.hash}`;
      groups.set(key, [...(groups.get(key) ?? []), file]);
    }
  return [...groups.values()]
    .filter((group) => group.length > 1)
    .map((group) => ({
      bytes: group[0].bytes * (group.length - 1),
      paths: group.map((file) => file.path),
    }))
    .sort((a, b) => b.bytes - a.bytes);
}

export interface Partition {
  mount: string;
  filesystem: string;
  total: number;
  used: number;
  available: number;
  percent: number;
}
export function parseDiskPartitions(output: string): Partition[] {
  return output
    .split("\n")
    .slice(1)
    .flatMap((line) => {
      const match = /^(.+?)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)%\s+(.+)$/.exec(
        line.trim(),
      );
      if (!match || (!match[1].startsWith("/dev/") && match[6] !== "/"))
        return [];
      return [
        {
          filesystem: match[1],
          mount: match[6],
          total: Number(match[2]) * 1024,
          used: Number(match[3]) * 1024,
          available: Number(match[4]) * 1024,
          percent: Number(match[5]),
        },
      ];
    });
}

export interface MetricPoint {
  at: string;
  cpu: number;
  ram: number;
  disk: number;
}
export interface ProcessInfo {
  name: string;
  id: number;
  status: string;
  ram: number;
  cpu: number;
  restarts: number;
  uptime: number;
}
export interface ServerReport {
  at: string;
  hostname: string;
  environment: string;
  platform: string;
  cpu: { percent: number; cores: number; model: string; load: number[] };
  memory: {
    total: number;
    used: number;
    free: number;
    percent: number;
    basis: string;
  };
  disk: Partition;
  partitions: Partition[];
  uptime: number;
  process: {
    pid: number;
    node: string;
    ram: number;
    heapUsed: number;
    heapTotal: number;
    cpu: number;
    uptime: number;
  };
  pm2: { available: boolean; message: string; processes: ProcessInfo[] };
  database: {
    connected: boolean;
    latency: number;
    bytes: number;
    tables: { name: string; bytes: number; rows: number }[];
    error?: string;
  };
  application: {
    tenants: number;
    active: number;
    trial: number;
    suspended: number;
    demo: number;
    live: number;
    products: number;
    samples: number;
    archivedProducts: number;
    inquiries30d: number;
    demoViews30d: number;
    demoRequests30d: number;
  } | null;
  history: MetricPoint[];
  historySince: string;
  warnings: string[];
}
export interface StorageAudit {
  at: string;
  durationMs: number;
  complete: boolean;
  warnings: string[];
  totals: {
    files: number;
    bytes: number;
    referencedBytes: number;
    protectedBytes: number;
    recentBytes: number;
    candidateBytes: number;
    sharedUploadBytes: number;
    missingFiles: number;
    duplicateBytes: number;
  };
  folders: { name: string; bytes: number; files: number }[];
  assets: AuditedAsset[];
  missing: { path: string; sources: string[]; tenants: string[] }[];
  duplicates: { bytes: number; paths: string[] }[];
  tenants: {
    id: string;
    name: string;
    slug: string;
    status: string;
    siteStatus: string;
    files: number;
    bytes: number;
    exclusiveBytes: number;
    sharedBytes: number;
    missingFiles: number;
  }[];
  starterPack: { files: number; bytes: number };
}
