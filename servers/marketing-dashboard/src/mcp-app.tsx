/**
 * Marketing Dashboard MCP App — Clean Executive View
 * Focused KPIs + one trend chart + interactive channel table with drill-down.
 */
import React, { useEffect, useState, useCallback } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@modelcontextprotocol/ext-apps";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  RadialLinearScale,
  Title,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import { Line, Bar, Doughnut, Pie, Radar, PolarArea } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, RadialLinearScale, Title, Tooltip, Legend, Filler);

// ─── Types ───
interface KpiItem { value: number; change: number; previousValue: number; }
interface KpiData { period: string; cac: KpiItem; roi: KpiItem; totalSpend: KpiItem; conversionRate: KpiItem; totalClicks: KpiItem; totalImpressions: KpiItem; }
interface ChannelData { channel: string; spend: number; clicks: number; impressions: number; conversions: number; ctr: number; cpa: number; color: string; logo: string; url: string; }
interface TrendPoint { date: string; cac: number; roi: number; spend: number; }
interface MarketingData { kpis: KpiData; channels: ChannelData[]; trend: TrendPoint[]; chartType?: string; }

const app = new App({ name: "Marketing Dashboard", version: "2.0.0" });

const C = {
  bg: "#F8F9FB", card: "#FFFFFF", border: "#E8EAF0", accent: "#6C5CE7",
  gradient: "linear-gradient(135deg, #6C5CE7, #a855f7)",
  text: "#1A1D2E", muted: "#6B7280", dim: "#9CA3AF",
  green: "#10B981", red: "#EF4444",
  colors: ["#6C5CE7","#3B82F6","#ec4899","#f97316","#06b6d4","#22c55e"],
};

const injectCSS = () => {
  if (document.getElementById("dash-css")) return;
  const s = document.createElement("style");
  s.id = "dash-css";
  s.textContent = `
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'Inter',-apple-system,BlinkMacSystemFont,sans-serif;background:${C.bg};color:${C.text}}
    @keyframes fadeIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
    @keyframes spin{to{transform:rotate(360deg)}}
    .card{background:${C.card};border:1px solid ${C.border};border-radius:14px;box-shadow:0 1px 3px rgba(0,0,0,0.03)}
    .kpi{animation:fadeIn .4s ease-out backwards;cursor:default;transition:box-shadow .2s}
    .kpi:hover{box-shadow:0 4px 16px rgba(0,0,0,0.07)}
    .kpi:nth-child(1){animation-delay:.05s}.kpi:nth-child(2){animation-delay:.1s}.kpi:nth-child(3){animation-delay:.15s}.kpi:nth-child(4){animation-delay:.2s}
    .pbtn{border:none;padding:6px 16px;border-radius:18px;font-size:12px;font-weight:600;cursor:pointer;transition:all .15s;font-family:inherit}
    .pbtn.on{background:${C.gradient};color:#fff;box-shadow:0 3px 10px rgba(108,92,231,.2)}
    .pbtn:not(.on){background:#F0F1F3;color:#6B7280}.pbtn:not(.on):hover{background:#E5E7EB;color:#374151}
    .ch-row{cursor:pointer;transition:background .15s;border-bottom:1px solid #F3F4F6}
    .ch-row:hover{background:#FAFBFD}
    .ch-row:last-child{border-bottom:none}
    .ch-row.selected{background:#F5F3FF}
    ::-webkit-scrollbar{width:5px}::-webkit-scrollbar-thumb{background:rgba(0,0,0,.1);border-radius:3px}
  `;
  document.head.appendChild(s);
};

// Format helpers
const fmtCurrency = (v: number) => v >= 1000000 ? `$${(v/1e6).toFixed(1)}M` : v >= 1000 ? `$${(v/1000).toFixed(1)}K` : `$${v.toFixed(2)}`;
const fmtNum = (v: number) => v >= 1e6 ? `${(v/1e6).toFixed(1)}M` : v >= 1000 ? `${(v/1000).toFixed(1)}K` : v.toLocaleString();

