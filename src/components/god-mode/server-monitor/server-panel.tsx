import type { ServerReport } from "@/lib/server-monitor/model";
import { formatBytes, formatDuration } from "@/lib/server-monitor/model";
import { Badge } from "@/components/admin/ui/badge";
import { Panel, Meter, timestamp } from "./ui";
import { ReportTable } from "./report-table";
import { HistoryChart } from "./history-chart";

export function ServerPanel({ report }: { report: ServerReport }) {
  return (
    <div className="space-y-6">
      <Panel
        title="Riwayat sumber daya"
        description={`Maksimal 24 jam, satu sampel per menit. Pengumpulan dimulai ${timestamp(report.historySince)}. Riwayat direset saat proses restart dan terpisah per instance.`}
      >
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <HistoryChart
            title="Memory (RAM)"
            points={report.history}
            metric="ram"
          />
          <HistoryChart
            title="CPU mesin"
            points={report.history}
            metric="cpu"
          />
          <HistoryChart
            title="Filesystem aplikasi"
            points={report.history}
            metric="disk"
          />
        </div>
      </Panel>
      <Panel
        title="Proses Rigspace saat ini"
        description={`Node.js ${report.process.node} · PID ${report.process.pid}. CPU proses 100% setara satu core. RAM RSS mencakup heap dan memori native.`}
      >
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <div>
            <p className="text-xs font-semibold text-[#525854]">
              RAM PROSES (RSS)
            </p>
            <strong className="mt-2 block text-2xl font-bold">
              {formatBytes(report.process.ram)}
            </strong>
          </div>
          <div>
            <p className="text-xs font-semibold text-[#525854]">CPU PROSES</p>
            <strong className="mt-2 block text-2xl font-bold">
              {report.process.cpu.toFixed(1)}%
            </strong>
          </div>
          <div>
            <p className="text-xs font-semibold text-[#525854]">BERJALAN</p>
            <strong className="mt-2 block text-2xl font-bold">
              {formatDuration(report.process.uptime)}
            </strong>
          </div>
        </div>
        <p className="mt-5 text-xs text-[#525854]">
          Heap JavaScript {formatBytes(report.process.heapUsed)} dari{" "}
          {formatBytes(report.process.heapTotal)}. Dalam mode cluster, angka ini
          hanya proses yang melayani permintaan ini.
        </p>
      </Panel>
      <Panel
        title="Partisi harddisk"
        description="Kuning mulai 75%, merah mulai 90%. Filesystem dapat berbagi kapasitas; setiap baris dilaporkan oleh OS."
      >
        <ReportTable
          headings={[
            "Partisi",
            "Kapasitas",
            "Terpakai",
            "Tersedia",
            "Penggunaan",
          ]}
          rows={report.partitions.map((partition) => ({
            key: `${partition.filesystem}-${partition.mount}`,
            cells: [
              <div key="mount">
                <strong>{partition.mount}</strong>
                <span className="mt-1 block break-all text-xs text-[#525854]">
                  {partition.filesystem}
                </span>
              </div>,
              formatBytes(partition.total),
              formatBytes(partition.used),
              formatBytes(partition.available),
              <div
                key="usage"
                className="flex min-w-[160px] items-center gap-3"
              >
                <Meter value={partition.percent} label={partition.mount} />
                <span className="text-xs">{partition.percent.toFixed(1)}%</span>
              </div>,
            ],
          }))}
          empty="Daftar partisi tidak tersedia di lingkungan ini."
        />
      </Panel>
      <Panel title="Aplikasi PM2" description={report.pm2.message}>
        <ReportTable
          headings={["Aplikasi", "Status", "RAM", "CPU", "Restart", "Berjalan"]}
          rows={[...report.pm2.processes]
            .sort((a, b) => b.ram - a.ram)
            .map((process) => ({
              key: String(process.id),
              cells: [
                `${process.name} #${process.id}`,
                <Badge
                  key="status"
                  variant={
                    process.status === "online" ? "success" : "secondary"
                  }
                >
                  {process.status}
                </Badge>,
                formatBytes(process.ram),
                `${process.cpu.toFixed(1)}%`,
                String(process.restarts),
                process.uptime ? formatDuration(process.uptime) : "—",
              ],
            }))}
          empty={report.pm2.message}
        />
      </Panel>
    </div>
  );
}
