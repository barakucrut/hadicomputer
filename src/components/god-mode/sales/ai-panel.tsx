"use client";
import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/admin/ui/card";
import { Button } from "@/components/admin/ui/button";
import { Badge } from "@/components/admin/ui/badge";
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/admin/ui/dialog";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/admin/ui/toast";
import { ReportTable } from "../server-monitor/report-table";
import { Field, TextArea } from "./fields";
import { salesApi, timeLabel, type SalesProfileView } from "./types";
import {
  AI_MODELS,
  RATING_FIELDS,
  usd,
  type AiRunView,
  type Ratings,
} from "@/lib/sales/ai/models";
import { AI_SCENARIOS } from "@/lib/sales/ai/scenarios";

type Meta = {
  conversationTotals: {
    model: string;
    estimatedMicroUsd: number;
    measured: number;
    total: number;
  }[];
  models: ((typeof AI_MODELS)[number] & { configured: boolean })[];
  runs: AiRunView[];
  usedMicroUsd: number;
  limits: { profileDailyMicroUsd: number; globalDailyMicroUsd: number };
  recommendation: {
    winner: string | null;
    results: {
      id: string;
      count: number;
      scenarios: number;
      score: number;
      cost: number;
      eligible: boolean;
    }[];
  };
};
export function AiPanel({
  profile,
  leadId,
  onApply,
}: {
  profile: SalesProfileView;
  leadId?: string;
  onApply?: (text: string) => void;
}) {
  const toast = useToast();
  const [meta, setMeta] = useState<Meta | null>(null),
    [error, setError] = useState("");
  const [chosen, setChosen] = useState<string[]>(
    leadId ? [profile.aiModel] : ["gpt-6-luna", "claude-haiku-5-5"],
  );
  const [scenario, setScenario] = useState("beginner"),
    [busy, setBusy] = useState(false),
    [progress, setProgress] = useState("");
  const [review, setReview] = useState<AiRunView | null>(null),
    [revision, setRevision] = useState(0);
  const pending = useRef(new Map<string, string>());
  const stopped = useRef(false),
    alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      stopped.current = true;
    };
  }, []);
  useEffect(() => {
    let active = true;
    setError("");
    void salesApi<Meta>(
      `ai?profileId=${profile.id}${leadId ? `&leadId=${leadId}` : ""}`,
    )
      .then((data) => {
        if (active) setMeta(data);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [profile.id, leadId, revision]);
  const refresh = () => setRevision((v) => v + 1);
  const generate = async (all: boolean) => {
    if (busy) return;
    setBusy(true);
    stopped.current = false;
    setError("");
    const cases = leadId
      ? [null]
      : all
        ? AI_SCENARIOS.map((s) => s.id)
        : [scenario];
    try {
      for (const caseId of cases)
        for (const model of chosen) {
          if (stopped.current || !alive.current) return;
          setProgress(
            `${AI_MODELS.find((m) => m.id === model)?.name} · ${caseId ?? "percakapan"}`,
          );
          const operation = `${profile.id}:${leadId ?? caseId}:${model}`;
          const clientKey =
            pending.current.get(operation) ?? crypto.randomUUID();
          pending.current.set(operation, clientKey);
          const result = await salesApi<{ run: AiRunView }>("ai", "POST", {
            profileId: profile.id,
            leadId,
            model,
            mode: leadId ? "DRAFT" : "LAB",
            scenarioId: caseId,
            clientKey,
          });
          pending.current.delete(operation);
          if (alive.current) {
            setMeta((old) =>
              old
                ? {
                    ...old,
                    runs: [
                      result.run,
                      ...old.runs.filter((r) => r.id !== result.run.id),
                    ].slice(0, 100),
                  }
                : old,
            );
            refresh();
          }
          if (result.run.status !== "SUCCEEDED") {
            toast.error(result.run.error ?? "Request belum berhasil.");
          }
        }
    } catch (e) {
      if (alive.current) setError((e as Error).message);
    } finally {
      if (alive.current) {
        setBusy(false);
        setProgress("");
        refresh();
      }
    }
  };
  const latestModels = chosen
    .map((model) =>
      meta?.runs.find(
        (r) => r.model === model && (leadId || r.scenarioId === scenario),
      ),
    )
    .filter((r): r is AiRunView => !!r);
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>
          {leadId ? "AI Pendamping" : "Lab Perbandingan AI"}
        </CardTitle>
        <CardDescription>
          {leadId
            ? "Membuat draf dari panduan dan maksimal 16 pesan terbaru. Tidak mengirim ke WhatsApp."
            : "Uji OpenAI dan Claude pada transkrip simulasi yang sama, lalu nilai hasilnya."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="admin-form-hint">
          {leadId
            ? "Saat diminta, isi pesan dan ringkasan kebutuhan dikirim ke provider yang dipilih. Nomor, email, dan tautan disamarkan secara dasar; nama/data lain dalam teks belum tentu tersamarkan. Hanya untuk prospek uji berizin."
            : "Pengujian memakai transkrip sintetis dan panduan marketing. Skenario tersembunyi penguji WhatsApp tidak dikirim ke AI."}
        </p>
        {error && (
          <p role="alert" className="text-xs text-red-600">
            {error}
          </p>
        )}
        {!meta && !error && (
          <p className="text-xs" role="status">
            Memuat konfigurasi AI...
          </p>
        )}
        {meta && (
          <>
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">Draf saja</Badge>
              <Badge variant="info">
                Estimasi hari ini {usd(meta.usedMicroUsd)} /{" "}
                {usd(meta.limits.profileDailyMicroUsd)}
              </Badge>
            </div>
            {(!meta.models.some(
              (m) => m.provider === "openai" && m.configured,
            ) ||
              !meta.models.some(
                (m) => m.provider === "anthropic" && m.configured,
              )) && (
              <p className="admin-form-hint">
                API key provider belum lengkap. Superadmin mengisi
                OPENAI_API_KEY dan ANTHROPIC_API_KEY di .env server; token tidak
                dimasukkan di browser.
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              {meta.models.map((model) => (
                <label
                  key={model.id}
                  className={`admin-choice-card pr-12! focus-within:outline-1 focus-within:outline-offset-2 focus-within:outline-red-600 ${chosen.includes(model.id) ? "is-active" : ""}`}
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={chosen.includes(model.id)}
                    disabled={
                      busy ||
                      !profile.canControl ||
                      (!model.configured && !chosen.includes(model.id))
                    }
                    onChange={(e) =>
                      setChosen((old) =>
                        e.target.checked
                          ? [...old, model.id]
                          : old.filter((id) => id !== model.id),
                      )
                    }
                  />
                  <span
                    aria-hidden="true"
                    className="admin-choice-indicator"
                    style={{ width: 24, height: 24 }}
                  >
                    {chosen.includes(model.id) && <Check size={16} />}
                  </span>
                  <span className="min-w-0 text-xs">
                    <strong className="block">{model.name}</strong>
                    <span className="block">
                      {model.tier} ·{" "}
                      {model.configured ? "Key tersedia" : "Key belum diatur"}
                    </span>
                    <span className="block text-[#525854]">
                      Input ${model.input} / output ${model.output} per 1 juta
                      token
                    </span>
                  </span>
                </label>
              ))}
            </div>
            <p className="text-xs text-[#525854]">
              Sumber tarif:{" "}
              {AI_MODELS.map((m, i) => (
                <span key={m.id}>
                  {i > 0 ? " · " : ""}
                  <a
                    className="underline"
                    href={m.source}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {m.name}
                  </a>
                </span>
              ))}
            </p>
            {!leadId && (
              <Field label="Skenario simulasi">
                {(id) => (
                  <Select
                    id={id}
                    value={scenario}
                    disabled={busy}
                    onChange={(e) => setScenario(e.target.value)}
                  >
                    {AI_SCENARIOS.map((s) => (
                      <option value={s.id} key={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            )}
            {!leadId && (
              <div className="rounded-lg bg-[#f5f6f4] p-4 text-xs leading-relaxed">
                {AI_SCENARIOS.find((s) => s.id === scenario)?.messages[0].text}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {profile.canControl && (
                <>
                  <Button
                    disabled={
                      busy ||
                      !chosen.length ||
                      chosen.some(
                        (id) =>
                          !meta.models.find((m) => m.id === id)?.configured,
                      )
                    }
                    onClick={() => generate(false)}
                  >
                    {busy
                      ? "Memproses..."
                      : leadId
                        ? "Buat Draf Pembanding"
                        : "Uji Skenario Ini"}
                  </Button>
                  {!leadId && (
                    <Button
                      variant="outline"
                      disabled={
                        busy ||
                        !chosen.length ||
                        chosen.some(
                          (id) =>
                            !meta.models.find((m) => m.id === id)?.configured,
                        )
                      }
                      onClick={() => generate(true)}
                    >
                      Uji Semua 5 Skenario
                    </Button>
                  )}
                  {busy && (
                    <Button
                      variant="outline"
                      onClick={() => {
                        stopped.current = true;
                        setProgress(
                          "Berhenti setelah request berjalan selesai.",
                        );
                      }}
                    >
                      Hentikan Setelah Request Ini
                    </Button>
                  )}
                </>
              )}
              <Button variant="ghost" disabled={busy} onClick={refresh}>
                Refresh Hasil
              </Button>
            </div>
            {progress && (
              <p role="status" className="text-xs">
                {progress}
              </p>
            )}
            <div className="grid gap-4 lg:grid-cols-2">
              {latestModels.map((run) => (
                <div
                  key={run.id}
                  className="min-w-0 space-y-3 rounded-lg border border-[#e2e8f0] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-sm">
                      {AI_MODELS.find((m) => m.id === run.model)?.name ??
                        run.model}
                    </strong>
                    <Badge
                      variant={
                        run.status === "SUCCEEDED"
                          ? "success"
                          : run.status === "RUNNING"
                            ? "info"
                            : "warning"
                      }
                    >
                      {run.status}
                    </Badge>
                  </div>
                  {run.output && (
                    <>
                      <p className="whitespace-pre-wrap break-words text-sm">
                        {run.output.reply || "Tidak menyarankan balasan."}
                      </p>
                      <Badge
                        variant={
                          run.output.action === "REPLY"
                            ? "secondary"
                            : "warning"
                        }
                      >
                        {run.output.action}
                      </Badge>
                      <p className="break-words text-xs">
                        <strong>Ringkasan:</strong> {run.output.summary}
                      </p>
                      <p className="break-words text-xs">
                        <strong>Fakta:</strong>{" "}
                        {run.output.facts.join(" · ") ||
                          "Belum cukup informasi"}
                      </p>
                      <p className="break-words text-xs">
                        <strong>Belum pasti:</strong>{" "}
                        {run.output.uncertainties.join(" · ") || "—"}
                      </p>
                      <p className="break-words text-xs">
                        <strong>Berikutnya:</strong> {run.output.nextStep}
                      </p>
                    </>
                  )}
                  {run.error && <p className="admin-form-hint">{run.error}</p>}
                  <p className="text-[11px] text-[#525854]">
                    {run.inputTokens ?? "—"} token masuk ·{" "}
                    {run.outputTokens ?? "—"} keluar ·{" "}
                    {run.durationMs === null
                      ? "—"
                      : `${(run.durationMs / 1000).toFixed(1)} dtk`}{" "}
                    ·{" "}
                    {run.estimatedMicroUsd === null
                      ? "Biaya belum pasti"
                      : usd(run.estimatedMicroUsd)}{" "}
                    / respons
                  </p>
                  {leadId &&
                    meta.conversationTotals
                      ?.filter((t) => t.model === run.model)
                      .map((t) => (
                        <p key={t.model} className="text-[11px] text-[#525854]">
                          Total model ini pada prospek:{" "}
                          {usd(t.estimatedMicroUsd)} dari {t.measured} request
                          terukur / {t.total} request. Termasuk pengujian draf
                          yang tidak dipakai.
                        </p>
                      ))}
                  {run.estimatedMicroUsd !== null && (
                    <p className="text-[11px] text-[#525854]">
                      Ilustrasi 20 respons dengan konteks sama:{" "}
                      {usd(run.estimatedMicroUsd * 20)}. Percakapan nyata
                      berubah panjang.
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {profile.canControl && run.status === "SUCCEEDED" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setReview(run)}
                      >
                        {run.ratings ? "Ubah Penilaian" : "Nilai Kualitas"}
                      </Button>
                    )}
                    {onApply &&
                      profile.canControl &&
                      run.status === "SUCCEEDED" &&
                      run.output?.action === "REPLY" && (
                        <Button
                          size="sm"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              const data = await salesApi<{ reply: string }>(
                                `ai/${run.id}`,
                                "PATCH",
                                { action: "apply" },
                              );
                              onApply(data.reply);
                              toast.success(
                                "Draf dimasukkan ke kolom pesan. Tinjau lalu kirim manual.",
                              );
                            } catch (e) {
                              toast.error((e as Error).message);
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          Gunakan Draf
                        </Button>
                      )}
                  </div>
                </div>
              ))}
            </div>
            {!leadId && (
              <>
                <p className="text-xs">
                  {meta.recommendation.winner
                    ? `Rekomendasi berdasarkan penilaian dan biaya sampel: ${AI_MODELS.find((m) => m.id === meta.recommendation.winner)?.name}.`
                    : "Belum ada pemenang teruji. Nilai minimal 3 skenario identik pada sedikitnya 2 model; rata-rata ≥4, akurasi ≥4, tidak ada kriteria <3."}
                </p>
                {meta.recommendation.winner && profile.canControl && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await salesApi(`profiles/${profile.id}`, "PATCH", {
                          aiModel: meta.recommendation.winner,
                        });
                        toast.success(
                          "Model pilihan tersimpan. Refresh halaman untuk memperbarui pilihan inbox.",
                        );
                      } catch (e) {
                        toast.error((e as Error).message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    Simpan Model Rekomendasi
                  </Button>
                )}
                <ReportTable
                  headings={[
                    "Model",
                    "Skenario dinilai",
                    "Kualitas / 5",
                    "Rata-rata USD / respons",
                  ]}
                  rows={meta.recommendation.results.map((r) => ({
                    key: r.id,
                    cells: [
                      AI_MODELS.find((m) => m.id === r.id)?.name,
                      r.scenarios,
                      r.count ? r.score.toFixed(2) : "—",
                      r.count ? usd(r.cost) : "—",
                    ],
                  }))}
                />
                <ReportTable
                  headings={[
                    "Waktu",
                    "Skenario",
                    "Model",
                    "Status",
                    "Penilaian",
                  ]}
                  rows={meta.runs.map((run) => ({
                    key: run.id,
                    cells: [
                      timeLabel(run.createdAt),
                      run.scenarioId ?? "Inbox",
                      AI_MODELS.find((m) => m.id === run.model)?.name ??
                        run.model,
                      run.status,
                      run.ratings ? (
                        `${(Object.values(run.ratings).reduce((a, b) => a + b, 0) / 5).toFixed(1)} / 5`
                      ) : profile.canControl && run.status === "SUCCEEDED" ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setReview(run)}
                        >
                          Nilai
                        </Button>
                      ) : (
                        "—"
                      ),
                    ],
                  }))}
                />
              </>
            )}
            <p className="admin-form-hint">
              Tarif referensi model-card 4 Desember 2026, USD standard tanpa
              diskon cache, pajak, kurs, atau biaya WhatsApp. Token output
              termasuk reasoning bila dihitung provider. Ini estimasi, bukan
              invoice. Request gagal/tidak pasti tetap menahan reservasi biaya
              sampai reset harian UTC. Hasil lab belum membuktikan peningkatan
              penjualan.
            </p>
          </>
        )}
        {review && (
          <ReviewDialog
            run={review}
            onClose={() => setReview(null)}
            onSaved={() => {
              setReview(null);
              refresh();
            }}
          />
        )}
      </CardContent>
    </Card>
  );
}
function ReviewDialog({
  run,
  onClose,
  onSaved,
}: {
  run: AiRunView;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      dismissible={!saving}
    >
      <DialogHeader>
        <DialogTitle>Nilai Kualitas Jawaban</DialogTitle>
        <DialogDescription>
          Nilai manusia 1 (buruk) hingga 5 (baik). Jangan menaikkan nilai hanya
          karena model lebih murah.
        </DialogDescription>
      </DialogHeader>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          const data = new FormData(e.currentTarget);
          const ratings = Object.fromEntries(
            Object.keys(RATING_FIELDS).map((key) => [
              key,
              Number(data.get(key)),
            ]),
          ) as Ratings;
          try {
            await salesApi(`ai/${run.id}`, "PATCH", {
              ratings,
              note: data.get("note"),
            });
            onSaved();
          } catch (e) {
            toast.error((e as Error).message);
          } finally {
            setSaving(false);
          }
        }}
      >
        <div className="max-h-[60vh] space-y-4 overflow-y-auto">
          <p className="whitespace-pre-wrap break-words rounded-lg bg-[#f5f6f4] p-3 text-xs">
            {run.output?.reply || "Tidak menyarankan balasan."}
          </p>
          {Object.entries(RATING_FIELDS).map(([key, label]) => (
            <Field key={key} label={label}>
              {(id) => (
                <Select
                  id={id}
                  name={key}
                  defaultValue={run.ratings?.[key as keyof Ratings] ?? ""}
                  required
                >
                  <option value="">Pilih nilai</option>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          ))}
          <Field label="Catatan evaluator">
            {(id) => (
              <TextArea
                id={id}
                name="note"
                defaultValue={run.reviewNote ?? ""}
                maxLength={1000}
              />
            )}
          </Field>
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={onClose}
          >
            Batal
          </Button>
          <Button disabled={saving}>Simpan Nilai</Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