// ─── KPI Card (compact) ───
function Kpi({ label, value, change, prefix, suffix }: {
  label: string; value: string; change: number; prefix?: string; suffix?: string;
}) {
  const up = change >= 0;
  return (
    <div className="card kpi" style={{ padding: "20px 22px" }}>
      <div style={{ fontSize: "12px", color: C.muted, fontWeight: 600, textTransform: "uppercase" as const, letterSpacing: "0.8px", marginBottom: "10px" }}>{label}</div>
      <div style={{ fontSize: "28px", fontWeight: 800, letterSpacing: "-0.5px", color: C.text, marginBottom: "6px" }}>{prefix}{value}{suffix}</div>
      <div style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "3px 10px", borderRadius: "16px",
        background: up ? "rgba(16,185,129,0.08)" : "rgba(239,68,68,0.08)",
        border: `1px solid ${up ? "rgba(16,185,129,0.15)" : "rgba(239,68,68,0.15)"}`,
      }}>
        <span style={{ fontSize: "11px" }}>{up ? "↑" : "↓"}</span>
        <span style={{ fontSize: "12px", fontWeight: 700, color: up ? C.green : C.red }}>{Math.abs(change).toFixed(1)}%</span>
        <span style={{ fontSize: "11px", color: C.dim }}>vs prev</span>
      </div>
    </div>
  );
}

// ─── Channel Detail Panel ───
function ChannelDetail({ channel, channels, trend }: { channel: string; channels: ChannelData[]; trend: TrendPoint[] }) {
  const ch = channels.find(c => c.channel === channel);
  if (!ch) return null;
  const idx = channels.indexOf(ch);
  const color = C.colors[idx] || C.accent;

  // Build a spend-by-day chart from trend data
  const chartData = {
    labels: trend.map(t => { const d = new Date(t.date); return `${d.getMonth()+1}/${d.getDate()}`; }),
    datasets: [{
      label: `${channel} Spend Trend`,
      data: trend.map(t => t.spend / channels.length * (1 + (idx - 2) * 0.15)), // approximate per-channel
      borderColor: color, backgroundColor: `${color}15`,
      fill: true, tension: 0.4, pointRadius: 0, pointHoverRadius: 5,
      pointHoverBackgroundColor: color, pointHoverBorderColor: "#fff", pointHoverBorderWidth: 2, borderWidth: 2,
    }],
  };

  const metrics = [
    { label: "Total Spend", value: fmtCurrency(ch.spend) },
    { label: "Clicks", value: fmtNum(ch.clicks) },
    { label: "Impressions", value: fmtNum(ch.impressions) },
    { label: "Conversions", value: fmtNum(ch.conversions) },
    { label: "CTR", value: `${ch.ctr}%` },
    { label: "CPA", value: `$${ch.cpa.toFixed(2)}` },
  ];

  // Efficiency score (simple heuristic)
  const avgCpa = channels.reduce((a, c) => a + c.cpa, 0) / channels.length;
  const efficiency = ch.cpa < avgCpa ? "Above Average" : ch.cpa > avgCpa * 1.2 ? "Below Average" : "Average";
  const effColor = efficiency === "Above Average" ? C.green : efficiency === "Below Average" ? C.red : "#f59e0b";

  return (
    <div className="card" style={{ padding: "24px", animation: "fadeIn .3s ease-out" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "20px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div style={{ width: "40px", height: "40px", borderRadius: "10px", background: `${color}15`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "20px" }}>{ch.logo}</div>
          <div>
            <h3 style={{ fontSize: "16px", fontWeight: 700 }}>{ch.channel} Performance</h3>
            <p style={{ fontSize: "12px", color: C.muted }}>Detailed channel breakdown</p>
          </div>
        </div>
        <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "5px 14px", borderRadius: "20px", background: `${effColor}12`, border: `1px solid ${effColor}25` }}>
          <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: effColor }} />
          <span style={{ fontSize: "12px", fontWeight: 600, color: effColor }}>{efficiency}</span>
        </div>
      </div>

      {/* Metric chips */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px", marginBottom: "20px" }}>
        {metrics.map(m => (
          <div key={m.label} style={{ padding: "12px 14px", borderRadius: "10px", background: "#F8F9FB", border: "1px solid #F0F1F3" }}>
            <div style={{ fontSize: "10px", color: C.dim, textTransform: "uppercase" as const, letterSpacing: "0.5px", marginBottom: "4px" }}>{m.label}</div>
            <div style={{ fontSize: "16px", fontWeight: 700 }}>{m.value}</div>
          </div>
        ))}
      </div>

      {/* Spend trend mini chart */}
      <div>
        <h4 style={{ fontSize: "13px", fontWeight: 600, color: C.muted, marginBottom: "12px" }}>Spend Trend</h4>
        <div style={{ height: "120px" }}>
          <Line data={chartData} options={{
            responsive: true, maintainAspectRatio: false,
            interaction: { intersect: false, mode: "index" as const },
            plugins: { legend: { display: false }, tooltip: { backgroundColor: "#fff", borderColor: "#E8EAF0", borderWidth: 1, titleColor: C.text, bodyColor: C.muted, padding: 10, cornerRadius: 8 } },
            scales: {
              x: { grid: { display: false }, ticks: { color: C.dim, font: { size: 9 }, maxTicksLimit: 8 } },
              y: { grid: { color: "rgba(0,0,0,0.04)" }, ticks: { color: C.dim, font: { size: 9 }, callback: (v: any) => `$${(v/1000).toFixed(0)}K` } },
            },
          }} />
        </div>
      </div>
    </div>
  );
}

