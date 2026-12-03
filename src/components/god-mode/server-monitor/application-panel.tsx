import { Activity, Database, FolderSearch, Layers, Store } from "lucide-react";
import type { ServerReport } from "@/lib/server-monitor/model";
import { formatBytes } from "@/lib/server-monitor/model";
import { Badge } from "@/components/admin/ui/badge";
import { Panel, Kpi } from "./ui";
import { ReportTable } from "./report-table";

export function ApplicationPanel({ report }: { report: ServerReport }) {
  const app = report.application;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3!">
        <Kpi
          label="Merchant"
          value={app ? String(app.tenants) : "—"}
          icon={<Store size={18} />}
          detail={
            app &&
            `${app.active} aktif · ${app.trial} trial · ${app.suspended} ditangguhkan`
          }
        />
        <Kpi
          label="Etalase"
          value={app ? String(app.live) : "—"}
          icon={<Layers size={18} />}
          detail={
            app &&
            `${app.live} LIVE · ${app.demo} DEMO. Status etalase terpisah dari status langganan.`
          }
        />
        <Kpi
          label="Produk tersimpan"
          value={app ? String(app.products) : "—"}
          icon={<Database size={18} />}
          detail={
            app &&
            `${app.samples} contoh · ${app.archivedProducts} soft-deleted di luar total`
          }
        />
        <Kpi
          label="Klik WhatsApp · 30 hari"
          value={app ? String(app.inquiries30d) : "—"}
          icon={<Activity size={18} />}
          detail="Aktivitas klik yang tercatat, bukan pesan terkirim atau penjualan."
        />
        <Kpi
          label="Pembukaan demo · 30 hari"
          value={app ? String(app.demoViews30d) : "—"}
          icon={<FolderSearch size={18} />}
          detail="Pembukaan link demo yang dicatat aplikasi."
        />
        <Kpi
          label="Permintaan demo · 30 hari"
          value={app ? String(app.demoRequests30d) : "—"}
          icon={<Store size={18} />}
          detail="Permintaan melalui formulir landing page Rigspace."
        />
      </div>
      <Panel
        title="Database Rigspace"
        description="Ukuran data + indeks yang dilaporkan MySQL/MariaDB untuk database aplikasi. Jumlah baris merupakan estimasi engine; ukuran file fisik, binlog, dan backup dapat berbeda."
      >
        <div className="mb-5 flex flex-wrap items-center gap-4">
          <Badge
            variant={report.database.connected ? "success" : "destructive"}
          >
            {report.database.connected ? "Terhubung" : "Tidak tersedia"}
          </Badge>
          <strong className="text-2xl font-bold">
            {report.database.connected
              ? formatBytes(report.database.bytes)
              : "—"}
          </strong>
          <span className="text-xs text-[#525854]">
            Ping SELECT 1 · {report.database.latency.toFixed(1)} ms
          </span>
        </div>
        <ReportTable
          headings={["Tabel", "Data + indeks", "Estimasi baris"]}
          rows={report.database.tables.map((table) => ({
            key: table.name,
            cells: [
              table.name,
              formatBytes(table.bytes),
              table.rows.toLocaleString("id-ID"),
            ],
          }))}
          empty={report.database.error || "Statistik tabel belum tersedia."}
        />
      </Panel>
      <p className="text-xs leading-relaxed text-[#525854]">
        Periode 30 hari dihitung mundur dari waktu pembaruan. Data kunjungan
        etalase dan pengunjung unik dapat ditinjau melalui GA4 yang
        dikonfigurasi di platform.
      </p>
    </div>
  );
}
