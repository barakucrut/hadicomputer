import "dotenv/config";
import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { prisma } from "../src/lib/db";
import { SalesEngine } from "./sales/engine.mjs";
import { dispatchOne } from "./sales/outbox.mjs";

// Separate PM2 process; never imported by the Next.js application.
process.umask(0o077);
async function main() {
  if (process.env.SALES_WORKER_ENABLED !== "1")
    throw new Error(
      "Isi SALES_WORKER_ENABLED=1 untuk menjalankan worker Sales.",
    );
  const token = randomUUID();
  await prisma.salesWorkerLease.upsert({
    where: { id: "sales" },
    create: { id: "sales", token: "", heartbeatAt: new Date(0) },
    update: {},
  });
  const acquired = await prisma.salesWorkerLease.updateMany({
    where: { id: "sales", heartbeatAt: { lt: new Date(Date.now() - 30000) } },
    data: { token, heartbeatAt: new Date() },
  });
  if (!acquired.count)
    throw new Error(
      "Worker Sales lain masih aktif. Jalankan satu instance saja.",
    );
  const engine = new SalesEngine();
  let stopping = false,
    healthyAt = Date.now(),
    leaseBusy = false;
  const stop = () => {
    stopping = true;
    engine.closeAll();
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  const heartbeat = setInterval(() => {
    if (Date.now() - healthyAt > 15000) stop();
    if (leaseBusy || stopping) return;
    leaseBusy = true;
    void prisma.salesWorkerLease
      .updateMany({
        where: { id: "sales", token },
        data: { heartbeatAt: new Date() },
      })
      .then((result) => {
        if (!result.count) stop();
        else healthyAt = Date.now();
      })
      .catch(() => {
        /* timeout watchdog closes sockets if DB unavailable */
      })
      .finally(() => {
        leaseBusy = false;
      });
  }, 2000);
  try {
    await prisma.salesMessage.updateMany({
      where: { status: "SENDING" },
      data: {
        status: "UNKNOWN",
        error:
          "Worker restart saat mengirim. Periksa WhatsApp; tidak dikirim ulang otomatis.",
      },
    });
    await prisma.salesProfile.updateMany({
      data: {
        qrData: null,
        qrExpiresAt: null,
        connection: "DISCONNECTED",
        connectedPhone: null,
      },
    });
    console.log(
      "[sales-worker] Aktif. Mode testing wajib; menunggu permintaan koneksi di god-mode.",
    );
    while (!stopping) {
      try {
        await engine.sync();
        if (!stopping) await dispatchOne(engine, token);
      } catch {
        console.error("[sales-worker] Siklus gagal; periksa koneksi database.");
      }
      if (process.argv.includes("--once")) break;
      await sleep(2000);
    }
  } finally {
    clearInterval(heartbeat);
    engine.closeAll();
    const ownLease = await prisma.salesWorkerLease
      .findUnique({ where: { id: "sales" } })
      .catch(() => null);
    if (ownLease?.token === token)
      await prisma.salesProfile
        .updateMany({
          data: {
            qrData: null,
            qrExpiresAt: null,
            connection: "DISCONNECTED",
            connectedPhone: null,
          },
        })
        .catch(() => {});
    await prisma.salesWorkerLease
      .updateMany({
        where: { id: "sales", token },
        data: { heartbeatAt: new Date(0) },
      })
      .catch(() => {});
    await prisma.$disconnect();
  }
}
main().catch(async (error) => {
  console.error(
    "[sales-worker]",
    error instanceof Error ? error.message : "Gagal memulai worker.",
  );
  await prisma.$disconnect();
  process.exitCode = 1;
});