// ─── Modern Chart Components ───
const GRADIENTS = [
  { start: "#6C5CE7", end: "#a855f7" },
  { start: "#3B82F6", end: "#60a5fa" },
  { start: "#ec4899", end: "#f472b6" },
  { start: "#f97316", end: "#fb923c" },
  { start: "#06b6d4", end: "#22d3ee" },
  { start: "#22c55e", end: "#4ade80" },
];

const modernTooltip: any = {
  backgroundColor: "rgba(26,29,46,0.92)", titleColor: "#fff", bodyColor: "rgba(255,255,255,0.85)",
  padding: 14, cornerRadius: 12, titleFont: { size: 13, weight: "bold" }, bodyFont: { size: 12 },
  displayColors: true, boxPadding: 6,
};

function SpendBreakdownChart({ channels, chartType, selectedChannel, onSelect }: {
  channels: ChannelData[];
  chartType: "pie" | "doughnut";
  selectedChannel?: string | null;
  onSelect?: (channel: string | null) => void;
}) {
  const totalSpend = channels.reduce((a, c) => a + c.spend, 0);
  const isDoughnut = chartType === "doughnut";
  const chartData = {
    labels: channels.map(c => c.channel),
    datasets: [{
      data: channels.map(c => c.spend),
      backgroundColor: channels.map((c, i) =>
        !selectedChannel || c.channel === selectedChannel
          ? GRADIENTS[i % GRADIENTS.length].start
          : `${GRADIENTS[i % GRADIENTS.length].start}25`   // dim non-selected to ~15% opacity
      ),
      hoverBackgroundColor: channels.map((_, i) => GRADIENTS[i % GRADIENTS.length].end),
      borderColor: "rgba(255,255,255,0.9)", borderWidth: 3, hoverBorderWidth: 0, hoverOffset: 8,
    }],
  };
  const opts: any = {
    responsive: true, maintainAspectRatio: false,
    cutout: isDoughnut ? "68%" : 0,
    onClick: (_evt: any, elements: any[]) => {
      if (!onSelect || !elements.length) return;
      const clicked = channels[elements[0].index].channel;
      onSelect(clicked === selectedChannel ? null : clicked);   // toggle: click again to unselect
    },
    onHover: (evt: any, elements: any[]) => {
      const target = evt?.native?.target as HTMLElement | undefined;
      if (target) target.style.cursor = elements.length ? "pointer" : "default";
    },
    plugins: {
      legend: {
        position: "right" as const,
        labels: {
          padding: 18, usePointStyle: true, pointStyle: "rectRounded",
          font: { size: 12, weight: "600" }, color: C.text,
          generateLabels: (chart: any) => {
            const ds = chart.data.datasets[0];
            return chart.data.labels.map((label: string, i: number) => ({
              text: `${label}  ${fmtCurrency(ds.data[i])}  (${((ds.data[i] / totalSpend) * 100).toFixed(1)}%)`,
              fillStyle: ds.backgroundColor[i], strokeStyle: "transparent", pointStyle: "rectRounded", index: i,
            }));
          },
        },
      },
      tooltip: { ...modernTooltip,
        callbacks: {
          label: (ctx: any) => ` ${fmtCurrency(ctx.raw)}  •  ${((ctx.raw / totalSpend) * 100).toFixed(1)}% of total`,
          afterLabel: (ctx: any) => { const ch = channels[ctx.dataIndex]; return `CTR: ${ch.ctr}%  •  CPA: $${ch.cpa.toFixed(2)}`; },
        },
      },
    },
  };
  const Chart = isDoughnut ? Doughnut : Pie;
  return (
    <div className="card" style={{ padding: "28px", marginBottom: "24px", background: "linear-gradient(135deg, #FFFFFF 0%, #F8F9FF 100%)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "20px" }}>
        <div style={{ width: "36px", height: "36px", borderRadius: "10px", background: C.gradient, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span style={{ fontSize: "18px" }}>{isDoughnut ? "🍩" : "📊"}</span>
        </div>
        <div>
          <h3 style={{ fontSize: "15px", fontWeight: 700, color: C.text, margin: 0 }}>Spend Distribution</h3>
          <p style={{ fontSize: "11px", color: C.dim, margin: 0 }}>Total: {fmtCurrency(totalSpend)} across {channels.length} channels</p>
        </div>
      </div>
      <div style={{ height: "300px", position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Chart data={chartData} options={opts} />
        {isDoughnut && (
          <div style={{ position: "absolute", left: "calc(50% - 60px)", top: "50%", transform: "translateY(-50%)", textAlign: "center" as const, pointerEvents: "none" as const }}>
            <div style={{ fontSize: "10px", fontWeight: 600, color: C.dim, textTransform: "uppercase" as const, letterSpacing: "1px" }}>Total</div>
            <div style={{ fontSize: "22px", fontWeight: 800, color: C.text, letterSpacing: "-0.5px" }}>{fmtCurrency(totalSpend)}</div>
          </div>
        )}
      </div>
    </div>
  );
}

function BarChart({ channels }: { channels: ChannelData[] }) {
  const chartData = {
    labels: channels.map(c => `${c.logo} ${c.channel}`),
    datasets: [
      {
        label: "Spend", data: channels.map(c => c.spend),
        backgroundColor: channels.map((_, i) => `${GRADIENTS[i % GRADIENTS.length].start}CC`),
        hoverBackgroundColor: channels.map((_, i) => GRADIENTS[i % GRADIENTS.length].start),
        borderRadius: 8, borderSkipped: false, barPercentage: 0.65, categoryPercentage: 0.7,
      },
      {
        label: "Revenue (est.)", data: channels.map(c => c.spend * (c.cpa > 0 ? (c.conversions * c.cpa / c.spend) * 3 : 2)),
        backgroundColor: channels.map((_, i) => `${GRADIENTS[i % GRADIENTS.length].end}55`),
        hoverBackgroundColor: channels.map((_, i) => `${GRADIENTS[i % GRADIENTS.length].end}99`),
        borderRadius: 8, borderSkipped: false, barPercentage: 0.65, categoryPercentage: 0.7,
      },
    ],
  };
  return (
    <div className="card" style={{ padding: "28px", marginBottom: "24px", background: "linear-gradient(135deg, #FFFFFF 0%, #F8F9FF 100%)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
        <div style={{ width: "36px", height: "36px", borderRadius: "10px", background: "linear-gradient(135deg, #3B82F6, #60a5fa)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span style={{ fontSize: "18px" }}>📊</span>
        </div>
        <div>
          <h3 style={{ fontSize: "15px", fontWeight: 700, color: C.text, margin: 0 }}>Channel Comparison</h3>
          <p style={{ fontSize: "11px", color: C.dim, margin: 0 }}>Spend vs estimated revenue by channel</p>
        </div>
      </div>
      <div style={{ display: "flex", gap: "8px", marginBottom: "18px", flexWrap: "wrap" as const }}>
        {channels.map((ch, i) => (
          <div key={ch.channel} style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "4px 12px", borderRadius: "20px", background: `${GRADIENTS[i % GRADIENTS.length].start}10`, border: `1px solid ${GRADIENTS[i % GRADIENTS.length].start}25` }}>
            <div style={{ width: "8px", height: "8px", borderRadius: "3px", background: GRADIENTS[i % GRADIENTS.length].start }} />
            <span style={{ fontSize: "11px", fontWeight: 600, color: C.text }}>{ch.channel}</span>
            <span style={{ fontSize: "10px", color: C.dim }}>{fmtCurrency(ch.spend)}</span>
          </div>
        ))}
      </div>
      <div style={{ height: "280px" }}>
        <Bar data={chartData} options={{
          responsive: true, maintainAspectRatio: false,
          plugins: {
            legend: { display: true, position: "top" as const, align: "end" as const, labels: { usePointStyle: true, pointStyle: "rectRounded", padding: 16, font: { size: 11, weight: "bold" as const }, color: C.muted } },
            tooltip: { ...modernTooltip, callbacks: { label: (ctx: any) => ` ${ctx.dataset.label}: ${fmtCurrency(ctx.raw)}` } },
          },
          scales: {
            x: { grid: { display: false }, ticks: { color: C.text, font: { size: 11, weight: "bold" as const }, padding: 8 } },
            y: { grid: { color: "rgba(108,92,231,0.06)", lineWidth: 1 }, border: { display: false }, ticks: { color: C.dim, font: { size: 10 }, padding: 8, callback: (v: any) => fmtCurrency(v) } },
          },
        }} />
      </div>
    </div>
  );
}

function RadarChart({ channels }: { channels: ChannelData[] }) {
  // Normalize each metric to 0-100 for radar comparison
  const maxSpend = Math.max(...channels.map(c => c.spend));
  const maxClicks = Math.max(...channels.map(c => c.clicks));
  const maxConv = Math.max(...channels.map(c => c.conversions));
  const maxCtr = Math.max(...channels.map(c => c.ctr));
  const maxCpa = Math.max(...channels.map(c => c.cpa));

  const chartData = {
    labels: ["Spend", "Clicks", "Conversions", "CTR", "Efficiency"],
    datasets: channels.map((ch, i) => ({
      label: ch.channel,
      data: [
        (ch.spend / maxSpend) * 100,
        (ch.clicks / maxClicks) * 100,
        (ch.conversions / maxConv) * 100,
        (ch.ctr / maxCtr) * 100,
        ((maxCpa - ch.cpa) / maxCpa) * 100, // inverse CPA = efficiency
      ],
      borderColor: GRADIENTS[i % GRADIENTS.length].start,
      backgroundColor: `${GRADIENTS[i % GRADIENTS.length].start}18`,
      borderWidth: 2.5,
      pointRadius: 4,
      pointBackgroundColor: GRADIENTS[i % GRADIENTS.length].start,
      pointBorderColor: "#fff",
      pointBorderWidth: 2,
      pointHoverRadius: 7,
      pointHoverBorderWidth: 3,
    })),
  };

  return (
    <div className="card" style={{ padding: "28px", marginBottom: "24px", background: "linear-gradient(135deg, #FFFFFF 0%, #F0F4FF 100%)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "20px" }}>
        <div style={{ width: "36px", height: "36px", borderRadius: "10px", background: "linear-gradient(135deg, #6C5CE7, #3B82F6)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span style={{ fontSize: "18px" }}>🕸️</span>
        </div>
        <div>
          <h3 style={{ fontSize: "15px", fontWeight: 700, color: C.text, margin: 0 }}>Channel Radar</h3>
          <p style={{ fontSize: "11px", color: C.dim, margin: 0 }}>Multi-dimensional performance comparison</p>
        </div>
      </div>
      {/* Channel pills */}
      <div style={{ display: "flex", gap: "8px", marginBottom: "18px", flexWrap: "wrap" as const }}>
        {channels.map((ch, i) => (
          <div key={ch.channel} style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "4px 12px", borderRadius: "20px", background: `${GRADIENTS[i % GRADIENTS.length].start}10`, border: `1px solid ${GRADIENTS[i % GRADIENTS.length].start}25` }}>
            <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: GRADIENTS[i % GRADIENTS.length].start }} />
            <span style={{ fontSize: "11px", fontWeight: 600, color: C.text }}>{ch.channel}</span>
          </div>
        ))}
      </div>
      <div style={{ height: "340px", display: "flex", justifyContent: "center" }}>
        <Radar data={chartData} options={{
          responsive: true, maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: { ...modernTooltip, callbacks: { label: (ctx: any) => ` ${ctx.dataset.label}: ${ctx.raw.toFixed(0)}%` } },
          },
          scales: {
            r: {
              beginAtZero: true, max: 100,
              grid: { color: "rgba(108,92,231,0.08)", circular: true },
              angleLines: { color: "rgba(108,92,231,0.1)" },
              pointLabels: { font: { size: 12, weight: "bold" as const }, color: C.text, padding: 16 },
              ticks: { display: false, stepSize: 25 },
            },
          },
        }} />
      </div>
    </div>
  );
}

function PolarChart({ channels }: { channels: ChannelData[] }) {
  const chartData = {
    labels: channels.map(c => c.channel),
    datasets: [{
      data: channels.map(c => c.spend),
      backgroundColor: channels.map((_, i) => `${GRADIENTS[i % GRADIENTS.length].start}88`),
      hoverBackgroundColor: channels.map((_, i) => `${GRADIENTS[i % GRADIENTS.length].start}CC`),
      borderColor: channels.map((_, i) => GRADIENTS[i % GRADIENTS.length].start),
      borderWidth: 2,
    }],
  };
  const totalSpend = channels.reduce((a, c) => a + c.spend, 0);

  return (
    <div className="card" style={{ padding: "28px", marginBottom: "24px", background: "linear-gradient(135deg, #FFFFFF 0%, #FFF8F0 100%)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "20px" }}>
        <div style={{ width: "36px", height: "36px", borderRadius: "10px", background: "linear-gradient(135deg, #f97316, #fb923c)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <span style={{ fontSize: "18px" }}>🌀</span>
        </div>
        <div>
          <h3 style={{ fontSize: "15px", fontWeight: 700, color: C.text, margin: 0 }}>Polar Distribution</h3>
          <p style={{ fontSize: "11px", color: C.dim, margin: 0 }}>Radial spend comparison across {channels.length} channels</p>
        </div>
      </div>
      <div style={{ height: "320px", display: "flex", justifyContent: "center" }}>
        <PolarArea data={chartData} options={{
          responsive: true, maintainAspectRatio: false,
          plugins: {
            legend: {
              position: "right" as const,
              labels: {
                padding: 16, usePointStyle: true, pointStyle: "rectRounded",
                font: { size: 12, weight: "bold" as const }, color: C.text,
                generateLabels: (chart: any) => {
                  const ds = chart.data.datasets[0];
                  return chart.data.labels.map((label: string, i: number) => ({
                    text: `${label}  ${fmtCurrency(ds.data[i])}`,
                    fillStyle: ds.borderColor[i], strokeStyle: "transparent", pointStyle: "rectRounded", index: i,
                  }));
                },
              },
            },
            tooltip: { ...modernTooltip,
              callbacks: {
                label: (ctx: any) => ` ${fmtCurrency(ctx.raw)}  •  ${((ctx.raw / totalSpend) * 100).toFixed(1)}%`,
              },
            },
          },
          scales: {
            r: {
              grid: { color: "rgba(249,115,22,0.08)", circular: true },
              ticks: { display: false },
            },
          },
        }} />
      </div>
    </div>
  );
}

function Dashboard() {
  const [data, setData] = useState<MarketingData | null>(null);
  const [period, setPeriod] = useState("today");
  const [loading, setLoading] = useState(true);
  const [selectedChannel, setSelectedChannel] = useState<string | null>(null);

  const handleToolResult = useCallback((result: any) => {
    try {
      const text = result.content?.find((c: any) => c.type === "text")?.text;
      if (text) { setData(JSON.parse(text)); setLoading(false); }
    } catch (e) { console.error("Parse error:", e); }
  }, []);

  useEffect(() => {
    injectCSS();
    app.ontoolresult = handleToolResult;
    app.connect();
  }, [handleToolResult]);

  const changePeriod = async (p: string) => {
    setPeriod(p); setLoading(true); setSelectedChannel(null);
    try {
      const r = await app.callServerTool({ name: "get-marketing-kpis", arguments: { period: p } });
      handleToolResult(r);
    } catch { setLoading(false); }
  };

  if (loading || !data) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100%", minHeight: "300px", background: C.bg }}>
        <div style={{ textAlign: "center" as const }}>
          <div style={{ width: "36px", height: "36px", margin: "0 auto 12px", borderRadius: "50%", border: `3px solid ${C.accent}`, borderTopColor: "transparent", animation: "spin 1s linear infinite" }} />
          <div style={{ fontSize: "13px", color: C.muted }}>Loading...</div>
        </div>
      </div>
    );
  }

  const { kpis, channels, trend } = data;
  const chartType = data.chartType || "auto";
  const periodLabel = period === "today" ? "Today" : period === "last_week" ? "Last 7 Days" : period === "last_quarter" ? "Last Quarter" : "Last 30 Days";

  // Trend chart — single clean line chart
  const trendData = {
    labels: trend.map(t => { const d = new Date(t.date); return `${d.getMonth()+1}/${d.getDate()}`; }),
    datasets: [
      {
        label: "CAC ($)", data: trend.map(t => t.cac),
        borderColor: "#6C5CE7", backgroundColor: "rgba(108,92,231,0.08)",
        fill: true, tension: 0.4, pointRadius: 0, pointHoverRadius: 6,
        pointHoverBackgroundColor: "#6C5CE7", pointHoverBorderColor: "#fff", pointHoverBorderWidth: 3, borderWidth: 2.5,
      },
      {
        label: "ROI (x)", data: trend.map(t => t.roi),
        borderColor: "#10B981", backgroundColor: "rgba(16,185,129,0.06)",
        fill: true, tension: 0.4, pointRadius: 0, pointHoverRadius: 6,
        pointHoverBackgroundColor: "#10B981", pointHoverBorderColor: "#fff", pointHoverBorderWidth: 3, borderWidth: 2.5, borderDash: [6, 4], yAxisID: "y1",
      },
    ],
  };

  // Find best & worst channel
  const sorted = [...channels].sort((a, b) => a.cpa - b.cpa);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];

  return (
    <div style={{ background: C.bg, minHeight: "100vh", padding: "24px 28px", maxWidth: "900px", margin: "0 auto" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "24px" }}>
        <div>
          <h1 style={{ fontSize: "20px", fontWeight: 800, letterSpacing: "-0.3px", color: C.text }}>📊 Marketing Overview</h1>
          <p style={{ fontSize: "12px", color: C.muted, marginTop: "2px" }}>{periodLabel} • {new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</p>
        </div>
        <div style={{ display: "flex", gap: "4px", background: "#F0F1F3", padding: "3px", borderRadius: "20px" }}>
          {[{ k: "today", l: "Today" }, { k: "last_week", l: "7D" }, { k: "last_month", l: "30D" }, { k: "last_quarter", l: "90D" }].map(p => (
            <button key={p.k} className={`pbtn ${period === p.k ? "on" : ""}`} onClick={() => changePeriod(p.k)}>{p.l}</button>
          ))}
        </div>
      </div>

      {/* 4 KPI Cards — the ones business people care about */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "14px", marginBottom: "24px" }}>
        <Kpi label="CAC" value={kpis.cac.value >= 1000 ? `${(kpis.cac.value/1000).toFixed(1)}K` : kpis.cac.value.toFixed(2)} change={kpis.cac.change} prefix="$" />
        <Kpi label="ROAS" value={kpis.roi.value.toFixed(1)} change={kpis.roi.change} suffix="x" />
        <Kpi label="Total Spend" value={kpis.totalSpend.value >= 1000 ? `${(kpis.totalSpend.value/1000).toFixed(1)}K` : kpis.totalSpend.value.toFixed(0)} change={kpis.totalSpend.change} prefix="$" />
        <Kpi label="Conv. Rate" value={kpis.conversionRate.value.toFixed(1)} change={kpis.conversionRate.change} suffix="%" />
      </div>

      {/* Quick Insight Bar */}
      <div className="card" style={{ padding: "14px 20px", marginBottom: "24px", display: "flex", alignItems: "center", gap: "20px", background: "#FEFCE8", borderColor: "#FEF08A" }}>
        <span style={{ fontSize: "16px" }}>💡</span>
        <span style={{ fontSize: "13px", color: "#854D0E", lineHeight: 1.5 }}>
          <strong>Key Insight:</strong> {best.channel} has the lowest CPA at ${best.cpa.toFixed(2)} — {worst.channel} is {((worst.cpa / best.cpa - 1) * 100).toFixed(0)}% more expensive at ${worst.cpa.toFixed(2)}.
          {kpis.cac.change < 0 ? ` CAC improved ${Math.abs(kpis.cac.change).toFixed(1)}% vs previous period.` : ` CAC increased ${kpis.cac.change.toFixed(1)}% — investigate spend efficiency.`}
        </span>
      </div>

      {/* Chart — type depends on user request */}
      {(chartType === "pie" || chartType === "doughnut") && channels.length > 1 && (
        <SpendBreakdownChart
          channels={channels}
          chartType={chartType}
          selectedChannel={selectedChannel}
          onSelect={setSelectedChannel}
        />
      )}
      {chartType === "bar" && channels.length > 1 && (
        <BarChart channels={channels} />
      )}
      {chartType === "radar" && channels.length > 1 && (
        <RadarChart channels={channels} />
      )}
      {chartType === "polar" && channels.length > 1 && (
        <PolarChart channels={channels} />
      )}

      {/* Trend Chart — always show for "auto" and "line", also show for single-channel or after pie/bar */}
      {(chartType === "auto" || chartType === "line" || channels.length <= 1) && (
      <div className="card" style={{ padding: "28px", marginBottom: "24px", background: "linear-gradient(135deg, #FFFFFF 0%, #F8F9FF 100%)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={{ width: "36px", height: "36px", borderRadius: "10px", background: "linear-gradient(135deg, #6C5CE7, #10B981)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <span style={{ fontSize: "18px" }}>📈</span>
            </div>
            <div>
              <h3 style={{ fontSize: "15px", fontWeight: 700, margin: 0, color: C.text }}>Performance Trend</h3>
              <p style={{ fontSize: "11px", color: C.dim, margin: 0 }}>CAC & ROAS over time</p>
            </div>
          </div>
          <div style={{ display: "flex", gap: "16px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
              <div style={{ width: "16px", height: "3px", background: "linear-gradient(90deg, #6C5CE7, #a855f7)", borderRadius: "2px" }} />
              <span style={{ fontSize: "11px", color: C.muted, fontWeight: 600 }}>CAC</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
              <div style={{ width: "16px", height: "3px", background: "linear-gradient(90deg, #10B981, #34d399)", borderRadius: "2px" }} />
              <span style={{ fontSize: "11px", color: C.muted, fontWeight: 600 }}>ROAS</span>
            </div>
          </div>
        </div>
        <div style={{ height: "220px" }}>
          <Line data={trendData} options={{
            responsive: true, maintainAspectRatio: false,
            interaction: { intersect: false, mode: "index" as const },
            plugins: { legend: { display: false }, tooltip: { ...modernTooltip, displayColors: true, boxPadding: 4 } },
            scales: {
              x: { grid: { display: false }, ticks: { color: C.dim, font: { size: 10 }, maxTicksLimit: 10 } },
              y: { position: "left" as const, grid: { color: "rgba(108,92,231,0.06)", lineWidth: 1 }, border: { display: false }, ticks: { color: C.dim, font: { size: 10 }, padding: 8, callback: (v: any) => `$${v}` } },
              y1: { position: "right" as const, grid: { display: false }, border: { display: false }, ticks: { color: C.dim, font: { size: 10 }, padding: 8, callback: (v: any) => `${v}x` } },
            },
          }} />
        </div>
      </div>
      )}

      {/* Channel Table — clean, scannable, clickable */}
      <div className="card" style={{ marginBottom: "24px", overflow: "hidden" }}>
        <div style={{ padding: "18px 22px 14px", borderBottom: "1px solid #F0F1F3" }}>
          <h3 style={{ fontSize: "14px", fontWeight: 700 }}>Channel Performance</h3>
          <p style={{ fontSize: "12px", color: C.dim, marginTop: "2px" }}>Click a channel to see details</p>
        </div>
        {/* Table header */}
        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr 1fr 1fr", padding: "10px 22px", background: "#FAFBFC", borderBottom: "1px solid #F0F1F3" }}>
          {["Channel", "Spend", "Clicks", "Conv.", "CTR", "CPA"].map(h => (
            <div key={h} style={{ fontSize: "10px", fontWeight: 700, color: C.dim, textTransform: "uppercase" as const, letterSpacing: "0.8px" }}>{h}</div>
          ))}
        </div>
        {/* Table rows */}
        {channels.map((ch, i) => {
          const isSelected = selectedChannel === ch.channel;
          const color = C.colors[i] || C.accent;
          const isWorst = ch === worst;
          return (
            <div key={ch.channel}>
              <div className={`ch-row ${isSelected ? "selected" : ""}`}
                onClick={() => setSelectedChannel(isSelected ? null : ch.channel)}
                style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr 1fr 1fr", padding: "14px 22px", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <div style={{ width: "4px", height: "28px", borderRadius: "2px", background: color }} />
                  <span style={{ fontSize: "18px" }}>{ch.logo}</span>
                  <div>
                    <div style={{ fontSize: "13px", fontWeight: 600 }}>{ch.channel}</div>
                  </div>
                  {isSelected && <span style={{ fontSize: "10px", color: C.accent, fontWeight: 600 }}>▼</span>}
                </div>
                <div style={{ fontSize: "13px", fontWeight: 600 }}>{fmtCurrency(ch.spend)}</div>
                <div style={{ fontSize: "13px", fontWeight: 500 }}>{fmtNum(ch.clicks)}</div>
                <div style={{ fontSize: "13px", fontWeight: 500 }}>{fmtNum(ch.conversions)}</div>
                <div style={{ fontSize: "13px", fontWeight: 500 }}>{ch.ctr}%</div>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ fontSize: "13px", fontWeight: 600, color: isWorst ? C.red : "inherit" }}>${ch.cpa.toFixed(2)}</span>
                  {isWorst && <span style={{ fontSize: "10px", color: C.red, fontWeight: 600, padding: "1px 6px", borderRadius: "8px", background: "rgba(239,68,68,0.08)" }}>High</span>}
                  {ch === best && <span style={{ fontSize: "10px", color: C.green, fontWeight: 600, padding: "1px 6px", borderRadius: "8px", background: "rgba(16,185,129,0.08)" }}>Best</span>}
                </div>
              </div>
              {/* Inline detail panel */}
              {isSelected && (
                <div style={{ padding: "0 22px 18px" }}>
                  <ChannelDetail channel={ch.channel} channels={channels} trend={trend} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Compact Footer */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 0" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <div style={{ width: "5px", height: "5px", borderRadius: "50%", background: C.green }} />
          <span style={{ fontSize: "11px", color: C.dim }}>Live • MCP Protocol</span>
        </div>
        <button onClick={() => changePeriod(period)} style={{
          padding: "6px 14px", borderRadius: "8px", border: `1px solid ${C.border}`,
          background: C.card, color: C.muted, fontSize: "11px", fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
        }}>🔄 Refresh</button>
      </div>
    </div>
  );
}

const root = createRoot(document.getElementById("root")!);
root.render(<Dashboard />);
