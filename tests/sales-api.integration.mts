import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/db";
import { signGodToken, GOD_COOKIE_NAME } from "../src/lib/god-auth";
import { recordSalesIncoming } from "../src/lib/sales/incoming";
import { dispatchOne } from "../scripts/sales/outbox.mjs";
import type { SalesEngine } from "../scripts/sales/engine.mjs";
import { generateAiRun } from "../src/lib/sales/ai/service";
import { AI_MODELS } from "../src/lib/sales/ai/models";
import { connectionFresh } from "../src/lib/sales/model";

// Explicit local integration run; no WhatsApp socket or real recipients.
const base = process.env.SALES_TEST_URL ?? "http://localhost:3000";
const local = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
if (
  !local.has(new URL(base).hostname) ||
  !local.has(new URL(process.env.DATABASE_URL!).hostname)
)
  throw new Error("Tes hanya boleh memakai API dan database lokal.");
const prefix = `sales-test-${randomUUID()}`;

test("Sales API: scoped ownership, QR, test-only gate, idempotency, STOP and reassignment", async () => {
  const leaseBefore = await prisma.salesWorkerLease.findUnique({
    where: { id: "sales" },
  });
  if (connectionFresh(leaseBefore?.heartbeatAt ?? null))
    throw new Error(
      "Hentikan worker lokal sebelum tes API agar tidak ada pengiriman.",
    );
  const fixtureToken = randomUUID();
  const users: string[] = [];
  const profiles: string[] = [];
  const leadIds: string[] = [];
  const tokenFor = async (
    role: "SUPERADMIN" | "CMO" | "MARKETING",
    name: string,
    managerId?: string,
  ) => {
    const user = await prisma.platformUser.create({
      data: {
        name,
        email: `${prefix}-${name}@example.invalid`,
        role,
        isActive: true,
        passwordHash: bcrypt.hashSync(randomUUID(), 10),
        managerId,
      },
    });
    users.push(user.id);
    return {
      id: user.id,
      token: await signGodToken({
        username: user.email,
        userId: user.id,
        name: user.name,
        role,
      }),
    };
  };
  const api = async (
    token: string,
    path: string,
    method = "GET",
    body?: unknown,
  ) => {
    const response = await fetch(`${base}/api/god-mode/sales/${path}`, {
      method,
      headers: {
        Cookie: `${GOD_COOKIE_NAME}=${token}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, body: await response.json() };
  };
  try {
    await prisma.salesWorkerLease.upsert({
      where: { id: "sales" },
      create: { id: "sales", token: fixtureToken, heartbeatAt: new Date() },
      update: { token: fixtureToken, heartbeatAt: new Date() },
    });
    const admin = await tokenFor("SUPERADMIN", "admin"),
      cmo = await tokenFor("CMO", "cmo"),
      a = await tokenFor("MARKETING", "a", cmo.id),
      b = await tokenFor("MARKETING", "b");
    const init = async (token: string) => {
      const result = await api(token, "profiles");
      assert.equal(result.status, 200);
      const own = result.body.profiles.find(
        (p: { ownerKey: string }) => p.ownerKey === result.body.self,
      );
      profiles.push(own.id);
      return own;
    };
    const pa = await init(a.token),
      pb = await init(b.token);
    await init(cmo.token);
    await init(admin.token);
    for (const account of [admin, cmo, a]) {
      const page = await fetch(`${base}/god-mode/sales`, {
        headers: { Cookie: `${GOD_COOKIE_NAME}=${account.token}` },
      });
      const html = await page.text();
      assert.equal(
        page.status,
        200,
        "Sales page must server-render for each platform role",
      );
      assert.ok(html.includes("Sales Workspace"));
      assert.ok(!html.includes("useToast must be used within a ToastProvider"));
      assert.ok(!html.includes("Halaman belum bisa ditampilkan"));
      const stylesheets = [...html.matchAll(/<link[^>]+href="([^"]+)"[^>]*>/g)]
        .filter((match) => match[0].includes('rel="stylesheet"'))
        .map((match) => match[1].replaceAll("&amp;", "&"));
      assert.ok(stylesheets.length > 0, "Page must include stylesheets");
      const css = await Promise.all(
        stylesheets.map(async (href) =>
          (await fetch(new URL(href, base))).text(),
        ),
      );
      assert.ok(
        css.some((text) => text.includes(".admin-shell-root")),
        "Admin shell styles must be loaded",
      );
    }
    const scoped = await api(cmo.token, "profiles");
    assert.ok(scoped.body.profiles.some((p: { id: string }) => p.id === pa.id));
    assert.ok(
      !scoped.body.profiles.some((p: { id: string }) => p.id === pb.id),
    );
    assert.equal((await api(a.token, `profiles/${pb.id}`)).status, 404);
    assert.equal(
      (await api(cmo.token, `profiles/${pa.id}`, "PATCH", { paused: true }))
        .status,
      404,
    );
    await prisma.salesProfile.update({
      where: { id: pa.id },
      data: {
        qrData: "data:image/png;base64,TEST",
        qrExpiresAt: new Date(Date.now() + 45000),
      },
    });
    assert.equal(
      (await api(cmo.token, `profiles/${pa.id}`)).body.profile.qrData,
      null,
    );
    assert.equal(
      (await api(a.token, `profiles/${pa.id}`)).body.profile.qrData,
      "data:image/png;base64,TEST",
    );
    const payload = {
      profileId: pa.id,
      name: "Toko Uji",
      phone: "12025550101",
      city: "Jember",
      source: "Tes internal",
      isTest: true,
    };
    assert.equal((await api(b.token, "leads", "POST", payload)).status, 404);
    const created = await api(a.token, "leads", "POST", payload);
    assert.equal(created.status, 201);
    const lead = created.body.lead;
    leadIds.push(lead.id);
    assert.equal((await api(b.token, `leads/${lead.id}`)).status, 404);
    assert.equal(
      (await api(b.token, `messages?leadId=${lead.id}`)).status,
      404,
    );
    assert.equal(
      (await api(b.token, "leads", "POST", { ...payload, profileId: pb.id }))
        .status,
      409,
    );
    assert.equal((await api(a.token, "leads")).body.total, 1);
    const send = {
      leadId: lead.id,
      text: "Pesan pengujian internal",
      clientKey: randomUUID(),
    };
    assert.equal((await api(a.token, "messages", "POST", send)).status, 409);
    await prisma.salesProfile.update({
      where: { id: pa.id },
      data: {
        connection: "CONNECTED",
        desiredOnline: true,
        heartbeatAt: new Date(),
      },
    });
    assert.equal((await api(a.token, "messages", "POST", send)).status, 409); // still not allowlisted
    assert.equal(
      (
        await api(a.token, "contacts", "POST", {
          profileId: pa.id,
          name: "Penguji",
          phone: payload.phone,
          scenario: "Skeptis harga",
        })
      ).status,
      201,
    );
    const queued = await api(a.token, "messages", "POST", send);
    assert.equal(queued.status, 201);
    assert.equal(queued.body.message.status, "QUEUED");
    assert.ok(!("retryPayload" in queued.body.message));
    const repeated = await api(a.token, "messages", "POST", send);
    assert.equal(repeated.status, 200);
    assert.equal(repeated.body.message.id, queued.body.message.id);
    assert.equal(
      await prisma.salesMessage.count({ where: { leadId: lead.id } }),
      1,
    );
    assert.equal(
      (await api(a.token, "messages", "POST", { ...send, text: "Berbeda" }))
        .status,
      409,
    );
    assert.equal(
      (
        await api(cmo.token, "messages", "POST", {
          ...send,
          clientKey: randomUUID(),
        })
      ).status,
      404,
    );
    let sends = 0;
    const transport = {
      connected: () => true,
      resolve: async () => `${payload.phone}@s.whatsapp.net`,
      messageId: () => `test-${randomUUID()}`,
      send: async () => {
        sends++;
        return { message: { conversation: send.text } };
      },
    } as unknown as SalesEngine;
    await Promise.all([
      dispatchOne(transport, fixtureToken),
      dispatchOne(transport, fixtureToken),
    ]);
    assert.equal(sends, 1, "atomic claim prevents double send");
    assert.equal(
      (
        await prisma.salesMessage.findUniqueOrThrow({
          where: { id: queued.body.message.id },
        })
      ).status,
      "SENT",
    );
    const uncertain = await api(a.token, "messages", "POST", {
      ...send,
      clientKey: randomUUID(),
    });
    assert.equal(uncertain.status, 201);
    const failing = {
      ...transport,
      send: async () => {
        sends++;
        throw new Error("socket timeout");
      },
    } as unknown as SalesEngine;
    await dispatchOne(failing, fixtureToken);
    const countAfter = sends;
    await dispatchOne(failing, fixtureToken);
    assert.equal(sends, countAfter);
    assert.equal(
      (
        await prisma.salesMessage.findUniqueOrThrow({
          where: { id: uncertain.body.message.id },
        })
      ).status,
      "UNKNOWN",
    );
    const stale = await api(a.token, "messages", "POST", {
      ...send,
      clientKey: randomUUID(),
    });
    assert.equal(stale.status, 201);
    await prisma.salesMessage.update({
      where: { id: stale.body.message.id },
      data: { createdAt: new Date(Date.now() - 180000) },
    });
    await dispatchOne(transport, fixtureToken);
    assert.equal(sends, countAfter);
    assert.equal(
      (
        await prisma.salesMessage.findUniqueOrThrow({
          where: { id: stale.body.message.id },
        })
      ).status,
      "FAILED",
    );
    const toCancel = await api(a.token, "messages", "POST", {
      ...send,
      clientKey: randomUUID(),
    });
    assert.equal(toCancel.status, 201);
    await api(a.token, `leads/${lead.id}`, "PATCH", { action: "stop" });
    assert.equal(
      (
        await prisma.salesMessage.findUniqueOrThrow({
          where: { id: toCancel.body.message.id },
        })
      ).status,
      "CANCELLED",
    );
    assert.equal(
      (
        await api(a.token, "messages", "POST", {
          ...send,
          clientKey: randomUUID(),
        })
      ).status,
      409,
    );
    await api(a.token, `leads/${lead.id}`, "PATCH", { action: "resume" });
    await api(a.token, "contacts", "DELETE", {
      profileId: pa.id,
      phone: payload.phone,
    });
    assert.equal(
      (
        await api(a.token, "messages", "POST", {
          ...send,
          clientKey: randomUUID(),
        })
      ).status,
      409,
    );
    await api(a.token, `leads/${lead.id}`, "PATCH", { optedOut: true });
    assert.equal(
      (await api(a.token, `leads/${lead.id}`, "PATCH", { optedOut: false }))
        .status,
      400,
    );
    assert.equal(
      (
        await api(a.token, `leads/${lead.id}`, "PATCH", {
          phone: "12025550102",
        })
      ).status,
      400,
    );
    const incoming = {
      profileId: pa.id,
      phone: payload.phone,
      waMessageId: `incoming-${randomUUID()}`,
      text: "STOP",
      fromMe: false,
    };
    const beforeIncoming = await prisma.salesMessage.count({
      where: { leadId: lead.id },
    });
    await recordSalesIncoming(incoming);
    assert.equal(
      await prisma.salesMessage.count({ where: { leadId: lead.id } }),
      beforeIncoming,
      "non-allowlisted inbound is ignored",
    );
    await api(a.token, "contacts", "POST", {
      profileId: pa.id,
      name: "Penguji",
      phone: payload.phone,
    });
    assert.equal(
      (
        await api(a.token, `leads/${lead.id}`, "PATCH", {
          optedOut: false,
          reason: "Penguji mengizinkan pengujian lanjutan.",
        })
      ).status,
      200,
    );
    assert.equal(
      (await api(a.token, `leads/${lead.id}`, "PATCH", { action: "resume" }))
        .status,
      200,
    );
    assert.equal(
      (await prisma.salesLead.findUniqueOrThrow({ where: { id: lead.id } }))
        .mode,
      "MANUAL",
    );
    await recordSalesIncoming(incoming);
    await recordSalesIncoming(incoming);
    assert.equal(
      await prisma.salesMessage.count({ where: { leadId: lead.id } }),
      beforeIncoming + 1,
    );
    assert.equal(
      (await prisma.salesLead.findUniqueOrThrow({ where: { id: lead.id } }))
        .mode,
      "STOPPED",
    );
    assert.equal(
      (await api(a.token, `leads/${lead.id}`, "PATCH", { action: "resume" }))
        .status,
      400,
    );
    assert.equal(
      (await api(a.token, `leads/${lead.id}`, "PATCH", { profileId: pb.id }))
        .status,
      403,
    );
    assert.equal(
      (
        await api(admin.token, `leads/${lead.id}`, "PATCH", {
          profileId: pb.id,
        })
      ).status,
      200,
    );
    assert.equal((await api(a.token, `leads/${lead.id}`)).status, 404);
    assert.equal((await api(b.token, `leads/${lead.id}`)).status, 200);
    // AI integration uses an injected completion adapter; no provider HTTP calls or real keys.
    const savedKeys = [
      process.env.OPENAI_API_KEY,
      process.env.ANTHROPIC_API_KEY,
    ];
    process.env.OPENAI_API_KEY = "fake-key-no-network";
    process.env.ANTHROPIC_API_KEY = "fake-key-no-network";
    try {
      const aiSession = {
        role: "MARKETING" as const,
        userId: a.id,
        username: "fixture@example.invalid",
        name: "Evaluator",
        teamIds: [],
      };
      const reply = {
        reply:
          "Bagian mana yang paling merepotkan saat kirim katalog lewat WA, kak?",
        summary: "Butuh katalog lebih mudah.",
        facts: ["Memakai WA"],
        uncertainties: ["Belum tahu kebutuhan lengkap"],
        nextStep: "Gali kebutuhan",
        action: "REPLY",
      };
      let calls = 0;
      const mock = async (_model: unknown, prompt: { user: string }) => {
        calls++;
        assert.ok(!prompt.user.includes("SECRET TEST EXPECTATION"));
        return {
          text: JSON.stringify(reply),
          inputTokens: 1000,
          outputTokens: 200,
          cachedTokens: 0,
          durationMs: 50,
          complete: true,
        };
      };
      const labBody = {
        profileId: pa.id,
        model: AI_MODELS[0].id,
        mode: "LAB",
        scenarioId: "beginner",
        clientKey: randomUUID(),
      };
      const lab = await generateAiRun(aiSession, labBody, mock);
      assert.equal(lab.status, "SUCCEEDED");
      assert.equal(lab.estimatedMicroUsd, 200);
      assert.equal((await generateAiRun(aiSession, labBody, mock)).id, lab.id);
      assert.equal(calls, 1);
      assert.equal((await api(b.token, `ai?profileId=${pa.id}`)).status, 404);
      assert.equal((await api(cmo.token, `ai?profileId=${pa.id}`)).status, 200);
      const ratings = {
        accuracy: 4,
        naturalness: 4,
        context: 4,
        clarity: 4,
        restraint: 4,
      };
      assert.equal(
        (await api(cmo.token, `ai/${lab.id}`, "PATCH", { ratings })).status,
        404,
      );
      assert.equal(
        (
          await api(a.token, `ai/${lab.id}`, "PATCH", {
            ratings: { accuracy: 6 },
          })
        ).status,
        400,
      );
      assert.equal(
        (await api(a.token, `ai/${lab.id}`, "PATCH", { ratings })).status,
        200,
      );
      const previousBudget = process.env.SALES_AI_PROFILE_DAILY_USD;
      process.env.SALES_AI_PROFILE_DAILY_USD = "0.000001";
      try {
        await assert.rejects(
          generateAiRun(
            aiSession,
            { ...labBody, clientKey: randomUUID() },
            mock,
          ),
          (e) => (e as { status?: number }).status === 429,
        );
      } finally {
        if (previousBudget === undefined)
          delete process.env.SALES_AI_PROFILE_DAILY_USD;
        else process.env.SALES_AI_PROFILE_DAILY_USD = previousBudget;
      }
      assert.equal(calls, 1, "budget failure must not call provider");
      const newLead = await prisma.salesLead.create({
        data: {
          profileId: pa.id,
          name: "AI test",
          phone: "12025550104",
          city: "Jember",
          source: "Internal",
          isTest: true,
        },
      });
      leadIds.push(newLead.id);
      await prisma.salesTestContact.create({
        data: {
          profileId: pa.id,
          name: "AI examiner",
          phone: newLead.phone,
          scenario: "SECRET TEST EXPECTATION",
        },
      });
      await prisma.salesMessage.create({
        data: {
          profileId: pa.id,
          leadId: newLead.id,
          direction: "IN",
          text: "Saya belum punya website",
          status: "READ",
          clientKey: randomUUID(),
        },
      });
      const draft = await generateAiRun(
        aiSession,
        {
          ...labBody,
          leadId: newLead.id,
          mode: "DRAFT",
          clientKey: randomUUID(),
        },
        mock,
      );
      assert.equal(draft.status, "SUCCEEDED");
      const count = await prisma.salesMessage.count({
        where: { leadId: newLead.id },
      });
      const aiHistory = await api(
        a.token,
        `ai?profileId=${pa.id}&leadId=${newLead.id}`,
      );
      assert.equal(aiHistory.status, 200);
      assert.equal(aiHistory.body.conversationTotals[0].estimatedMicroUsd, 200);
      assert.ok(
        !JSON.stringify(aiHistory.body).includes("fake-key-no-network"),
      );

      const applied = await api(a.token, `ai/${draft.id}`, "PATCH", {
        action: "apply",
      });
      assert.equal(applied.status, 200);
      assert.equal(applied.body.reply, reply.reply);
      assert.equal(
        await prisma.salesMessage.count({ where: { leadId: newLead.id } }),
        count,
        "applying only fills draft, never queues a message",
      );
      await prisma.salesMessage.create({
        data: {
          profileId: pa.id,
          leadId: newLead.id,
          direction: "IN",
          text: "Ada biaya bulanan?",
          status: "READ",
          clientKey: randomUUID(),
        },
      });
      assert.equal(
        (await api(a.token, `ai/${draft.id}`, "PATCH", { action: "apply" }))
          .status,
        409,
        "new incoming makes old draft stale",
      );
      await prisma.salesLead.update({
        where: { id: newLead.id },
        data: { mode: "STOPPED", optedOut: true },
      });
      const oldCalls = calls;
      await assert.rejects(
        generateAiRun(
          aiSession,
          {
            ...labBody,
            leadId: newLead.id,
            mode: "DRAFT",
            clientKey: randomUUID(),
          },
          mock,
        ),
        (e) => (e as { status?: number }).status === 409,
      );
      assert.equal(calls, oldCalls);
    } finally {
      for (const [i, key] of [
        "OPENAI_API_KEY",
        "ANTHROPIC_API_KEY",
      ].entries()) {
        if (savedKeys[i] === undefined) delete process.env[key];
        else process.env[key] = savedKeys[i];
      }
    }
    console.log(
      "Sales + AI integration passed; provider transport is mocked, no external API or WhatsApp messages sent.",
    );
  } finally {
    await prisma.salesAiRun.deleteMany({
      where: { profileId: { in: profiles } },
    });
    await prisma.salesMessage.deleteMany({
      where: { profileId: { in: profiles } },
    });
    await prisma.salesActivity.deleteMany({
      where: { leadId: { in: leadIds } },
    });
    await prisma.salesLead.deleteMany({ where: { id: { in: leadIds } } });
    await prisma.salesTestContact.deleteMany({
      where: { profileId: { in: profiles } },
    });
    await prisma.salesProfile.deleteMany({
      where: { ownerKey: { in: users } },
    });
    await prisma.platformUser.deleteMany({ where: { id: { in: users } } });
    if (leaseBefore)
      await prisma.salesWorkerLease.updateMany({
        where: { id: "sales", token: fixtureToken },
        data: {
          token: leaseBefore.token,
          heartbeatAt: leaseBefore.heartbeatAt,
        },
      });
    else
      await prisma.salesWorkerLease.deleteMany({
        where: { id: "sales", token: fixtureToken },
      });
    await prisma.$disconnect();
  }
});
