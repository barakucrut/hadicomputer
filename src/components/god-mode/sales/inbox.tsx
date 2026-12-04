"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/admin/ui/button";
import { Badge } from "@/components/admin/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/admin/ui/card";
import { useToast } from "@/components/admin/ui/toast";
import { ConfirmDialog } from "@/components/admin/ui/confirm-dialog";
import { connectionFresh, MESSAGE_LABELS } from "@/lib/sales/model";
import { AiPanel } from "./ai-panel";
import { Field, TextArea } from "./fields";
import {
  salesApi,
  timeLabel,
  type ActivityView,
  type LeadView,
  type MessageView,
  type SalesProfileView,
} from "./types";

export function SalesInbox({
  leadId,
  profiles,
  onEdit,
  onBack,
}: {
  leadId: string;
  profiles: SalesProfileView[];
  onEdit: (lead: LeadView) => void;
  onBack: () => void;
}) {
  const toast = useToast();
  const [lead, setLead] = useState<LeadView | null>(null),
    [activities, setActivities] = useState<ActivityView[]>([]);
  const [messages, setMessages] = useState<MessageView[]>([]),
    [before, setBefore] = useState<string | null>(null);
  const [text, setText] = useState(""),
    [note, setNote] = useState(""),
    [error, setError] = useState("");
  const [busy, setBusy] = useState(false),
    [confirmStop, setConfirmStop] = useState(false),
    [loadingOlder, setLoadingOlder] = useState(false);
  const [revision, setRevision] = useState(0),
    [sendingUncertain, setSendingUncertain] = useState(false);
  const keyRef = useRef<{ text: string; key: string } | null>(null),
    scroller = useRef<HTMLDivElement>(null);
  const [connected, setConnected] = useState(false);
  const loadedOlder = useRef(false);
  useEffect(() => {
    let alive = true,
      loading = false;
    const load = async () => {
      if (loading) return;
      loading = true;
      try {
        const [detail, data] = await Promise.all([
          salesApi<{ lead: LeadView; activities: ActivityView[] }>(
            `leads/${leadId}`,
          ),
          salesApi<{ messages: MessageView[]; before: string | null }>(
            `messages?leadId=${leadId}`,
          ),
        ]);
        const status = await salesApi<{
          profile: SalesProfileView;
          workerHeartbeat: string | null;
        }>(`profiles/${detail.lead.profileId}`);
        if (!alive) return;
        setLead(detail.lead);
        setActivities(detail.activities);
        setError("");
        setConnected(
          status.profile.connection === "CONNECTED" &&
            status.profile.desiredOnline &&
            !status.profile.paused &&
            connectionFresh(status.workerHeartbeat) &&
            connectionFresh(status.profile.heartbeatAt),
        );
        const stick =
          !scroller.current ||
          scroller.current.scrollHeight -
            scroller.current.scrollTop -
            scroller.current.clientHeight <
            80;
        setMessages((old) => {
          const merged = new Map(old.map((m) => [m.id, m]));
          data.messages.forEach((m) => merged.set(m.id, m));
          return [...merged.values()].sort(
            (a, b) =>
              a.createdAt.localeCompare(b.createdAt) ||
              a.id.localeCompare(b.id),
          );
        });
        if (!loadedOlder.current)
          setBefore((previous) => previous ?? data.before);
        if (stick)
          requestAnimationFrame(() => {
            if (scroller.current)
              scroller.current.scrollTop = scroller.current.scrollHeight;
          });
      } catch (e) {
        if (alive) {
          setError((e as Error).message);
          setConnected(false);
        }
      } finally {
        loading = false;
      }
    };
    void load();
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, 4000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [leadId, revision]);
  const profile = profiles.find((p) => p.id === lead?.profileId),
    controllable = profile?.canControl ?? false;
  const changeMode = async (action: string) => {
    setBusy(true);
    try {
      await salesApi(`leads/${leadId}`, "PATCH", { action });
      setRevision((v) => v + 1);
      setConfirmStop(false);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  if (!lead)
    return (
      <Card>
        <CardContent className="p-5">
          <p role={error ? "alert" : "status"} className="text-sm">
            {error || "Memuat percakapan..."}
          </p>
          <Button variant="outline" className="mt-4" onClick={onBack}>
            Kembali
          </Button>
        </CardContent>
      </Card>
    );
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]!">
      <Card className="min-w-0">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>{lead.name}</CardTitle>
              <CardDescription>
                {lead.phone} · {profile?.displayName}
              </CardDescription>
            </div>
            <Button size="sm" variant="outline" onClick={onBack}>
              Daftar Prospek
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge
              variant={lead.mode === "STOPPED" ? "destructive" : "secondary"}
            >
              {lead.mode === "STOPPED" ? "Dihentikan" : "Manual"}
            </Badge>
            {lead.isTest && <Badge variant="info">Pengujian</Badge>}
            {lead.optedOut && (
              <Badge variant="destructive">Meminta berhenti</Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <p role="alert" className="text-xs text-red-600">
              {error}
            </p>
          )}
          {before && (
            <Button
              size="sm"
              variant="outline"
              disabled={loadingOlder}
              onClick={async () => {
                setLoadingOlder(true);
                try {
                  const data = await salesApi<{
                    messages: MessageView[];
                    before: string | null;
                  }>(`messages?leadId=${leadId}&before=${before}`);
                  setMessages((old) => [
                    ...data.messages,
                    ...old.filter(
                      (m) => !data.messages.some((x) => x.id === m.id),
                    ),
                  ]);
                  loadedOlder.current = true;
                  setBefore(data.before);
                } catch (e) {
                  toast.error((e as Error).message);
                } finally {
                  setLoadingOlder(false);
                }
              }}
            >
              {loadingOlder ? "Memuat..." : "Muat Pesan Sebelumnya"}
            </Button>
          )}
          <div
            ref={scroller}
            role="region"
            aria-label="Riwayat percakapan"
            tabIndex={0}
            className="flex h-[420px] max-h-[55vh] flex-col gap-3 overflow-y-auto rounded-lg bg-[#f5f6f4] p-3"
          >
            {!messages.length && (
              <p className="m-auto text-center text-xs text-[#525854]">
                Belum ada pesan. Daftarkan nomor penguji dan hubungkan WhatsApp
                untuk memulai.
              </p>
            )}
            {messages.map((m) => (
              <div
                key={m.id}
                className={`max-w-[90%] rounded-xl border border-[#e2e8f0] px-3 py-2 ${m.direction === "OUT" ? "self-end bg-white" : "self-start bg-[#e8edf5]"}`}
              >
                <p className="whitespace-pre-wrap break-words text-xs leading-relaxed">
                  {m.text}
                </p>
                <p className="mt-2 text-[10px] text-[#525854]">
                  {timeLabel(m.createdAt)} ·{" "}
                  {m.direction === "OUT"
                    ? (MESSAGE_LABELS[m.status] ?? m.status)
                    : "Masuk"}
                </p>
                {m.error && <p className="admin-form-hint">{m.error}</p>}
              </div>
            ))}
          </div>
          <p className="admin-form-hint">
            Fase ini mendukung teks manual. Foto, dokumen, dan voice note dibuka
            di WhatsApp. Pencatatan dimulai sejak koneksi aktif, tanpa impor
            riwayat lama.
          </p>
          {controllable ? (
            <form
              className="space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                if (busy) return;
                setBusy(true);
                // Preserve this key after a network failure: retry checks the original operation instead of creating a duplicate.
                const operation =
                  keyRef.current?.text === text
                    ? keyRef.current
                    : { text, key: crypto.randomUUID() };
                keyRef.current = operation;
                try {
                  await salesApi("messages", "POST", {
                    leadId,
                    text: operation.text,
                    clientKey: operation.key,
                  });
                  setText("");
                  keyRef.current = null;
                  setSendingUncertain(false);
                  setRevision((v) => v + 1);
                } catch (e) {
                  setSendingUncertain(true);
                  toast.error((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Field label="Pesan manual">
                {(id) => (
                  <TextArea
                    id={id}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    required
                    maxLength={5000}
                    disabled={busy}
                    placeholder="Tulis pesan untuk nomor penguji…"
                  />
                )}
              </Field>
              {sendingUncertain && (
                <p className="admin-form-hint">
                  Jika respons jaringan terputus, kirim ulang teks yang sama
                  untuk mengecek ID pesan sebelumnya. Periksa status antrean
                  sebelum menulis pesan baru.
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  disabled={
                    busy ||
                    !text.trim() ||
                    !connected ||
                    lead.mode === "STOPPED" ||
                    lead.optedOut ||
                    !lead.isTest ||
                    lead.stage === "REJECTED"
                  }
                >
                  {busy ? "Memproses..." : "Kirim Pesan"}
                </Button>
                <Button
                  type="button"
                  variant={lead.mode === "STOPPED" ? "outline" : "destructive"}
                  disabled={busy}
                  onClick={() =>
                    lead.mode === "STOPPED"
                      ? changeMode("resume")
                      : setConfirmStop(true)
                  }
                >
                  {lead.mode === "STOPPED"
                    ? "Lanjutkan Manual"
                    : "Hentikan Percakapan"}
                </Button>
              </div>
              {!connected && (
                <p className="admin-form-hint">
                  Hubungkan worker dan WhatsApp, lalu pastikan pengiriman profil
                  tidak dijeda.
                </p>
              )}
            </form>
          ) : (
            <p className="admin-form-hint">
              Mode pemantauan tim. Pengiriman hanya oleh pemilik nomor atau
              Superadmin.
            </p>
          )}
        </CardContent>
      </Card>
      <div className="space-y-4 min-w-0">
        {profile && (
          <AiPanel
            profile={profile}
            leadId={leadId}
            onApply={
              controllable
                ? (draft) => {
                    setText(draft);
                    keyRef.current = null;
                    setSendingUncertain(false);
                  }
                : undefined
            }
          />
        )}

        <Card>
          <CardHeader>
            <CardTitle>Konteks Prospek</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <p>
              <strong>Kota:</strong> {lead.city}
            </p>
            <p className="break-words">
              <strong>Sumber:</strong> {lead.source}
            </p>
            <p className="whitespace-pre-wrap break-words">
              <strong>Kebutuhan:</strong> {lead.needs || "Belum dicatat"}
            </p>
            <p className="whitespace-pre-wrap break-words">
              <strong>Keberatan:</strong> {lead.objection || "Belum dicatat"}
            </p>
            <p className="break-words">
              <strong>Berikutnya:</strong> {lead.nextAction || "Belum dicatat"}
            </p>
            <p>
              <strong>Follow-up:</strong> {timeLabel(lead.followUpAt)}
            </p>
            {controllable && (
              <Button variant="outline" size="sm" onClick={() => onEdit(lead)}>
                Edit Prospek
              </Button>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Aktivitas & Catatan</CardTitle>
            <CardDescription>100 aktivitas terakhir.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {controllable && (
              <form
                className="space-y-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setBusy(true);
                  try {
                    await salesApi(`leads/${leadId}`, "PATCH", {
                      action: "note",
                      text: note,
                    });
                    setNote("");
                    setRevision((v) => v + 1);
                  } catch (e) {
                    toast.error((e as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <Field label="Catatan marketing">
                  {(id) => (
                    <TextArea
                      id={id}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      maxLength={5000}
                      required
                    />
                  )}
                </Field>
                <Button size="sm" disabled={busy || !note.trim()}>
                  Tambah Catatan
                </Button>
              </form>
            )}
            <ol className="max-h-[400px] space-y-4 overflow-y-auto">
              {activities.map((a) => (
                <li key={a.id} className="text-xs">
                  <p className="whitespace-pre-wrap break-words">{a.text}</p>
                  <p className="mt-1 text-[10px] text-[#525854]">
                    {a.actor} · {timeLabel(a.createdAt)}
                  </p>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </div>
      <ConfirmDialog
        open={confirmStop}
        onOpenChange={setConfirmStop}
        title="Hentikan Percakapan?"
        description="Pesan yang masih mengantre dibatalkan. Pesan yang sudah diserahkan ke WhatsApp tidak dapat ditarik oleh tombol ini."
        confirmLabel="Hentikan"
        loading={busy}
        onConfirm={() => changeMode("stop")}
      />
    </div>
  );
}
