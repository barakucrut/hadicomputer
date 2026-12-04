"use client";
import { useEffect, useState } from "react";
import { MessageSquare, RefreshCw } from "lucide-react";
import { GodPageFrame } from "../god-shell";
import { ToastProvider } from "@/components/admin/ui/toast";
import "@/app/admin.css";
import { Button } from "@/components/admin/ui/button";
import { Badge } from "@/components/admin/ui/badge";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
} from "@/components/admin/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/admin/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/admin/ui/table";
import { AdminPagination } from "@/components/admin/ui/pagination";
import { STAGES, connectionFresh } from "@/lib/sales/model";
import { AiPanel } from "./ai-panel";
import { ConnectionPanel } from "./connection-panel";
import { LeadForm } from "./lead-form";
import { SalesInbox } from "./inbox";
import {
  salesApi,
  timeLabel,
  type LeadView,
  type SalesProfileView,
} from "./types";

type ProfilesData = {
  profiles: SalesProfileView[];
  owners: { id: string; name: string }[];
  role: string;
  self: string;
  workerHeartbeat: string | null;
};
function SalesWorkspaceContent() {
  const [data, setData] = useState<ProfilesData | null>(null),
    [error, setError] = useState("");
  const [profileId, setProfileId] = useState(""),
    [refresh, setRefresh] = useState(0),
    [tab, setTab] = useState("prospects");
  const [leadId, setLeadId] = useState<string | null>(null),
    [form, setForm] = useState<LeadView | "new" | null>(null);
  const [query, setQuery] = useState(""),
    [stage, setStage] = useState(""),
    [page, setPage] = useState(1);
  const [leads, setLeads] = useState<LeadView[]>([]),
    [total, setTotal] = useState(0),
    [listLoading, setListLoading] = useState(true),
    [listError, setListError] = useState("");
  useEffect(() => {
    let alive = true;
    void salesApi<ProfilesData>("profiles")
      .then((result) => {
        if (!alive) return;
        setData(result);
        setError("");
        setProfileId(
          (old) =>
            old ||
            result.profiles.find((p) => p.ownerKey === result.self)?.id ||
            result.profiles[0]?.id ||
            "",
        );
      })
      .catch((e) => {
        if (alive) setError(e.message);
      });
    return () => {
      alive = false;
    };
  }, [refresh]);
  useEffect(() => {
    let alive = true;
    setListLoading(true);
    const timer = setTimeout(() => {
      void salesApi<{ leads: LeadView[]; total: number }>(
        `leads?q=${encodeURIComponent(query)}&stage=${stage}&page=${page}`,
      )
        .then((result) => {
          if (alive) {
            setLeads(result.leads);
            setTotal(result.total);
            setListError("");
          }
        })
        .catch((e) => {
          if (alive) setListError(e.message);
        })
        .finally(() => {
          if (alive) setListLoading(false);
        });
    }, 200);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query, stage, page, refresh]);
  const profile = data?.profiles.find((p) => p.id === profileId),
    superadmin = data?.role === "SUPERADMIN";
  return (
    <GodPageFrame active="/god-mode/sales" title="Sales Workspace">
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black tracking-tight">
              Sales Workspace
            </h1>
            <p className="mt-2 text-sm text-[#525854]">
              Kelola prospek, percakapan manual, dan pengujian WhatsApp tim.
            </p>
          </div>
          <Button variant="outline" onClick={() => setRefresh((v) => v + 1)}>
            <RefreshCw size={15} />
            Refresh
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="info">Fase 1–2 · Testing saja</Badge>
          <Badge
            variant={
              connectionFresh(data?.workerHeartbeat ?? null)
                ? "success"
                : "warning"
            }
          >
            {connectionFresh(data?.workerHeartbeat ?? null)
              ? "Worker aktif"
              : "Worker belum aktif"}
          </Badge>
          <Badge variant="secondary">AI pendamping · kirim manual</Badge>
        </div>
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        {!data ? (
          <p role="status" className="text-sm">
            {error ? "Klik Refresh untuk mencoba lagi." : "Memuat data..."}
          </p>
        ) : (
          <>
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList>
                <TabsTrigger value="prospects">Prospek & Inbox</TabsTrigger>
                <TabsTrigger value="ai">Lab AI</TabsTrigger>
                <TabsTrigger value="settings">
                  WhatsApp & Pengaturan
                </TabsTrigger>
              </TabsList>
              <TabsContent value="prospects">
                {leadId ? (
                  <SalesInbox
                    key={leadId}
                    leadId={leadId}
                    profiles={data.profiles}
                    onBack={() => {
                      setLeadId(null);
                      setRefresh((v) => v + 1);
                    }}
                    onEdit={setForm}
                  />
                ) : (
                  <Card>
                    <CardHeader>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <CardTitle>Daftar Prospek</CardTitle>
                          <CardDescription>
                            Penanggung jawab tunggal per nomor; belum membuat
                            tenant otomatis.
                          </CardDescription>
                        </div>
                        <Button
                          onClick={() => setForm("new")}
                          disabled={!data.profiles.some((p) => p.canControl)}
                        >
                          Tambah Prospek
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Input
                          aria-label="Cari prospek"
                          placeholder="Cari nama, nomor, atau kota…"
                          value={query}
                          onChange={(e) => {
                            setQuery(e.target.value);
                            setPage(1);
                          }}
                        />
                        <Select
                          aria-label="Filter tahap sales"
                          value={stage}
                          onChange={(e) => {
                            setStage(e.target.value);
                            setPage(1);
                          }}
                        >
                          <option value="">Semua tahap</option>
                          {Object.entries(STAGES).map(([key, label]) => (
                            <option key={key} value={key}>
                              {label}
                            </option>
                          ))}
                        </Select>
                      </div>
                      {listError && (
                        <p role="alert" className="text-xs text-red-600">
                          {listError}
                        </p>
                      )}
                      <Table>
                        <TableHeader>
                          <TableRow>
                            {[
                              "Prospek",
                              "Marketing",
                              "Tahap",
                              "Follow-up",
                              "Aksi",
                            ].map((label) => (
                              <TableHead key={label}>{label}</TableHead>
                            ))}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {listLoading ? (
                            <TableRow>
                              <TableCell colSpan={5}>Memuat data...</TableCell>
                            </TableRow>
                          ) : leads.length ? (
                            leads.map((lead) => (
                              <TableRow key={lead.id}>
                                <TableCell>
                                  <strong className="block">{lead.name}</strong>
                                  <span className="block text-xs text-[#525854]">
                                    {lead.city} · {lead.phone}
                                  </span>
                                  {lead.isTest && (
                                    <Badge variant="info">Uji</Badge>
                                  )}
                                </TableCell>
                                <TableCell>
                                  {lead.profile?.displayName}
                                </TableCell>
                                <TableCell>
                                  <Badge
                                    variant={
                                      lead.stage === "WON"
                                        ? "success"
                                        : lead.stage === "REJECTED"
                                          ? "destructive"
                                          : "secondary"
                                    }
                                  >
                                    {STAGES[
                                      lead.stage as keyof typeof STAGES
                                    ] ?? lead.stage}
                                  </Badge>
                                  {lead.optedOut && (
                                    <Badge variant="destructive">
                                      Berhenti
                                    </Badge>
                                  )}
                                </TableCell>
                                <TableCell>
                                  {timeLabel(lead.followUpAt)}
                                </TableCell>
                                <TableCell>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setLeadId(lead.id)}
                                  >
                                    <MessageSquare size={14} />
                                    Inbox
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))
                          ) : (
                            <TableRow>
                              <TableCell colSpan={5} className="text-center">
                                {query || stage
                                  ? "Tidak ada prospek sesuai pencarian."
                                  : "Belum ada prospek. Tambahkan prospek uji untuk memulai."}
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                      <AdminPagination
                        currentPage={page}
                        totalPages={Math.max(1, Math.ceil(total / 20))}
                        totalItems={total}
                        pageSize={20}
                        onPageChange={setPage}
                      />
                    </CardContent>
                  </Card>
                )}
              </TabsContent>
              <TabsContent value="ai">
                <div className="mb-4 max-w-md">
                  <label htmlFor="ai-profile" className="mb-2 block text-xs">
                    Profil marketing
                  </label>
                  <Select
                    id="ai-profile"
                    value={profileId}
                    onChange={(e) => setProfileId(e.target.value)}
                  >
                    {data.profiles.map((p) => (
                      <option value={p.id} key={p.id}>
                        {p.displayName}
                      </option>
                    ))}
                  </Select>
                </div>
                {profile && <AiPanel key={profile.id} profile={profile} />}
              </TabsContent>
              <TabsContent value="settings">
                <div className="mb-4 max-w-md">
                  <label htmlFor="sales-profile" className="mb-2 block text-xs">
                    Profil marketing
                  </label>
                  <Select
                    id="sales-profile"
                    value={profileId}
                    onChange={(e) => setProfileId(e.target.value)}
                  >
                    {data.profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.displayName}
                        {p.canControl ? "" : " (pantau tim)"}
                      </option>
                    ))}
                  </Select>
                </div>
                {profile && (
                  <ConnectionPanel
                    key={profile.id}
                    profile={profile}
                    superadmin={superadmin}
                    owners={data.owners}
                    onRefresh={() => setRefresh((v) => v + 1)}
                  />
                )}
              </TabsContent>
            </Tabs>
            {form && (
              <LeadForm
                key={form === "new" ? "new" : form.id}
                lead={form === "new" ? undefined : form}
                profiles={data.profiles}
                superadmin={superadmin}
                onClose={() => setForm(null)}
                onSaved={() => {
                  setRefresh((v) => v + 1);
                  if (leadId) {
                    setLeadId(null);
                  }
                }}
              />
            )}
          </>
        )}
      </div>
    </GodPageFrame>
  );
}

export function SalesWorkspace() {
  return (
    <ToastProvider>
      <SalesWorkspaceContent />
    </ToastProvider>
  );
}
