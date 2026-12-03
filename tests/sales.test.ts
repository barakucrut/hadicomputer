import test from "node:test";
import assert from "node:assert/strict";
import {
  canControlProfile,
  canViewProfile,
  connectionFresh,
  ENV_OWNER,
  isStopMessage,
  messageProgress,
  outboundBlock,
  parseLead,
  salesPhone,
  visibleOwnerKeys,
} from "../src/lib/sales/model";
import { canAccessGodPath, godNavFor } from "../src/lib/platform-access";
import { phoneFromJid, messageText } from "../src/lib/sales/whatsapp";
import type { PlatformSession } from "../src/lib/god-auth";
const session = (
  role: PlatformSession["role"],
  userId: string | null,
  teamIds: string[] = [],
): PlatformSession => ({
  role,
  userId,
  teamIds,
  name: "Penguji",
  username: "test@example.invalid",
});
const lead = {
  name: "Toko Uji",
  phone: "081234567890",
  city: "Jember",
  source: "Penguji internal",
};
const allowed = {
  paused: false,
  testOnly: true,
  isTest: true,
  allowlisted: true,
  optedOut: false,
  mode: "MANUAL",
  stage: "PROSPECT",
  connected: true,
};
test("sales ownership: CMO can monitor team but cannot control its sessions", () => {
  const cmo = session("CMO", "cmo", ["member"]);
  assert.deepEqual(visibleOwnerKeys(cmo), ["cmo", "member"]);
  assert.equal(canViewProfile(cmo, "member"), true);
  assert.equal(canControlProfile(cmo, "member"), false);
  assert.equal(canViewProfile(cmo, "outside"), false);
  assert.equal(canControlProfile(cmo, "cmo"), true);
  assert.equal(canViewProfile(session("MARKETING", "a"), "b"), false);
  assert.equal(canControlProfile(session("SUPERADMIN", null), "b"), true);
  assert.equal(canControlProfile(session("MARKETING", null), ENV_OWNER), false);
});
test("sales routes available to platform sales roles, server metrics stay restricted", () => {
  for (const role of ["CMO", "MARKETING"] as const) {
    assert.equal(canAccessGodPath(role, "/god-mode/sales"), true);
    assert.ok(godNavFor(role).some((x) => x.href === "/god-mode/sales"));
    assert.equal(canAccessGodPath(role, "/god-mode/server"), false);
  }
});
test("phone normalization and invalid input rejection", () => {
  assert.equal(salesPhone("+62 812-3456-7890"), "6281234567890");
  assert.equal(salesPhone("081234567890"), "6281234567890");
  for (const phone of [
    "@lid",
    "abc6281234567890",
    "123",
    null,
    "000",
    "1234567890123456",
  ])
    assert.throws(() => salesPhone(phone));
});
test("lead validation: defaults, fields, follow-up and enums", () => {
  const parsed = parseLead(lead);
  assert.equal(parsed.isTest, true);
  assert.equal(parsed.stage, "PROSPECT");
  assert.equal(parsed.phone, "6281234567890");
  assert.equal(parsed.optedOut, false);
  assert.throws(() => parseLead({ ...lead, stage: "constructor" }));
  assert.throws(() => parseLead({ ...lead, stage: "INVALID" }));
  assert.throws(() => parseLead({ ...lead, followUpAt: "invalid" }));
  assert.throws(() => parseLead({ ...lead, isTest: "false" }));
  assert.throws(() => parseLead({ ...lead, name: "x".repeat(151) }));
});
test("outbound gate rejects every unsafe test-session state", () => {
  assert.equal(outboundBlock(allowed), null);
  for (const [field, value] of Object.entries({
    paused: true,
    testOnly: false,
    isTest: false,
    allowlisted: false,
    optedOut: true,
    mode: "STOPPED",
    stage: "REJECTED",
    connected: false,
  }))
    assert.ok(outboundBlock({ ...allowed, [field]: value }), field);
});
test("STOP is precise and terminal, not a substring match", () => {
  for (const message of [
    "STOP",
    "berhenti!",
    "jangan hubungi lagi",
    "tidak berminat.",
  ])
    assert.equal(isStopMessage(message), true);
  for (const message of [
    "stok ada?",
    "kapan bisa berhenti langganan?",
    "stop kontak",
  ])
    assert.equal(isStopMessage(message), false);
});
test("opaque LIDs and groups are never interpreted as phone numbers", () => {
  assert.equal(phoneFromJid("6281234567890:2@s.whatsapp.net"), "6281234567890");
  assert.equal(phoneFromJid("123456789012345@lid"), null);
  assert.equal(phoneFromJid("6281234567890@g.us"), null);
});
test("incoming text and unsupported media placeholders", () => {
  assert.equal(
    messageText({ key: {}, message: { conversation: "Halo" } }),
    "Halo",
  );
  assert.equal(
    messageText({ key: {}, message: { audioMessage: {} } }),
    "[Pesan suara — buka di WhatsApp]",
  );
});
test("worker staleness and receipts never regress READ", () => {
  assert.equal(connectionFresh(new Date(100000), 110000), true);
  assert.equal(connectionFresh(new Date(100000), 131000), false);
  assert.equal(connectionFresh(null), false);
  assert.equal(messageProgress("READ", "DELIVERED"), "READ");
  assert.equal(messageProgress("SENT", "DELIVERED"), "DELIVERED");
});
