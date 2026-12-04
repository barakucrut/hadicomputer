import test from "node:test";
import assert from "node:assert/strict";
import {
  AI_MODELS,
  estimateMicroUsd,
  parseDraft,
  parseRatings,
  recommendModel,
  type AiRunView,
} from "../src/lib/sales/ai/models";
import { buildAiPrompt, redactContact } from "../src/lib/sales/ai/scenarios";
import {
  callAi,
  AiProviderError,
  parseCompletion,
} from "../src/lib/sales/ai/providers";

const output = {
  reply: "Biasanya kakak kirim daftar produk lewat chat, ya?",
  summary: "Pelanggan memakai WA.",
  facts: ["Memakai WhatsApp"],
  uncertainties: ["Belum tahu alur katalog"],
  nextStep: "Tanyakan kendala",
  action: "REPLY",
};
const context = {
  displayName: "Dimas",
  tone: "Santai sopan",
  productGuide: null,
  pricingGuide: null,
  needs: null,
  objection: null,
  messages: [{ role: "user", text: "Saya belum punya website." }],
};
test("AI costs are token-based microUSD and include output reasoning usage", () => {
  assert.equal(estimateMicroUsd(AI_MODELS[0], 5000, 400), 700);
  assert.equal(estimateMicroUsd(AI_MODELS[1], 5000, 400), 700);
  assert.equal(estimateMicroUsd(AI_MODELS[3], 5000, 400), 14000);
});
test("contact redaction preserves currency and removes phone/email/URL", () => {
  const value = redactContact(
    "WA +62 812-3456-7890 email test@example.com https://example.com Rp 1.500.000 dan Rp 150.000.000",
  );
  assert.ok(!value.includes("812-3456"));
  assert.ok(!value.includes("example.com"));
  assert.ok(value.includes("Rp 1.500.000"));
  assert.ok(value.includes("Rp 150.000.000"));
});
test("prompt keeps untrusted messages as data and has no examiner scenario annotation", () => {
  const prompt = buildAiPrompt(context);
  const parsed = JSON.parse(prompt.user);
  assert.equal(parsed.marketing, "Dimas");
  assert.equal(parsed.messages[0].text, context.messages[0].text);
  assert.ok(!("scenario" in parsed));
  assert.match(prompt.instructions, /DATA TAK DIPERCAYA/);
  assert.match(
    prompt.instructions,
    /jangan mengarang nominal|mengarang harga/i,
  );
  const bounded = buildAiPrompt({
    ...context,
    messages: Array.from({ length: 16 }, (_, i) => ({
      role: "user",
      text: `${i}-` + "x".repeat(1390),
    })),
  });
  const history = JSON.parse(bounded.user).messages;
  assert.ok(bounded.user.length <= 22000);
  assert.ok(history.length < 16);
  assert.match(history.at(-1).text, /^15-/);
});
test("draft validation prevents malformed/empty replies; handoff can be empty", () => {
  assert.equal(parseDraft(output).action, "REPLY");
  assert.throws(() => parseDraft({ ...output, reply: "" }));
  assert.throws(() => parseDraft({ ...output, action: "EXECUTE" }));
  assert.throws(() => parseDraft({ ...output, facts: [1] }));
  assert.equal(parseDraft({ ...output, reply: "", action: "STOP" }).reply, "");
});
test("ratings require complete integer scores 1–5", () => {
  const ratings = {
    accuracy: 4,
    naturalness: 5,
    context: 4,
    clarity: 4,
    restraint: 5,
  };
  assert.deepEqual(parseRatings(ratings), ratings);
  assert.throws(() => parseRatings({ ...ratings, accuracy: 0 }));
  assert.throws(() => parseRatings({ ...ratings, context: 4.5 }));
  assert.throws(() => parseRatings({ accuracy: 5 }));
});
function run(
  model: string,
  scenario: string,
  cost: number,
  quality = 4,
): AiRunView {
  return {
    id: `${model}-${scenario}`,
    profileId: "p",
    leadId: null,
    mode: "LAB",
    scenarioId: scenario,
    model,
    provider: model.startsWith("gpt") ? "openai" : "anthropic",
    status: "SUCCEEDED",
    contextHash: `same-${scenario}`,
    output: output as any,
    inputTokens: 5000,
    outputTokens: 400,
    cachedTokens: 0,
    estimatedMicroUsd: cost,
    reservedMicroUsd: 10000,
    durationMs: 1000,
    error: null,
    ratings: {
      accuracy: quality,
      naturalness: quality,
      context: quality,
      clarity: quality,
      restraint: quality,
    },
    reviewNote: null,
    reviewedBy: "Evaluator",
    createdAt: new Date().toISOString(),
  };
}
test("recommendation requires paired reviewed cases, then picks cheapest qualified model", () => {
  const cases = ["a", "b", "c"],
    a = AI_MODELS[0].id,
    b = AI_MODELS[1].id;
  assert.equal(recommendModel(cases.map((s) => run(a, s, 100))).winner, null);
  const runs = cases.flatMap((s) => [run(a, s, 100), run(b, s, 200)]);
  assert.equal(recommendModel(runs).winner, a);
  assert.equal(
    recommendModel(runs.filter((r) => r.scenarioId !== "c")).winner,
    null,
  );
  assert.equal(
    recommendModel(
      runs.map((r) =>
        r.model === a ? { ...r, ratings: { ...r.ratings!, accuracy: 2 } } : r,
      ),
    ).winner,
    b,
  );
  assert.equal(
    recommendModel(
      runs.map((r) => (r.model === a ? { ...r, contextHash: "unpaired" } : r)),
    ).winner,
    null,
  );
});
test("no recommendation across unbalanced case coverage or unreviewed outputs", () => {
  const a = AI_MODELS[0].id,
    b = AI_MODELS[1].id;
  const paired = ["a", "b", "c"].flatMap((s) => [
    run(a, s, 100),
    run(b, s, 200),
  ]);
  assert.equal(
    recommendModel(paired.map((r) => ({ ...r, ratings: null }))).winner,
    null,
  );
  assert.equal(
    recommendModel([
      ...paired,
      run(a, "d", 100),
      run(AI_MODELS[3].id, "d", 5000),
    ]).winner,
    null,
  );
});
test("provider parsers count cached input and all output; no silent zero-usage success", () => {
  const response = parseCompletion(
    "openai",
    {
      status: "completed",
      output: [
        {
          type: "message",
          content: [{ type: "output_text", text: JSON.stringify(output) }],
        },
      ],
      usage: {
        input_tokens: 500,
        output_tokens: 300,
        input_tokens_details: { cached_tokens: 100 },
      },
    },
    800,
  );
  assert.equal(response.outputTokens, 300);
  assert.equal(response.cachedTokens, 100);
  assert.equal(response.complete, true);
  assert.equal(
    parseCompletion("openai", { status: "completed" }, 10).complete,
    false,
  );
  const claude = parseCompletion(
    "anthropic",
    {
      stop_reason: "end_turn",
      content: [
        { type: "thinking", thinking: "private" },
        { type: "text", text: JSON.stringify(output) },
      ],
      usage: {
        input_tokens: 100,
        cache_read_input_tokens: 200,
        cache_creation_input_tokens: 50,
        output_tokens: 100,
      },
    },
    1000,
  );
  assert.equal(claude.inputTokens, 350);
  assert.ok(!claude.text.includes("private"));
});
test("provider adapters use fixed URLs, server-only auth, structured outputs and no tools", async () => {
  const keys = [process.env.OPENAI_API_KEY, process.env.ANTHROPIC_API_KEY];
  process.env.OPENAI_API_KEY = "test-openai-not-real";
  process.env.ANTHROPIC_API_KEY = "test-claude-not-real";
  try {
    for (const model of AI_MODELS.slice(0, 2)) {
      let observed: any;
      const mock: typeof fetch = async (input, init) => {
        observed = {
          url: String(input),
          headers: init?.headers,
          body: JSON.parse(String(init?.body)),
        };
        return Response.json(
          model.provider === "openai"
            ? {
                status: "completed",
                output: [
                  {
                    type: "message",
                    content: [
                      { type: "output_text", text: JSON.stringify(output) },
                    ],
                  },
                ],
                usage: { input_tokens: 10, output_tokens: 20 },
              }
            : {
                stop_reason: "end_turn",
                content: [{ type: "text", text: JSON.stringify(output) }],
                usage: { input_tokens: 10, output_tokens: 20 },
              },
        );
      };
      const result = await callAi(model, buildAiPrompt(context), mock);
      assert.equal(result.complete, true);
      assert.ok(
        observed.url.startsWith(
          model.provider === "openai"
            ? "https://api.openai.com/"
            : "https://api.anthropic.com/",
        ),
      );
      assert.equal(observed.body.tools, undefined);
      assert.ok(observed.headers.Authorization.startsWith("Bearer "));
      if (model.provider === "openai") assert.equal(observed.body.store, false);
      else assert.equal(observed.body.output_config.format.type, "json_schema");
    }
    await assert.rejects(
      callAi(AI_MODELS[0], buildAiPrompt(context), async () => {
        throw new Error("SECRET raw network error");
      }),
      (e) =>
        e instanceof AiProviderError &&
        e.kind === "UNKNOWN" &&
        !e.message.includes("SECRET"),
    );
    await assert.rejects(
      callAi(AI_MODELS[0], buildAiPrompt(context), async () =>
        Response.json({ error: "SECRET" }, { status: 401 }),
      ),
      (e) =>
        e instanceof AiProviderError &&
        e.kind === "AUTH" &&
        !e.message.includes("SECRET"),
    );
  } finally {
    for (const [i, key] of ["OPENAI_API_KEY", "ANTHROPIC_API_KEY"].entries()) {
      if (keys[i] === undefined) delete process.env[key];
      else process.env[key] = keys[i];
    }
  }
});
