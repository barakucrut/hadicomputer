"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/admin/ui/button";
import { Badge } from "@/components/admin/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/admin/ui/card";
import { ConfirmDialog } from "@/components/admin/ui/confirm-dialog";
import { Switch } from "@/components/admin/ui/switch";
import { useToast } from "@/components/admin/ui/toast";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { connectionFresh } from "@/lib/sales/model";
import { ReportTable } from "../server-monitor/report-table";
import { Field, TextArea } from "./fields";
import {
  salesApi,
  timeLabel,
  type SalesProfileView,
  type TestContact,
} from "./types";

const CONNECTION: Record<string, string> = {
  DISCONNECTED: "Terputus",
  CONNECTED: "Terhubung",
  REQUESTED: "Menunggu worker",
  CONNECTING: "Menghubungkan",
  QR: "Pindai QR",
  RECONNECTING: "Menyambungkan ulang",
  ERROR: "Perlu diperiksa",
};
export function ConnectionPanel({
  profile,
  superadmin,
  owners,
  onRefresh,
}: {
  profile: SalesProfileView;
  superadmin: boolean;
  owners: { id: string; name: string }[];
  onRefresh: () => void;
}) {
  const toast = useToast();
  const [current, setCurrent] = useState(profile),
    [worker, setWorker] = useState<string | null>(null);
  const [contacts, setContacts] = useState<TestContact[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [remove, setRemove] = useState<TestContact | null>(null),
    [disconnect, setDisconnect] = useState(false);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const [data, list] = await Promise.all([
          salesApi<{
            profile: SalesProfileView;
            workerHeartbeat: string | null;
          }>(`profiles/${profile.id}`),
          salesApi<{ contacts: TestContact[] }>(
            `contacts?profileId=${profile.id}`,
          ),
        ]);
        if (alive) {
          setCurrent(data.profile);
          setWorker(data.workerHeartbeat);
          setContacts(list.contacts);
          setError("");
        }
      } catch (e) {
        if (alive) setError((e as Error).message);
      }
    };
    void load();
    const interval = setInterval(() => {
      if (!document.hidden) void load();
    }, 4000);
    return () => {
      alive = false;
      clearInterval(interval);
    };
  }, [profile.id, profile.updatedAt]);
  const act = async (body: unknown) => {
    setBusy(true);
    try {
      await salesApi(`profiles/${profile.id}`, "PATCH", body);
      onRefresh();
      toast.success("Pengaturan diperbarui.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const workerOnline = connectionFresh(worker),
    online =
      workerOnline &&
      connectionFresh(current.heartbeatAt) &&
      current.connection === "CONNECTED";
  return (
    <div className="space-y-4">
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Koneksi WhatsApp</CardTitle>
            <CardDescription>
              Satu sesi khusus Rigspace per marketing.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant={online ? "success" : "warning"}>
                {online
                  ? "Terhubung"
                  : workerOnline
                    ? (CONNECTION[current.connection] ?? current.connection)
                    : "Worker offline"}
              </Badge>
              <Badge variant="info">Testing saja</Badge>
              <Badge variant={current.paused ? "destructive" : "secondary"}>
                {current.paused ? "Pengiriman dihentikan" : "Manual"}
              </Badge>
            </div>
            <p className="text-xs">
              Nomor: {current.connectedPhone ?? "Belum terhubung"}
              <br />
              Worker terakhir aktif: {timeLabel(worker)}
            </p>
            {current.lastError && (
              <p className="admin-form-hint">{current.lastError}</p>
            )}
            {current.qrData && current.canControl && workerOnline && (
              <div className="flex justify-center rounded-lg border border-[#e2e8f0] p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={current.qrData}
                  alt="QR untuk menghubungkan WhatsApp marketing"
                  width={280}
                  height={280}
                  className="h-auto max-w-full"
                />
              </div>
            )}
            {current.canControl ? (
              <>
                <div className="flex flex-wrap gap-2">
                  <Button
                    disabled={busy || !workerOnline || online}
                    onClick={() => act({ action: "connect" })}
                  >
                    Hubungkan WhatsApp
                  </Button>
                  <Button
                    variant="outline"
                    disabled={busy || !current.desiredOnline}
                    onClick={() => setDisconnect(true)}
                  >
                    Putuskan
                  </Button>
                </div>
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span>Hentikan semua pengiriman profil ini</span>
                  <Switch
                    aria-label="Hentikan semua pengiriman"
                    checked={current.paused}
                    disabled={busy}
                    onCheckedChange={(paused) => act({ paused })}
                  />
                </div>
              </>
            ) : (
              <p className="admin-form-hint">
                Pemantauan tim saja. Koneksi dan pengiriman dikelola pemilik
                nomor atau Superadmin.
              </p>
            )}
            <p className="admin-form-hint">
              Pindai melalui WhatsApp → Perangkat tertaut. Pesan hanya dikirim
              ke nomor uji yang terdaftar. Bot AI belum aktif.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Identitas Marketing</CardTitle>
            <CardDescription>
              Disiapkan sebagai konteks fase AI berikutnya.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              key={profile.id + profile.displayName + profile.tone}
              className="space-y-4"
              onSubmit={async (e) => {
                e.preventDefault();
                await act(Object.fromEntries(new FormData(e.currentTarget)));
              }}
            >
              <Field label="Nama marketing">
                {(id) => (
                  <Input
                    id={id}
                    name="displayName"
                    defaultValue={profile.displayName}
                    maxLength={150}
                    required
                    disabled={!profile.canControl}
                  />
                )}
              </Field>
              <Field label="Gaya bahasa">
                {(id) => (
                  <Input
                    id={id}
                    name="tone"
                    defaultValue={profile.tone}
                    maxLength={300}
                    required
                    disabled={!profile.canControl}
                  />
                )}
              </Field>
              <Field label="Panduan produk / fitur">
                {(id) => (
                  <TextArea
                    id={id}
                    name="productGuide"
                    defaultValue={profile.productGuide ?? ""}
                    maxLength={10000}
                    disabled={!profile.canControl}
                  />
                )}
              </Field>
              <Field label="Panduan harga / batas negosiasi">
                {(id) => (
                  <TextArea
                    id={id}
                    name="pricingGuide"
                    defaultValue={profile.pricingGuide ?? ""}
                    maxLength={10000}
                    disabled={!profile.canControl}
                  />
                )}
              </Field>
              {profile.canControl && (
                <Button disabled={busy}>Simpan Identitas</Button>
              )}
            </form>
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Nomor Pengujian</CardTitle>
          <CardDescription>
            Daftar izin per nomor marketing. Buat juga prospek uji dengan nomor
            yang sama untuk membuka inbox. Skenario penguji dipisahkan dari
            panduan marketing.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {profile.canControl && (
            <form
              className="grid items-end gap-4 sm:grid-cols-2"
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                setBusy(true);
                try {
                  await salesApi("contacts", "POST", {
                    ...Object.fromEntries(new FormData(form)),
                    profileId: profile.id,
                  });
                  form.reset();
                  const list = await salesApi<{ contacts: TestContact[] }>(
                    `contacts?profileId=${profile.id}`,
                  );
                  setContacts(list.contacts);
                  toast.success("Nomor penguji ditambahkan.");
                } catch (error) {
                  toast.error((error as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Field label="Nama penguji">
                {(id) => <Input id={id} name="name" required maxLength={150} />}
              </Field>
              <Field label="Nomor penguji">
                {(id) => (
                  <Input
                    id={id}
                    name="phone"
                    type="tel"
                    placeholder="62812…"
                    required
                    maxLength={30}
                  />
                )}
              </Field>
              <Field label="Skenario penguji (opsional)">
                {(id) => (
                  <Input
                    id={id}
                    name="scenario"
                    maxLength={5000}
                    placeholder="Mis. skeptis harga, belum punya website"
                  />
                )}
              </Field>
              <Button disabled={busy}>Tambah Nomor Uji</Button>
            </form>
          )}
          <ReportTable
            headings={["Penguji", "Nomor", "Skenario", "Aksi"]}
            rows={contacts.map((contact) => ({
              key: contact.id,
              cells: [
                contact.name,
                contact.phone,
                <span
                  key="scenario"
                  className="whitespace-pre-wrap break-words"
                >
                  {contact.scenario ?? "—"}
                </span>,
                profile.canControl ? (
                  <Button
                    key="remove"
                    size="sm"
                    variant="destructive"
                    onClick={() => setRemove(contact)}
                  >
                    Cabut Izin
                  </Button>
                ) : (
                  "—"
                ),
              ],
            }))}
            empty="Belum ada nomor uji. Semua pengiriman diblokir."
          />
        </CardContent>
      </Card>
      {superadmin && (
        <Card>
          <CardHeader>
            <CardTitle>Tambahkan Profil Tim</CardTitle>
            <CardDescription>
              Akun tim harus sudah aktif di menu Tim Platform.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="grid items-end gap-4 sm:grid-cols-3"
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                setBusy(true);
                try {
                  await salesApi(
                    "profiles",
                    "POST",
                    Object.fromEntries(new FormData(form)),
                  );
                  form.reset();
                  onRefresh();
                  toast.success("Profil tim dibuat.");
                } catch (error) {
                  toast.error((error as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Field label="Akun tim">
                {(id) => (
                  <Select id={id} name="ownerKey" required>
                    <option value="">Pilih akun</option>
                    {owners.map((owner) => (
                      <option value={owner.id} key={owner.id}>
                        {owner.name}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Nama marketing">
                {(id) => (
                  <Input id={id} name="displayName" required maxLength={150} />
                )}
              </Field>
              <Button disabled={busy}>Buat Profil</Button>
            </form>
          </CardContent>
        </Card>
      )}
      <ConfirmDialog
        open={!!remove}
        onOpenChange={(open) => !open && setRemove(null)}
        title="Cabut Izin Nomor Uji?"
        description={`Pengiriman berikutnya ke ${remove?.name ?? "nomor ini"} diblokir dan pesan antre dibatalkan.`}
        confirmLabel="Cabut Izin"
        loading={busy}
        onConfirm={async () => {
          if (!remove) return;
          setBusy(true);
          try {
            await salesApi("contacts", "DELETE", {
              profileId: profile.id,
              phone: remove.phone,
            });
            setContacts(contacts.filter((c) => c.id !== remove.id));
            setRemove(null);
          } catch (e) {
            toast.error((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      />
      <ConfirmDialog
        open={disconnect}
        onOpenChange={setDisconnect}
        title="Putuskan Koneksi?"
        description="Pesan antre dibatalkan. Sesi tersimpan untuk dihubungkan lagi; perangkat tetap tertaut di WhatsApp."
        confirmLabel="Putuskan"
        loading={busy}
        onConfirm={async () => {
          await act({ action: "disconnect" });
          setDisconnect(false);
        }}
      />
    </div>
  );
}
