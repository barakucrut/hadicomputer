import type { ReactNode } from "react";
import { Badge } from "@/components/admin/ui/badge";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/admin/ui/card";
import { usageStatus } from "@/lib/server-monitor/model";

export function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
export function Meter({ value, label }: { value: number; label: string }) {
  const status = usageStatus(value);
  const color =
    status === "critical"
      ? "#dc2626"
      : status === "warning"
        ? "#d97706"
        : "#dd2028";
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-2 w-full overflow-hidden rounded-full bg-[#f0f1ed]"
    >
      <div
        className="h-full rounded-full"
        style={{
          width: `${Math.min(100, Math.max(0, value))}%`,
          backgroundColor: color,
        }}
      />
    </div>
  );
}
function HealthBadge({ percent }: { percent: number }) {
  const status = usageStatus(percent);
  return (
    <Badge
      variant={
        status === "critical"
          ? "destructive"
          : status === "warning"
            ? "warning"
            : "success"
      }
    >
      {status === "critical"
        ? "Tinggi"
        : status === "warning"
          ? "Waspada"
          : "Aman"}
    </Badge>
  );
}
export function Kpi({
  label,
  value,
  detail,
  icon,
  percent,
}: {
  label: string;
  value: string;
  detail?: ReactNode;
  icon: ReactNode;
  percent?: number;
}) {
  return (
    <Card className="min-w-0">
      <CardContent className="p-5">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-bold uppercase tracking-wider text-[#525854]">
            {label}
          </span>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600">
            {icon}
          </span>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <strong className="text-[28px] font-extrabold tracking-tight">
            {value}
          </strong>
          {percent !== undefined && <HealthBadge percent={percent} />}
        </div>
        {percent !== undefined && (
          <div className="mt-3">
            <Meter value={percent} label={label} />
          </div>
        )}
        {detail && (
          <div className="mt-3 break-words text-xs leading-relaxed text-[#525854]">
            {detail}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
export function timestamp(at: string) {
  return new Date(at).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "medium",
  });
}
