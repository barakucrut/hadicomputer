import { useId } from "react";
import type { MetricPoint } from "@/lib/server-monitor/model";

export function HistoryChart({
  title,
  points,
  metric,
  color = "#dd2028",
}: {
  title: string;
  points: MetricPoint[];
  metric: "cpu" | "ram" | "disk";
  color?: string;
}) {
  const id = useId();
  const first = points[0];
  const last = points[points.length - 1];
  const start = first ? Date.parse(first.at) : 0;
  const span = last ? Math.max(60_000, Date.parse(last.at) - start) : 60_000;
  const positions = points.map((point) => ({
    x: 34 + ((Date.parse(point.at) - start) / span) * 356,
    y: 18 + (100 - Math.min(100, Math.max(0, point[metric]))) * 1.25,
  }));
  const line = positions
    .map(
      (point, index) =>
        `${index ? "L" : "M"}${point.x.toFixed(1)},${point.y.toFixed(1)}`,
    )
    .join(" ");
  const area =
    positions.length > 1
      ? `${line} L${positions[positions.length - 1].x},143 L34,143 Z`
      : "";
  const time = (value: string) =>
    new Date(value).toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });
  return (
    <div className="min-w-0">
      <h3 className="mb-3 text-sm font-bold">{title}</h3>
      {!points.length ? (
        <p className="py-10 text-sm text-[#525854]">
          Menunggu sampel pertama...
        </p>
      ) : (
        <>
          <svg
            viewBox="0 0 410 175"
            className="block w-full"
            role="img"
            aria-labelledby={id}
          >
            <title id={id}>
              {title}, {points.length} sampel. Terakhir{" "}
              {last[metric].toFixed(1)} persen.
            </title>
            {[0, 50, 100].map((value) => (
              <g key={value}>
                <line
                  x1="34"
                  x2="390"
                  y1={18 + (100 - value) * 1.25}
                  y2={18 + (100 - value) * 1.25}
                  stroke="#eceee9"
                />
                <text
                  x="0"
                  y={22 + (100 - value) * 1.25}
                  fontSize="10"
                  fill="#657065"
                >
                  {value}%
                </text>
              </g>
            ))}
            {area && <path d={area} fill={color} opacity="0.08" />}
            {positions.length > 1 && (
              <path d={line} stroke={color} strokeWidth="2" fill="none" />
            )}
            {positions.length === 1 && (
              <circle
                cx={positions[0].x}
                cy={positions[0].y}
                r="3"
                fill={color}
              />
            )}
            <text x="34" y="166" fontSize="10" fill="#657065">
              {time(first.at)}
            </text>
            <text x="390" y="166" textAnchor="end" fontSize="10" fill="#657065">
              {time(last.at)}
            </text>
          </svg>
          {points.length < 2 && (
            <p className="text-xs text-[#525854]">
              Grafik terbentuk setelah sampel berikutnya tersedia.
            </p>
          )}
        </>
      )}
    </div>
  );
}
