"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  Clock,
  Cpu,
  HardDrive,
  MemoryStick,
  RefreshCw,
  Server,
} from "lucide-react";
import { GodPageFrame } from "@/components/god-mode/god-shell";
import { Button } from "@/components/admin/ui/button";
import { Card, CardContent } from "@/components/admin/ui/card";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/admin/ui/tabs";
import { ToastProvider, useToast } from "@/components/admin/ui/toast";
import {
  formatBytes,
  formatDuration,
  type ServerReport,
  type StorageAudit,
} from "@/lib/server-monitor/model";
import { Kpi, timestamp } from "./ui";
import { ServerPanel } from "./server-panel";
import { ApplicationPanel } from "./application-panel";
import { StoragePanel } from "./storage-panel";
import "@/app/admin.css";

function DashboardContent() {
  const toast = useToast();
  const [report, setReport] = useState<ServerReport | null>(null);
  const [audit, setAudit] = useState<StorageAudit | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [auditing, setAuditing] = useState(false);
  const [error, setError] = useState("");
  const [auditError, setAuditError] = useState("");
  const busy = useRef(false);
  const alive = useRef(true);
  const refresh = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setRefreshing(true);
    try {
      const response = await fetch("/api/god-mode/server", {
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Gagal memuat kondisi server.");
      if (alive.current) {
        setReport(data.report);
        setError("");
      }
    } catch (error) {
      if (alive.current)
        setError(
          error instanceof Error
            ? error.message
            : "Kondisi server belum dapat dimuat.",
        );
    } finally {
      busy.current = false;
      if (alive.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);
  useEffect(() => {
    alive.current = true;
    void refresh();
    void fetch("/api/god-mode/server/audit", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (alive.current && data?.audit) setAudit(data.audit);
      })
      .catch(() => {});
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 30_000);
    return () => {
      alive.current = false;
      window.clearInterval(timer);
    };
  }, [refresh]);
  async function runAudit() {
    if (auditing) return;
    setAuditing(true);
    setAuditError("");
    try {
      const response = await fetch("/api/god-mode/server/audit", {
        method: "POST",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Audit gagal.");
      if (alive.current) {
        setAudit(data.audit);
        toast.success("Audit storage selesai.");
      }
    } catch (error) {
      if (alive.current)
        setAuditError(
          error instanceof Error
            ? error.message
            : "Audit belum dapat dijalankan.",
        );
    } finally {
      if (alive.current) setAuditing(false);
    }
  }
  return (
    <GodPageFrame active="/god-mode/server" title="Server & Storage">
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black tracking-tight">
              Kondisi Server & Rigspace
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#525854]">
              Sumber daya mesin, proses aplikasi, penggunaan merchant, dan audit
              media.
            </p>
            {report && (
              <p className="mt-2 text-xs text-[#525854]">
                {report.hostname} ·{" "}
                {report.environment === "production"
                  ? "Mode production"
                  : "Mode development"}{" "}
                · pembaruan {timestamp(report.at)} · refresh otomatis 30 detik
              </p>
            )}
          </div>
          <Button
            variant="outline"
            onClick={() => void refresh()}
            disabled={refreshing}
          >
            <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
            {refreshing ? "Memuat..." : "Refresh"}
          </Button>
        </div>
        {error && (
          <Card>
            <CardContent>
              <p role="alert" className="text-sm text-red-600">
                {error}
                {report &&
                  " Data sebelumnya tetap ditampilkan sesuai waktu pembaruannya."}
              </p>
            </CardContent>
          </Card>
        )}
        {loading && (
          <p role="status" className="text-sm text-[#525854]">
            Memuat data...
          </p>
        )}
        {report && (
          <>
            {report.warnings.length > 0 && (
              <div
                role="status"
                className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900"
              >
                {report.warnings.join(" ")}
              </div>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4!">
              <Kpi
                label="Memory (RAM)"
                value={`${report.memory.percent.toFixed(1)}%`}
                icon={<MemoryStick size={18} />}
                percent={report.memory.percent}
                detail={
                  <>
                    {formatBytes(report.memory.used)} dari{" "}
                    {formatBytes(report.memory.total)} · tersedia{" "}
                    {formatBytes(report.memory.free)}
                    <br />
                    {report.memory.basis}
                  </>
                }
              />
              <Kpi
                label="Harddisk aplikasi"
                value={`${report.disk.percent.toFixed(1)}%`}
                icon={<HardDrive size={18} />}
                percent={report.disk.percent}
                detail={
                  <>
                    {formatBytes(report.disk.used)} dari{" "}
                    {formatBytes(report.disk.total)} · tersedia{" "}
                    {formatBytes(report.disk.available)}
                    <br />
                    Filesystem tempat Rigspace berjalan
                  </>
                }
              />
              <Kpi
                label="CPU mesin"
                value={`${report.cpu.percent.toFixed(1)}%`}
                icon={<Cpu size={18} />}
                percent={report.cpu.percent}
                detail={
                  <>
                    {report.cpu.cores} core · load{" "}
                    {report.cpu.load
                      .map((value) => value.toFixed(2))
                      .join(" / ")}
                    <br />
                    Load rata-rata 1 / 5 / 15 menit
                  </>
                }
              />
              <Kpi
                label="Uptime mesin"
                value={formatDuration(report.uptime)}
                icon={<Clock size={18} />}
                detail={
                  <>
                    {report.platform}
                    <br />
                    Instance {report.hostname} · PID {report.process.pid}
                  </>
                }
              />
            </div>
            <Tabs defaultValue="server">
              <TabsList>
                <TabsTrigger value="server">
                  <Server size={15} />
                  Server
                </TabsTrigger>
                <TabsTrigger value="application">
                  <Activity size={15} />
                  Aplikasi
                </TabsTrigger>
                <TabsTrigger value="storage">
                  <HardDrive size={15} />
                  Audit Storage
                </TabsTrigger>
              </TabsList>
              <TabsContent value="server">
                <ServerPanel report={report} />
              </TabsContent>
              <TabsContent value="application">
                <ApplicationPanel report={report} />
              </TabsContent>
              <TabsContent value="storage">
                <StoragePanel
                  audit={audit}
                  auditing={auditing}
                  error={auditError}
                  onAudit={() => void runAudit()}
                />
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>
    </GodPageFrame>
  );
}
export function ServerDashboard() {
  return (
    <ToastProvider>
      <DashboardContent />
    </ToastProvider>
  );
}
