import os from "node:os";
import { statfs, access, readFile } from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { setTimeout as delay } from "node:timers/promises";
import { prisma } from "@/lib/db";
import {
  parseDiskPartitions,
  parseAvailableMemory,
  percentage,
  type MetricPoint,
  type ServerReport,
} from "./model";

const execute = promisify(execFile);
interface MonitorState {
  history: MetricPoint[];
  since: string;
  timer?: ReturnType<typeof setInterval>;
  sample?: Promise<ServerReport>;
  current?: ServerReport;
}
declare global {
  var __rigspaceServerMonitor: MonitorState | undefined;
}
function state() {
  return (global.__rigspaceServerMonitor ??= {
    history: [],
    since: new Date().toISOString(),
  });
}
function cpuTimes() {
  return os.cpus().reduce(
    (sum, cpu) => ({
      idle: sum.idle + cpu.times.idle,
      total: sum.total + Object.values(cpu.times).reduce((a, b) => a + b, 0),
    }),
    { idle: 0, total: 0 },
  );
}
async function databaseReport(): Promise<
  Pick<ServerReport, "database" | "application">
> {
  const started = performance.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    const latency = performance.now() - started;
    const tables = await prisma.$queryRaw<
      {
        name: string;
        bytes: bigint | number | null;
        rows: bigint | number | null;
      }[]
    >`
      SELECT TABLE_NAME AS name, (COALESCE(DATA_LENGTH, 0) + COALESCE(INDEX_LENGTH, 0)) AS bytes, TABLE_ROWS AS \`rows\`
      FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() ORDER BY (DATA_LENGTH + INDEX_LENGTH) DESC`;
    const since = new Date(Date.now() - 30 * 86400_000);
    const [
      tenants,
      products,
      samples,
      archivedProducts,
      inquiries30d,
      demoViews30d,
      demoRequests30d,
    ] = await Promise.all([
      prisma.tenant.findMany({ select: { status: true, siteStatus: true } }),
      prisma.product.count({ where: { deletedAt: null } }),
      prisma.product.count({ where: { deletedAt: null, isSample: true } }),
      prisma.product.count({ where: { deletedAt: { not: null } } }),
      prisma.inquiryLog.count({ where: { createdAt: { gte: since } } }),
      prisma.demoView.count({ where: { createdAt: { gte: since } } }),
      prisma.demoRequest.count({ where: { createdAt: { gte: since } } }),
    ]);
    const normalized = tables.map((table) => ({
      name: table.name,
      bytes: Number(table.bytes ?? 0),
      rows: Number(table.rows ?? 0),
    }));
    return {
      database: {
        connected: true,
        latency,
        bytes: normalized.reduce((sum, table) => sum + table.bytes, 0),
        tables: normalized,
      },
      application: {
        tenants: tenants.length,
        active: tenants.filter((t) => t.status === "ACTIVE").length,
        trial: tenants.filter((t) => t.status === "TRIAL").length,
        suspended: tenants.filter((t) => t.status === "SUSPENDED").length,
        demo: tenants.filter((t) => t.siteStatus === "DEMO").length,
        live: tenants.filter((t) => t.siteStatus === "LIVE").length,
        products,
        samples,
        archivedProducts,
        inquiries30d,
        demoViews30d,
        demoRequests30d,
      },
    };
  } catch (error) {
    console.error("[server-monitor] Database metrics failed", error);
    return {
      database: {
        connected: false,
        latency: performance.now() - started,
        bytes: 0,
        tables: [],
        error: "Database atau statistik database tidak dapat dibaca.",
      },
      application: null,
    };
  }
}
async function pm2Report(): Promise<ServerReport["pm2"]> {
  const pm2Home = process.env.PM2_HOME || path.join(os.homedir(), ".pm2");
  try {
    await access(path.join(pm2Home, "rpc.sock"));
  } catch {
    return {
      available: false,
      message: "PM2 tidak terdeteksi. Metrik proses Rigspace tetap tersedia.",
      processes: [],
    };
  }
  try {
    // Do not run jlist without an existing daemon socket. Never expose pm2_env (contains secrets).
    const { stdout } = await execute("pm2", ["jlist"], {
      timeout: 2000,
      maxBuffer: 4 * 1024 * 1024,
    });
    const list = JSON.parse(stdout) as Array<{
      name?: string;
      pm_id?: number;
      monit?: { memory?: number; cpu?: number };
      pm2_env?: { status?: string; restart_time?: number; pm_uptime?: number };
    }>;
    return {
      available: true,
      message: "Proses yang terlihat oleh akun OS Rigspace.",
      processes: list.map((item) => ({
        name: item.name ?? "Proses",
        id: item.pm_id ?? 0,
        status: item.pm2_env?.status ?? "unknown",
        ram: item.monit?.memory ?? 0,
        cpu: item.monit?.cpu ?? 0,
        restarts: item.pm2_env?.restart_time ?? 0,
        uptime:
          item.pm2_env?.status === "online" && item.pm2_env.pm_uptime
            ? (Date.now() - item.pm2_env.pm_uptime) / 1000
            : 0,
      })),
    };
  } catch {
    return {
      available: false,
      message: "PM2 terdeteksi, tetapi daftar proses tidak dapat dibaca.",
      processes: [],
    };
  }
}
async function diskReport() {
  const fs = await statfs(process.cwd());
  const total = fs.blocks * fs.bsize;
  const used = (fs.blocks - fs.bfree) * fs.bsize;
  const disk = {
    mount: "Filesystem aplikasi",
    filesystem: process.platform,
    total,
    used,
    available: fs.bavail * fs.bsize,
    percent: percentage(used, total),
  };
  let partitions: ServerReport["partitions"] = [];
  try {
    const { stdout } = await execute("df", ["-kP"], {
      timeout: 2000,
      maxBuffer: 256 * 1024,
      env: { ...process.env, LC_ALL: "C" },
    });
    partitions = parseDiskPartitions(stdout);
  } catch {
    /* statfs above remains the authoritative application filesystem measurement. */
  }
  return { disk, partitions };
}
async function collectReport(): Promise<ServerReport> {
  const warnings: string[] = [];
  const before = cpuTimes();
  const processBefore = process.cpuUsage();
  const began = performance.now();
  const [database, pm2, disks] = await Promise.all([
    databaseReport(),
    pm2Report(),
    diskReport(),
    delay(350),
  ]);
  const after = cpuTimes();
  const elapsed = performance.now() - began;
  const processDelta = process.cpuUsage(processBefore);
  const cpuPercent = percentage(
    after.total - before.total - (after.idle - before.idle),
    after.total - before.total,
  );
  const processCpu =
    ((processDelta.user + processDelta.system) / (elapsed * 1000)) * 100;
  if (!database.database.connected) warnings.push(database.database.error!);
  if (!disks.partitions.length)
    warnings.push(
      "Daftar partisi tidak tersedia; kapasitas filesystem aplikasi tetap terukur.",
    );
  const total = os.totalmem();
  let free = os.freemem();
  let basis = "RAM total dikurangi memori bebas OS, termasuk cache.";
  if (process.platform === "linux") {
    try {
      const memoryInfo = await readFile("/proc/meminfo", "utf8");
      const available = parseAvailableMemory("linux", memoryInfo, total);
      if (available !== null) {
        free = available;
        basis = "Memori tersedia berdasarkan MemAvailable Linux.";
      }
    } catch {
      warnings.push(
        "MemAvailable tidak dapat dibaca; RAM memakai os.freemem().",
      );
    }
  }
  if (process.platform === "darwin") {
    try {
      const { stdout } = await execute("vm_stat", [], {
        timeout: 1000,
        maxBuffer: 64 * 1024,
      });
      const available = parseAvailableMemory("darwin", stdout, total);
      if (available !== null) {
        free = available;
        basis = "Estimasi tersedia macOS: free + inactive + speculative.";
      }
    } catch {
      warnings.push(
        "Estimasi RAM macOS tidak tersedia; memakai memori bebas OS.",
      );
    }
  }
  const memory = process.memoryUsage();
  const current = state();
  const at = new Date().toISOString();
  const point = {
    at,
    cpu: cpuPercent,
    ram: percentage(total - free, total),
    disk: disks.disk.percent,
  };
  // One point per minute, at most 24 hours. Never fabricate or backfill samples.
  const last = current.history[current.history.length - 1];
  if (!last || Date.now() - Date.parse(last.at) >= 60_000)
    current.history.push(point);
  current.history = current.history
    .filter((sample) => Date.parse(sample.at) >= Date.now() - 24 * 3600_000)
    .slice(-1440);
  return {
    at,
    hostname: os.hostname(),
    environment: process.env.NODE_ENV || "development",
    platform: `${os.type()} ${os.release()} · ${os.arch()}`,
    cpu: {
      percent: cpuPercent,
      cores: os.cpus().length,
      model: os.cpus()[0]?.model ?? "Tidak tersedia",
      load: os.loadavg(),
    },
    memory: { total, free, used: total - free, percent: point.ram, basis },
    ...disks,
    uptime: os.uptime(),
    process: {
      pid: process.pid,
      node: process.version,
      ram: memory.rss,
      heapUsed: memory.heapUsed,
      heapTotal: memory.heapTotal,
      cpu: processCpu,
      uptime: process.uptime(),
    },
    pm2,
    ...database,
    history: [...current.history],
    historySince: current.since,
    warnings,
  };
}
export function getServerReport(force = false) {
  const current = state();
  if (
    !force &&
    current.current &&
    Date.now() - Date.parse(current.current.at) < 10_000
  )
    return Promise.resolve(current.current);
  if (!current.sample)
    current.sample = collectReport()
      .then((report) => {
        current.current = report;
        return report;
      })
      .finally(() => {
        current.sample = undefined;
      });
  return current.sample;
}
export function startServerMonitor() {
  const current = state();
  if (current.timer) return;
  void getServerReport().catch((error) =>
    console.error("[server-monitor] Sampling failed", error),
  );
  current.timer = setInterval(() => {
    void getServerReport(true).catch((error) =>
      console.error("[server-monitor] Sampling failed", error),
    );
  }, 60_000);
  current.timer.unref();
}
