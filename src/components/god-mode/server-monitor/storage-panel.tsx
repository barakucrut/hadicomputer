"use client";
import { useState } from "react";
import {
  Database,
  Download,
  FolderSearch,
  HardDrive,
  Layers,
} from "lucide-react";
import type { StorageAudit } from "@/lib/server-monitor/model";
import { formatBytes } from "@/lib/server-monitor/model";
import { Button } from "@/components/admin/ui/button";
import { Badge } from "@/components/admin/ui/badge";
import { Card, CardContent } from "@/components/admin/ui/card";
import { useToast } from "@/components/admin/ui/toast";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Panel, Kpi, timestamp } from "./ui";
import { ReportTable } from "./report-table";

function assetPath(value: string) {
  return (
    <span className="block max-w-[380px] break-all font-mono text-xs">
      {value}
    </span>
  );
}

const ASSET_LABEL = {
  referenced: "Dirujuk",
  protected: "Dilindungi",
  recent: "Baru < 7 hari",
  candidate: "Kandidat tinjau",
} as const;
export function StoragePanel({
  audit,
  auditing,
  error,
  onAudit,
}: {
  audit: StorageAudit | null;
  auditing: boolean;
  error: string;
  onAudit: () => void;
}) {
  const [filter, setFilter] = useState("candidate");
  const [search, setSearch] = useState("");
  const toast = useToast();
  function download() {
    if (!audit) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(audit, null, 2)], { type: "application/json" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `rigspace-storage-audit-${audit.at.slice(0, 10)}.json`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    toast.success("Laporan audit diunduh.");
  }
  const assets =
    audit?.assets.filter(
      (asset) =>
        (!filter || asset.status === filter) &&
        asset.path.toLowerCase().includes(search.toLowerCase()),
    ) ?? [];
  return (
    <div className="space-y-6">
      <Card>
        <CardContent>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold">Audit storage baca-saja</h2>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#525854]">
                Memeriksa upload seluruh merchant, termasuk draft dan soft
                delete, referensi kode, aset bersama, serta manifest rollback.
                Kandidat berumur minimal 7 hari ditandai untuk ditinjau.
              </p>
              {audit && (
                <p className="mt-2 text-xs text-[#525854]">
                  Audit {timestamp(audit.at)} ·{" "}
                  {(audit.durationMs / 1000).toFixed(1)} detik · ukuran logis
                  file
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={onAudit} disabled={auditing}>
                <FolderSearch size={16} />
                {auditing
                  ? "Audit berlangsung..."
                  : audit
                    ? "Audit Ulang Storage"
                    : "Jalankan Audit Storage"}
              </Button>
              {audit && (
                <Button variant="outline" onClick={download}>
                  <Download size={16} />
                  Unduh JSON
                </Button>
              )}
            </div>
          </div>
          {error && (
            <p role="alert" className="mt-4 text-sm text-red-600">
              {error}
            </p>
          )}
        </CardContent>
      </Card>
      {auditing && (
        <p role="status" className="text-sm text-[#525854]">
          Memeriksa referensi, ukuran folder, dan duplikat gambar. Audit dapat
          memerlukan waktu beberapa saat.
        </p>
      )}
      {!audit && !auditing && (
        <Panel
          title="Belum ada laporan audit"
          description="Jalankan audit untuk mengetahui penggunaan media dan kandidat yang dapat ditinjau."
        >
          <p className="text-sm text-[#525854]">
            Upload merchant dan file gambar akan tetap tersedia selama audit
            berjalan.
          </p>
        </Panel>
      )}
      {audit && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant={audit.complete ? "success" : "warning"}>
              {audit.complete ? "Pemeriksaan lengkap" : "Pemeriksaan parsial"}
            </Badge>
            <span className="text-xs text-[#525854]">
              Duplikat identik dapat tumpang tindih dengan kategori lain. Angka
              potensinya tidak dijumlahkan dengan kandidat tinjau.
            </span>
          </div>
          {audit.warnings.length > 0 && (
            <Panel title="Catatan audit">
              <ul className="space-y-2 text-xs text-amber-800">
                {audit.warnings.map((warning, index) => (
                  <li key={index}>{warning}</li>
                ))}
              </ul>
            </Panel>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4!">
            <Kpi
              label="Upload merchant"
              value={formatBytes(audit.totals.bytes)}
              detail={`${audit.totals.files} file · ${formatBytes(audit.totals.referencedBytes)} dirujuk database`}
              icon={<HardDrive size={18} />}
            />
            <Kpi
              label="Kandidat tinjau"
              value={formatBytes(audit.totals.candidateBytes)}
              detail={`${audit.assets.filter((asset) => asset.status === "candidate").length} file tanpa referensi yang ditemukan, usia ≥ 7 hari`}
              icon={<FolderSearch size={18} />}
            />
            <Kpi
              label="Dilindungi"
              value={formatBytes(audit.totals.protectedBytes)}
              detail="Referensi kode, aset bersama, atau manifest rollback"
              icon={<Layers size={18} />}
            />
            <Kpi
              label="Duplikat identik"
              value={formatBytes(audit.totals.duplicateBytes)}
              detail={`${audit.duplicates.length} kelompok dengan isi SHA-256 yang sama · perlu deduplikasi referensi`}
              icon={<Database size={18} />}
            />
          </div>
          <Panel
            title="Aset bersama & file hilang"
            description="Starter Pack dipakai bersama antarmerchant. Menghapus satu merchant tidak membebaskan seluruh aset bersama."
          >
            <div className="grid gap-5 sm:grid-cols-3">
              <div>
                <p className="text-xs text-[#525854]">STARTER PACK</p>
                <strong className="mt-2 block text-xl font-bold">
                  {formatBytes(audit.starterPack.bytes)}
                </strong>
                <p className="mt-1 text-xs">
                  {audit.starterPack.files} file bersama
                </p>
              </div>
              <div>
                <p className="text-xs text-[#525854]">
                  UPLOAD DIPAKAI BEBERAPA MERCHANT
                </p>
                <strong className="mt-2 block text-xl font-bold">
                  {formatBytes(audit.totals.sharedUploadBytes)}
                </strong>
              </div>
              <div>
                <p className="text-xs text-[#525854]">REFERENSI FILE HILANG</p>
                <strong className="mt-2 block text-xl font-bold">
                  {audit.totals.missingFiles}
                </strong>
                <p className="mt-1 text-xs text-[#525854]">
                  Unggahan baru terlindungi{" "}
                  {formatBytes(audit.totals.recentBytes)}
                </p>
              </div>
            </div>
          </Panel>
          <Panel
            title="Pemakai ruang aplikasi"
            description="Ukuran file reguler dalam folder aplikasi dan log PM2 jika tersedia. Symlink di dalam folder dilewati. Database fisik dan folder sistem lain tercakup pada disk OS."
          >
            <ReportTable
              headings={["Folder", "Ukuran", "File"]}
              rows={audit.folders.map((folder) => ({
                key: folder.name,
                cells: [
                  folder.name,
                  formatBytes(folder.bytes),
                  folder.files.toLocaleString("id-ID"),
                ],
              }))}
            />
          </Panel>
          <Panel
            title="Penggunaan upload per merchant"
            description="Total mencakup file bersama yang dirujuk merchant. Kolom eksklusif hanya file yang dirujuk satu merchant; total antarmerchant dapat tumpang tindih."
          >
            <ReportTable
              headings={[
                "Merchant",
                "Status",
                "File",
                "Total referensi",
                "Eksklusif",
                "Bersama",
                "Hilang",
              ]}
              rows={audit.tenants.map((tenant) => ({
                key: tenant.id,
                cells: [
                  <div key="name">
                    <strong>{tenant.name}</strong>
                    <span className="mt-1 block text-xs text-[#525854]">
                      {tenant.slug}
                    </span>
                  </div>,
                  <div key="status" className="flex flex-wrap gap-1">
                    <Badge
                      variant={
                        tenant.siteStatus === "DEMO" ? "warning" : "success"
                      }
                    >
                      {tenant.siteStatus}
                    </Badge>
                    <Badge variant="secondary">{tenant.status}</Badge>
                  </div>,
                  tenant.files,
                  formatBytes(tenant.bytes),
                  formatBytes(tenant.exclusiveBytes),
                  formatBytes(tenant.sharedBytes),
                  tenant.missingFiles,
                ],
              }))}
            />
          </Panel>
          <Panel
            title="Rincian file upload"
            description="File tanpa referensi belum tentu boleh dibuang. Tinjau laporan dan kebutuhan backup sebelum menetapkan kebijakan penghapusan."
          >
            <div className="mb-5 grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="audit-filter"
                  className="mb-2 block text-xs font-semibold"
                >
                  Status file
                </label>
                <Select
                  id="audit-filter"
                  value={filter}
                  onChange={(event) => setFilter(event.target.value)}
                >
                  <option value="">Semua status</option>
                  {Object.entries(ASSET_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label
                  htmlFor="audit-search"
                  className="mb-2 block text-xs font-semibold"
                >
                  Cari nama file
                </label>
                <Input
                  id="audit-search"
                  placeholder="Cari path atau nama file..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
            </div>
            <ReportTable
              key={`${filter}:${search}`}
              headings={[
                "File",
                "Ukuran",
                "Status",
                "Terakhir berubah",
                "Referensi",
              ]}
              rows={assets.map((asset) => ({
                key: asset.path,
                cells: [
                  assetPath(asset.path),
                  formatBytes(asset.bytes),
                  <Badge
                    key="status"
                    variant={
                      asset.status === "candidate"
                        ? "warning"
                        : asset.status === "referenced"
                          ? "success"
                          : "secondary"
                    }
                  >
                    {ASSET_LABEL[asset.status]}
                  </Badge>,
                  new Date(asset.modifiedAt).toLocaleDateString("id-ID"),
                  <span key="sources" className="text-xs">
                    {asset.sources.join(", ") || "Belum ditemukan"}
                  </span>,
                ],
              }))}
              empty="Tidak ada file sesuai filter."
            />
          </Panel>
          <Panel
            title="Duplikat isi file"
            description="Nama file berbeda dengan isi identik. Penghematan memerlukan pengalihan referensi ke satu file bersama terlebih dahulu."
          >
            <ReportTable
              headings={["File identik", "Potensi deduplikasi"]}
              rows={audit.duplicates.map((group, index) => ({
                key: String(index),
                cells: [
                  <div key="paths" className="space-y-2">
                    {group.paths.map((asset) => (
                      <div key={asset}>{assetPath(asset)}</div>
                    ))}
                  </div>,
                  formatBytes(group.bytes),
                ],
              }))}
              empty="Tidak ditemukan file upload identik."
            />
          </Panel>
          <Panel
            title="Referensi gambar yang hilang"
            description="Mencakup referensi database ke upload dan gambar bawaan."
          >
            <ReportTable
              headings={["Path", "Sumber", "Merchant"]}
              rows={audit.missing.map((asset) => ({
                key: asset.path,
                cells: [
                  assetPath(asset.path),
                  asset.sources.join(", "),
                  asset.tenants
                    .map(
                      (id) =>
                        audit.tenants.find((tenant) => tenant.id === id)
                          ?.name || id,
                    )
                    .join(", ") || "Legacy",
                ],
              }))}
              empty="Semua file gambar yang dirujuk database tersedia."
            />
          </Panel>
        </>
      )}
    </div>
  );
}
