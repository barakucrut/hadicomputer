// Adapted from ai-chat-aminesapps: per-user sessions, reconnect guards,
// persistent retry store and status-stanza acknowledgements. No auth is shared.
import { mkdir, chmod, rename } from "node:fs/promises";
import path from "node:path";
import pino from "pino";
import QRCode from "qrcode";
import {
  makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestWaWebVersion,
  makeCacheableSignalKeyStore,
  Browsers,
  isJidBroadcast,
  proto,
  generateMessageIDV2,
  WAMessageStatus,
  type WAMessage,
} from "@whiskeysockets/baileys";
import type { Prisma } from "@prisma/client";
import { prisma } from "../../src/lib/db";
import { ENV_OWNER, messageProgress } from "../../src/lib/sales/model";
import { recordSalesIncoming } from "../../src/lib/sales/incoming";
import { phoneFromJid, messageText } from "../../src/lib/sales/whatsapp";

type Socket = ReturnType<typeof makeWASocket>;
type Entry = {
  sock: Socket | null;
  version: number;
  state: string;
  retries: number;
  retryAt: number;
  deadline: number;
  stopping: boolean;
};
const logger = pino({ level: "silent" });
const authRoot = path.resolve(process.env.SALES_AUTH_DIR || ".sales-auth");
if (
  authRoot === path.parse(authRoot).root ||
  authRoot.includes(`${path.sep}public${path.sep}`) ||
  path.basename(authRoot) === "public"
)
  throw new Error(
    "SALES_AUTH_DIR harus direktori privat khusus Rigspace, di luar public.",
  );
