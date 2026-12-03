"use client";
import { useState } from "react";
import { Button } from "@/components/admin/ui/button";
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/admin/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/admin/ui/switch";
import { useToast } from "@/components/admin/ui/toast";
import { STAGES } from "@/lib/sales/model";
import { Field, TextArea } from "./fields";
import { salesApi, type LeadView, type SalesProfileView } from "./types";

function localDate(value: string | null) {
  if (!value) return "";
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
export function LeadForm({
  lead,
  profiles,
  superadmin,
  onClose,
  onSaved,
}: {
  lead?: LeadView;
  profiles: SalesProfileView[];
  superadmin: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [isTest, setIsTest] = useState(lead?.isTest ?? true),
    [optedOut, setOptedOut] = useState(lead?.optedOut ?? false);
  const [profileId, setProfileId] = useState(
    lead?.profileId ?? profiles.find((p) => p.canControl)?.id ?? "",
  );
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      dismissible={!saving}
      style={{ maxWidth: 680 }}
    >
      <DialogHeader>
        <DialogTitle>{lead ? "Edit Prospek" : "Tambah Prospek"}</DialogTitle>
        <DialogDescription>
          Data prospek terpisah dari merchant. Belum membuat website atau akun
          toko.
        </DialogDescription>
      </DialogHeader>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          setSaving(true);
          const data = Object.fromEntries(new FormData(event.currentTarget));
          try {
            await salesApi(
              lead ? `leads/${lead.id}` : "leads",
              lead ? "PATCH" : "POST",
              {
                ...data,
                profileId,
                isTest,
                optedOut,
                followUpAt: data.followUpAt
                  ? new Date(String(data.followUpAt)).toISOString()
                  : null,
              },
            );
            toast.success("Prospek disimpan.");
            onSaved();
            onClose();
          } catch (error) {
            toast.error((error as Error).message);
          } finally {
            setSaving(false);
          }
        }}
      >
        <div className="max-h-[65vh] space-y-4 overflow-y-auto px-1 pb-4">
          <Field label="Penanggung jawab">
            {(id) => (
              <Select
                id={id}
                value={profileId}
                onChange={(e) => setProfileId(e.target.value)}
                disabled={!!lead && !superadmin}
                required
              >
                {profiles
                  .filter((p) => p.canControl || p.id === lead?.profileId)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.displayName}
                    </option>
                  ))}
              </Select>
            )}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nama toko / prospek">
              {(id) => (
                <Input
                  id={id}
                  name="name"
                  defaultValue={lead?.name}
                  required
                  maxLength={150}
                />
              )}
            </Field>
            <Field label="Nomor WhatsApp">
              {(id) => (
                <Input
                  id={id}
                  name="phone"
                  type="tel"
                  placeholder="62812…"
                  defaultValue={lead?.phone}
                  required
                  maxLength={30}
                />
              )}
            </Field>
            <Field label="Kota">
              {(id) => (
                <Input
                  id={id}
                  name="city"
                  defaultValue={lead?.city}
                  required
                  maxLength={100}
                />
              )}
            </Field>
            <Field label="Sumber prospek">
              {(id) => (
                <Input
                  id={id}
                  name="source"
                  placeholder="Mis. penguji internal / rekomendasi"
                  defaultValue={lead?.source}
                  required
                  maxLength={300}
                />
              )}
            </Field>
          </div>
          <Field
            label="Tahap sales"
            hint="Closing di sini adalah catatan manual; bukan konfirmasi pembayaran."
          >
            {(id) => (
              <Select
                id={id}
                name="stage"
                defaultValue={lead?.stage ?? "PROSPECT"}
              >
                {Object.entries(STAGES).map(([key, label]) => (
                  <option value={key} key={key}>
                    {label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Kebutuhan / kondisi saat ini">
            {(id) => (
              <TextArea
                id={id}
                name="needs"
                defaultValue={lead?.needs ?? ""}
                maxLength={5000}
              />
            )}
          </Field>
          <Field label="Keberatan / kendala">
            {(id) => (
              <TextArea
                id={id}
                name="objection"
                defaultValue={lead?.objection ?? ""}
                maxLength={5000}
              />
            )}
          </Field>
          <Field label="Tindakan berikutnya">
            {(id) => (
              <Input
                id={id}
                name="nextAction"
                defaultValue={lead?.nextAction ?? ""}
                maxLength={500}
              />
            )}
          </Field>
          <Field
            label="Jadwal follow-up"
            hint="Pengingat berupa catatan; belum mengirim follow-up otomatis."
          >
            {(id) => (
              <Input
                id={id}
                name="followUpAt"
                type="datetime-local"
                defaultValue={localDate(lead?.followUpAt ?? null)}
              />
            )}
          </Field>
          <div className="flex items-center justify-between gap-4 text-xs">
            <span>Prospek pengujian</span>
            <Switch
              aria-label="Prospek pengujian"
              checked={isTest}
              onCheckedChange={setIsTest}
            />
          </div>
          <div className="flex items-center justify-between gap-4 text-xs">
            <span>Penerima meminta berhenti</span>
            <Switch
              aria-label="Penerima meminta berhenti"
              checked={optedOut}
              onCheckedChange={setOptedOut}
            />
          </div>
          {lead?.optedOut && !optedOut && (
            <Field label="Dasar izin komunikasi baru">
              {(id) => <Input id={id} name="reason" required maxLength={500} />}
            </Field>
          )}
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={saving}
          >
            Batal
          </Button>
          <Button disabled={saving || !profileId}>
            {saving ? "Menyimpan..." : "Simpan Prospek"}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