export class SalesEngine {
  private entries = new Map<string, Entry>();
  private waVersion:
    Awaited<ReturnType<typeof fetchLatestWaWebVersion>>["version"] | undefined;
  private versionAt = 0;
  async sync() {
    const profiles = await prisma.salesProfile.findMany();
    for (const profile of profiles) {
      const active =
        profile.ownerKey === ENV_OWNER ||
        !!(await prisma.platformUser.findFirst({
          where: { id: profile.ownerKey, isActive: true },
          select: { id: true },
        }));
      let e = this.entries.get(profile.id);
      if (!active || !profile.desiredOnline) {
        if (e) this.close(profile.id);
        await prisma.salesProfile.update({
          where: { id: profile.id },
          data: {
            connection:
              profile.connection === "ERROR" ? "ERROR" : "DISCONNECTED",
            connectedPhone: null,
            qrData: null,
            qrExpiresAt: null,
            heartbeatAt: new Date(),
            ...(!active ? { desiredOnline: false } : {}),
          },
        });
        continue;
      }
      if (e && e.version !== profile.commandVersion) {
        this.close(profile.id);
        e = undefined;
      }
      if (!e || (e.state === "RECONNECTING" && Date.now() >= e.retryAt)) {
        await this.connect(profile.id, profile.commandVersion, e?.retries ?? 0);
      } else if (
        (e.state === "QR" || e.state === "CONNECTING") &&
        Date.now() > e.deadline
      ) {
        this.close(profile.id);
        await prisma.salesProfile.update({
          where: { id: profile.id },
          data: {
            desiredOnline: false,
            connection: "ERROR",
            qrData: null,
            qrExpiresAt: null,
            lastError:
              "Waktu koneksi habis. Klik Hubungkan untuk mencoba lagi.",
          },
        });
      }
      await prisma.salesProfile.update({
        where: { id: profile.id },
        data: { heartbeatAt: new Date() },
      });
    }
  }
  private async connect(id: string, version: number, retries: number) {
    this.close(id);
    const entry: Entry = {
      sock: null,
      version,
      state: "CONNECTING",
      retries,
      retryAt: 0,
      deadline: Date.now() + 120000,
      stopping: false,
    };
    this.entries.set(id, entry);
    const directory = path.join(authRoot, id);
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await chmod(authRoot, 0o700);
    await chmod(directory, 0o700);
    const { state, saveCreds } = await useMultiFileAuthState(directory);
    if (Date.now() - this.versionAt > 6 * 3600000) {
      try {
        this.waVersion = (await fetchLatestWaWebVersion()).version;
        this.versionAt = Date.now();
      } catch {
        /* package default / last known version */
      }
    }
    const sock = makeWASocket({
      ...(this.waVersion ? { version: this.waVersion } : {}),
      logger,
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, logger),
      },
      browser: Browsers.ubuntu("Rigspace Sales"),
      markOnlineOnConnect: false,
      syncFullHistory: false,
      defaultQueryTimeoutMs: 15000,
      shouldIgnoreJid: (jid) => isJidBroadcast(jid) || jid.endsWith("@g.us"),
      getMessage: async (key) => {
        if (!key.id) return undefined;
        const stored = await prisma.salesMessage.findUnique({
          where: {
            profileId_waMessageId: { profileId: id, waMessageId: key.id },
          },
          select: { retryPayload: true, sentAt: true },
        });
        return stored?.retryPayload &&
          stored.sentAt &&
          Date.now() - stored.sentAt.getTime() < 86400000
          ? proto.Message.decode(Buffer.from(stored.retryPayload, "base64"))
          : undefined;
      },
    });
    entry.sock = sock;
    const publish = (data: Prisma.SalesProfileUpdateManyMutationInput) =>
      prisma.salesProfile.updateMany({
        where: { id, commandVersion: version, desiredOnline: true },
        data,
      });
    // Retain the existing engine's fix only while Baileys has no native handler.
    if (sock.ws.listenerCount("CB:status") === 0)
      sock.ws.on("CB:status", (node) => {
        void sock
          .sendMessageAck(node)
          .catch(() => console.error("[sales-worker] Gagal ack status."));
      });
    sock.ev.on("creds.update", () => {
      void saveCreds().catch(() =>
        console.error("[sales-worker] Gagal menyimpan sesi."),
      );
    });
    sock.ev.on("connection.update", (update) => {
      void (async () => {
        if (this.entries.get(id) !== entry || entry.stopping) return;
        if (update.qr) {
          entry.state = "QR";
          const qrData = await QRCode.toDataURL(update.qr, {
            width: 280,
            margin: 1,
          });
          if (this.entries.get(id) !== entry || entry.stopping) return;
          await publish({
            connection: "QR",
            qrData,
            qrExpiresAt: new Date(Date.now() + 45000),
            lastError: null,
          });
        }
        if (update.connection === "open") {
          const phone = phoneFromJid(sock.user?.id) ?? null;
          // A phone already connected elsewhere in Rigspace cannot be used by a second profile.
          const duplicate =
            phone &&
            (await prisma.salesProfile.findFirst({
              where: {
                id: { not: id },
                connectedPhone: phone,
                desiredOnline: true,
              },
            }));
          if (duplicate) {
            this.close(id, entry);
            await publish({
              desiredOnline: false,
              connection: "ERROR",
              qrData: null,
              qrExpiresAt: null,
              lastError: "Nomor ini sudah dipakai profil marketing lain.",
            });
            return;
          }
          entry.state = "CONNECTED";
          entry.retries = 0;
          await publish({
            connection: "CONNECTED",
            connectedPhone: phone,
            qrData: null,
            qrExpiresAt: null,
            lastError: null,
            heartbeatAt: new Date(),
          });
        }
        if (update.connection === "close") {
          const code = (
            update.lastDisconnect?.error as { output?: { statusCode?: number } }
          )?.output?.statusCode;
          if (code === DisconnectReason.loggedOut || ++entry.retries > 5) {
            this.close(id, entry);
            if (code === DisconnectReason.loggedOut) {
              await rename(
                directory,
                `${directory}.logged-out-${Date.now()}`,
              ).catch(() => {});
            }
            await publish({
              desiredOnline: false,
              connection: "ERROR",
              qrData: null,
              qrExpiresAt: null,
              lastError:
                "Sesi terputus. Hubungkan kembali melalui QR bila diperlukan.",
            });
          } else {
            entry.state = "RECONNECTING";
            entry.retryAt = Date.now() + Math.min(60000, 2000 * entry.retries);
            await publish({
              connection: "RECONNECTING",
              qrData: null,
              qrExpiresAt: null,
            });
          }
        }
      })().catch(async () => {
        if (this.entries.get(id) !== entry) return;
        this.close(id, entry);
        await publish({
          desiredOnline: false,
          connection: "ERROR",
          connectedPhone: null,
          qrData: null,
          qrExpiresAt: null,
          lastError:
            "Koneksi gagal disimpan atau nomor sudah terhubung ke profil lain. Hubungkan ulang.",
        }).catch(() => {});
        console.error("[sales-worker] Gagal memperbarui status koneksi.");
      });
    });
    sock.ev.on("messages.upsert", ({ messages, type }) => {
      if (type !== "notify" || this.entries.get(id) !== entry || entry.stopping)
        return;
      for (const message of messages)
        void this.incoming(id, message).catch(() =>
          console.error("[sales-worker] Gagal mencatat pesan masuk."),
        );
    });
    sock.ev.on("messages.update", (updates) => {
      for (const item of updates) {
        const status = item.update.status;
        if (!item.key.id || status === undefined || status === null) continue;
        const next =
          status >= WAMessageStatus.READ
            ? "READ"
            : status >= WAMessageStatus.DELIVERY_ACK
              ? "DELIVERED"
              : null;
        if (!next) continue;
        void (async () => {
          const row = await prisma.salesMessage.findUnique({
            where: {
              profileId_waMessageId: {
                profileId: id,
                waMessageId: item.key.id!,
              },
            },
          });
          if (row)
            await prisma.salesMessage.updateMany({
              where: { id: row.id, status: { not: "READ" } },
              data: { status: messageProgress(row.status, next), error: null },
            });
        })().catch(() =>
          console.error("[sales-worker] Gagal mencatat receipt."),
        );
      }
    });
  }
  private async incoming(profileId: string, message: WAMessage) {
    const jid = message.key.remoteJid;
    if (
      !message.key.id ||
      !jid ||
      isJidBroadcast(jid) ||
      jid.endsWith("@g.us") ||
      !message.message ||
      message.messageStubType === 2
    )
      return;
    let phone = phoneFromJid(message.key.remoteJidAlt) ?? phoneFromJid(jid);
    if (!phone && jid.endsWith("@lid")) {
      const pn = await this.entries
        .get(profileId)
        ?.sock?.signalRepository.lidMapping.getPNForLID(jid);
      phone = phoneFromJid(pn);
    }
    if (!phone) return;
    await recordSalesIncoming({
      profileId,
      phone,
      waMessageId: message.key.id,
      text: messageText(message),
      fromMe: !!message.key.fromMe,
    });
  }
  connected(id: string) {
    return this.entries.get(id)?.state === "CONNECTED";
  }
  async resolve(id: string, phone: string) {
    const entry = this.entries.get(id);
    if (!entry?.sock || entry.state !== "CONNECTED") return null;
    const results = await entry.sock.onWhatsApp(phone);
    return results?.find((result) => result.exists)?.jid ?? null;
  }
  messageId(id: string) {
    return generateMessageIDV2(this.entries.get(id)?.sock?.user?.id);
  }
  async send(id: string, jid: string, text: string, messageId: string) {
    const e = this.entries.get(id);
    if (!e?.sock || e.state !== "CONNECTED") throw new Error("DISCONNECTED");
    return e.sock.sendMessage(
      jid,
      { text, linkPreview: undefined },
      { messageId },
    );
  }
  close(id: string, expected?: Entry) {
    const e = this.entries.get(id);
    if (!e || (expected && e !== expected)) return;
    e.stopping = true;
    e.sock?.ev.removeAllListeners("connection.update");
    e.sock?.ev.removeAllListeners("creds.update");
    e.sock?.end(undefined);
    this.entries.delete(id);
  }
  closeAll() {
    for (const id of this.entries.keys()) this.close(id);
  }
}
