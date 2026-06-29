import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@modelcontextprotocol/ext-apps";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

/* ── Types ── */
interface WeatherCondition { description: string; icon: string; temp: number; feelsLike: number; humidity: number; windSpeed: number; windDir: string; pressure: number; visibility: number; uvIndex: number; dewPoint: number; }
interface ForecastDay { date: string; dayName: string; high: number; low: number; icon: string; description: string; precipitation: number; humidity: number; windSpeed: number; }
interface HourlyForecast { hour: string; temp: number; icon: string; precipitation: number; windSpeed: number; }
interface CityWeather { city: string; country: string; lat: number; lon: number; timezone: string; current: WeatherCondition; hourly: HourlyForecast[]; forecast: ForecastDay[]; alerts: string[]; defaultUnit?: "F" | "C"; }

/* ── Dynamic gradient based on weather ── */
function getWeatherGradient(desc: string, isNight: boolean): string {
  const d = desc.toLowerCase();
  if (isNight) return "linear-gradient(180deg, #0f1b2d 0%, #1a2a4a 30%, #243b5e 100%)";
  if (d.includes("thunder") || d.includes("storm")) return "linear-gradient(180deg, #1a1a2e 0%, #2d2d44 40%, #4a4a6a 100%)";
  if (d.includes("rain") || d.includes("drizzle") || d.includes("shower")) return "linear-gradient(180deg, #2c3e50 0%, #4a6572 40%, #7b9ea8 100%)";
  if (d.includes("snow") || d.includes("hail")) return "linear-gradient(180deg, #a8c0d6 0%, #c4d4e0 40%, #dde6ed 100%)";
  if (d.includes("fog") || d.includes("overcast")) return "linear-gradient(180deg, #636e72 0%, #8395a7 40%, #a4b0bd 100%)";
  if (d.includes("cloud") || d.includes("partly")) return "linear-gradient(180deg, #2980b9 0%, #56a0d3 40%, #87ceeb 100%)";
  return "linear-gradient(180deg, #1565c0 0%, #1e88e5 30%, #42a5f5 60%, #90caf9 100%)"; // clear/sunny
}

/* ── Temp color ── */
function getTempColor(temp: number): string {
  if (temp >= 95) return "#ff5252";
  if (temp >= 85) return "#ff8a65";
  if (temp >= 75) return "#ffb74d";
  if (temp >= 65) return "#fff176";
  if (temp >= 55) return "#aed581";
  if (temp >= 45) return "#4dd0e1";
  if (temp >= 32) return "#64b5f6";
  return "#90caf9";
}

/* ── Glass card ── */
const glass = (opacity = 0.12, blur = 16): React.CSSProperties => ({
  background: `rgba(255,255,255,${opacity})`,
  backdropFilter: `blur(${blur}px)`,
  WebkitBackdropFilter: `blur(${blur}px)`,
  borderRadius: "20px",
  border: "1px solid rgba(255,255,255,0.18)",
});

/* ── Map Component ── */
function WeatherMap({ lat, lon, city }: { lat: number; lon: number; city: string }) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  useEffect(() => {
    if (!mapRef.current) return;
    if (mapInstanceRef.current) mapInstanceRef.current.remove();
    const map = L.map(mapRef.current, { zoomControl: false, attributionControl: false }).setView([lat, lon], 11);
    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png").addTo(map);
    const icon = L.divIcon({ html: `<div style="width:16px;height:16px;background:#60a5fa;border-radius:50%;border:3px solid #fff;box-shadow:0 0 12px rgba(96,165,250,0.6)"></div>`, iconSize: [16, 16], iconAnchor: [8, 8], className: "" });
    L.marker([lat, lon], { icon }).addTo(map);
    mapInstanceRef.current = map;
    setTimeout(() => map.invalidateSize(), 100);
    return () => { map.remove(); };
  }, [lat, lon, city]);
  return <div ref={mapRef} style={{ width: "100%", height: "180px", borderRadius: "16px", overflow: "hidden" }} />;
}

/* ── Hourly Temp Spark Line ── */
function HourlyChart({ hourly }: { hourly: HourlyForecast[] }) {
  const temps = hourly.map(h => h.temp);
  const min = Math.min(...temps) - 3;
  const max = Math.max(...temps) + 3;
  const range = max - min || 1;
  const w = 600, h = 60, pad = 20;
  const points = temps.map((t, i) => {
    const x = pad + (i / (temps.length - 1)) * (w - 2 * pad);
    const y = h - pad - ((t - min) / range) * (h - 2 * pad);
    return `${x},${y}`;
  });
  const gradId = "tempGrad";
  const areaPoints = `${pad},${h - pad} ${points.join(" ")} ${pad + ((temps.length - 1) / (temps.length - 1)) * (w - 2 * pad)},${h - pad}`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "50px", marginTop: "8px" }}>
      <defs>
        <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="rgba(96,165,250,0.4)" />
          <stop offset="100%" stopColor="rgba(96,165,250,0)" />
        </linearGradient>
      </defs>
      <polygon points={areaPoints} fill={`url(#${gradId})`} />
      <polyline points={points.join(" ")} fill="none" stroke="rgba(96,165,250,0.9)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {temps.map((t, i) => {
        const x = pad + (i / (temps.length - 1)) * (w - 2 * pad);
        const y = h - pad - ((t - min) / range) * (h - 2 * pad);
        return i === 0 ? <circle key={i} cx={x} cy={y} r="4" fill="#60a5fa" stroke="#fff" strokeWidth="2" /> : null;
      })}
    </svg>
  );
}

/* ── Wind Arrow ── */
function WindArrow({ dir, size = 14 }: { dir: string; size?: number }) {
  const angles: Record<string, number> = { N: 0, NNE: 22, NE: 45, ENE: 67, E: 90, ESE: 112, SE: 135, SSE: 157, S: 180, SSW: 202, SW: 225, WSW: 247, W: 270, WNW: 292, NW: 315, NNW: 337 };
  const deg = angles[dir] ?? 0;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ transform: `rotate(${deg}deg)`, transition: "transform 0.3s" }}>
      <path d="M12 2L6 18h4v4h4v-4h4L12 2z" fill="rgba(255,255,255,0.8)" />
    </svg>
  );
}

/* ── Main Weather View ── */
function WeatherView() {
  const [data, setData] = useState<CityWeather | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unit, setUnit] = useState<"F" | "C">("F");
  const appRef = useRef<InstanceType<typeof App> | null>(null);
  const unitInitialized = useRef(false);

  useEffect(() => {
    const app = new App({ name: "WeatherApp", version: "1.0.0" }, {});
    appRef.current = app;
    app.ontoolresult = (result) => {
      try {
        const tc = result.content?.find((c: any) => c.type === "text");
        if (tc && "text" in tc) { const parsed = JSON.parse(tc.text); setData(parsed); if (!unitInitialized.current && parsed.defaultUnit) { setUnit(parsed.defaultUnit); unitInitialized.current = true; } setError(null); }
        else if (typeof result === "string") { const parsed = JSON.parse(result); setData(parsed); if (!unitInitialized.current && parsed.defaultUnit) { setUnit(parsed.defaultUnit); unitInitialized.current = true; } setError(null); }
        else if (result && typeof result === "object" && !result.content) { setData(result as any); setError(null); }
        else { setError("No weather data"); }
      } catch (e) { console.error("Parse error:", e); setError("Failed to parse weather data"); }
      setLoading(false);
    };
    app.connect().catch(() => setError("Failed to connect"));
  }, []);

  if (loading) return (
    <div style={{ background: "linear-gradient(180deg, #1565c0, #42a5f5)", color: "#fff", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column" as const, gap: "16px", fontFamily: "'Inter', sans-serif" }}>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}} @keyframes pulse2{0%,100%{opacity:.5}50%{opacity:1}}`}</style>
      <div style={{ width: "44px", height: "44px", border: "3px solid rgba(255,255,255,0.2)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin .8s linear infinite" }} />
      <div style={{ fontSize: "16px", fontWeight: 500, animation: "pulse2 1.5s ease-in-out infinite" }}>Fetching live weather…</div>
    </div>
  );

  if (error || !data) return (
    <div style={{ background: "linear-gradient(180deg, #1565c0, #42a5f5)", color: "#fff", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column" as const, gap: "12px", fontFamily: "'Inter', sans-serif" }}>
      <div style={{ fontSize: "56px" }}>🌧️</div>
      <div style={{ fontSize: "18px", fontWeight: 600 }}>Oops!</div>
      <div style={{ fontSize: "14px", opacity: 0.7 }}>{error || "No data available"}</div>
    </div>
  );

  const { city, country, lat, lon, current, hourly, forecast, alerts } = data;
  const isNight = current.icon === "🌙";
  const bg = getWeatherGradient(current.description, isNight);
  const textShadow = "0 1px 3px rgba(0,0,0,0.2)";
  const now = new Date();
  const timeStr = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });

  const handleRefresh = async () => {
    if (!appRef.current) return;
    setLoading(true);
    try {
      const r = await appRef.current.callServerTool({ name: "get-weather", arguments: { city } });
      const tc = r.content?.find((c: any) => c.type === "text");
      if (tc && "text" in tc) setData(JSON.parse(tc.text));
    } catch { setError("Refresh failed"); }
    setLoading(false);
  };

  const toC = (f: number) => Math.round((f - 32) * 5 / 9);
  const t = (f: number) => unit === "C" ? toC(f) : f;
  const unitLabel = `°${unit}`;

  const getUVLabel = (uv: number) => uv <= 2 ? "Low" : uv <= 5 ? "Moderate" : uv <= 7 ? "High" : uv <= 10 ? "Very High" : "Extreme";
  const getUVColor = (uv: number) => uv <= 2 ? "#4caf50" : uv <= 5 ? "#ff9800" : uv <= 7 ? "#f44336" : "#9c27b0";

  // Temp range for forecast bars
  const allTemps = forecast.flatMap(d => [d.high, d.low]);
  const globalMin = Math.min(...allTemps);
  const globalMax = Math.max(...allTemps);
  const tempSpan = globalMax - globalMin || 1;

  return (
    <div style={{ background: bg, color: "#fff", minHeight: "100vh", fontFamily: "'Inter', -apple-system, sans-serif", padding: "0", overflow: "hidden" }}>
      <style>{`
        @keyframes spin{to{transform:rotate(360deg)}}
        @keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
        ::-webkit-scrollbar{height:4px;width:4px}
        ::-webkit-scrollbar-track{background:transparent}
        ::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.2);border-radius:2px}
        *{box-sizing:border-box;margin:0;padding:0}
        body{margin:0}
      `}</style>

      {/* ── Hero Section ── */}
      <div style={{ padding: "24px 24px 16px", textAlign: "center" as const, position: "relative" as const, animation: "fadeUp 0.5s ease-out" }}>
        {/* Live badge + Unit toggle */}
        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "3px 10px", borderRadius: "16px", background: "rgba(255,255,255,0.15)", fontSize: "10px", fontWeight: 600, letterSpacing: "0.5px" }}>
            <div style={{ width: "5px", height: "5px", borderRadius: "50%", background: "#4caf50", boxShadow: "0 0 6px #4caf50" }} />
            LIVE • {timeStr}
          </div>
          <button onClick={() => setUnit(u => u === "F" ? "C" : "F")} style={{ padding: "3px 10px", borderRadius: "16px", background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.2)", color: "#fff", fontSize: "10px", fontWeight: 700, cursor: "pointer", letterSpacing: "0.5px" }}
            onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.25)"}
            onMouseLeave={e => e.currentTarget.style.background = "rgba(255,255,255,0.15)"}>
            °F / °C
          </button>
        </div>

        <h1 style={{ fontSize: "24px", fontWeight: 700, textShadow, margin: "0 0 2px" }}>
          {city}
        </h1>
        <div style={{ fontSize: "12px", opacity: 0.7, fontWeight: 500, letterSpacing: "0.5px" }}>{country}</div>

        {/* Big temp + icon */}
        <div style={{ margin: "14px 0 6px", display: "flex", alignItems: "center", justifyContent: "center", gap: "10px" }}>
          <span style={{ fontSize: "64px", fontWeight: 200, lineHeight: 1, textShadow, letterSpacing: "-3px" }}>{t(current.temp)}°</span>
          <span style={{ fontSize: "44px", animation: "float 3s ease-in-out infinite" }}>{current.icon}</span>
        </div>

        <div style={{ fontSize: "15px", fontWeight: 500, textShadow, opacity: 0.9 }}>{current.description}</div>
        <div style={{ fontSize: "12px", opacity: 0.6, marginTop: "3px" }}>
          Feels like {t(current.feelsLike)}° • H:{t(forecast[0]?.high)}° L:{t(forecast[0]?.low)}°
        </div>
      </div>

      {/* ── Alerts ── */}
      {alerts.length > 0 && (
        <div style={{ padding: "0 20px", marginBottom: "16px" }}>
          {alerts.map((alert, i) => (
            <div key={i} style={{ ...glass(0.15), padding: "12px 16px", fontSize: "13px", display: "flex", alignItems: "center", gap: "10px", marginBottom: "8px", borderLeft: "3px solid #ff9800" }}>
              <span style={{ fontSize: "16px" }}>⚠️</span>
              <span>{alert}</span>
            </div>
          ))}
        </div>
      )}

      {/* ── Hourly Forecast ── */}
      <div style={{ padding: "0 16px", marginBottom: "12px", animation: "fadeUp 0.5s ease-out 0.1s both" }}>
        <div style={{ ...glass(0.1), padding: "12px" }}>
          <div style={{ fontSize: "10px", fontWeight: 600, textTransform: "uppercase" as const, letterSpacing: "1px", opacity: 0.6, marginBottom: "8px", display: "flex", alignItems: "center", gap: "6px" }}>
            <span>🕐</span> Hourly
          </div>
          <div style={{ display: "flex", gap: "0", overflowX: "auto" as const, paddingBottom: "2px" }}>
            {hourly.slice(0, 8).map((h, i) => (
              <div key={i} style={{
                minWidth: "52px", padding: "6px 4px", textAlign: "center" as const, flexShrink: 0,
                borderRadius: "12px",
                background: i === 0 ? "rgba(255,255,255,0.18)" : "transparent",
              }}>
                <div style={{ fontSize: "10px", fontWeight: i === 0 ? 700 : 500, opacity: i === 0 ? 1 : 0.6 }}>{h.hour}</div>
                <div style={{ fontSize: "20px", margin: "4px 0", lineHeight: 1 }}>{h.icon}</div>
                <div style={{ fontSize: "13px", fontWeight: 600 }}>{t(h.temp)}°</div>
                {h.precipitation > 0 && (
                  <div style={{ fontSize: "9px", color: "#64b5f6", fontWeight: 600, marginTop: "2px" }}>💧{h.precipitation}%</div>
                )}
              </div>
            ))}
          </div>
          <HourlyChart hourly={hourly.slice(0, 8)} />
        </div>
      </div>

      <div style={{ padding: "0 16px", marginBottom: "12px", animation: "fadeUp 0.5s ease-out 0.2s both" }}>
        <div style={{ ...glass(0.1), padding: "12px" }}>
          <div style={{ fontSize: "10px", fontWeight: 600, textTransform: "uppercase" as const, letterSpacing: "1px", opacity: 0.6, marginBottom: "8px", display: "flex", alignItems: "center", gap: "6px" }}>
            <span>📅</span> 7-Day Forecast
          </div>
          {forecast.map((day, i) => {
            const barLeft = ((day.low - globalMin) / tempSpan) * 100;
            const barWidth = ((day.high - day.low) / tempSpan) * 100;
            return (
              <div key={i} style={{
                display: "flex", alignItems: "center", gap: "6px", padding: "7px 0",
                borderTop: i > 0 ? "1px solid rgba(255,255,255,0.06)" : "none",
              }}>
                <div style={{ width: "44px", fontSize: "12px", fontWeight: i === 0 ? 700 : 500, flexShrink: 0 }}>{day.date}</div>
                <div style={{ width: "26px", fontSize: "18px", textAlign: "center" as const, flexShrink: 0 }}>{day.icon}</div>
                <div style={{ width: "28px", fontSize: "11px", color: "#64b5f6", fontWeight: 600, flexShrink: 0, textAlign: "center" as const }}>{day.precipitation > 20 ? `${day.precipitation}%` : ""}</div>
                <div style={{ width: "28px", fontSize: "12px", opacity: 0.5, textAlign: "right" as const, flexShrink: 0 }}>{t(day.low)}°</div>
                <div style={{ flex: 1, height: "5px", borderRadius: "3px", background: "rgba(255,255,255,0.1)", position: "relative" as const, overflow: "hidden", margin: "0 3px" }}>
                  <div style={{
                    position: "absolute" as const, top: 0, height: "100%", borderRadius: "3px",
                    left: `${barLeft}%`, width: `${Math.max(barWidth, 8)}%`,
                    background: `linear-gradient(90deg, ${getTempColor(day.low)}, ${getTempColor(day.high)})`,
                  }} />
                  {i === 0 && (() => {
                    const dotPos = ((current.temp - globalMin) / tempSpan) * 100;
                    return <div style={{ position: "absolute" as const, top: "-2px", left: `${dotPos}%`, width: "9px", height: "9px", borderRadius: "50%", background: "#fff", border: "2px solid rgba(0,0,0,0.2)", transform: "translateX(-4px)", boxShadow: "0 1px 3px rgba(0,0,0,0.3)" }} />;
                  })()}
                </div>
                <div style={{ width: "28px", fontSize: "12px", fontWeight: 600, flexShrink: 0 }}>{t(day.high)}°</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Details Grid (compact) ── */}
      <div style={{ padding: "0 16px", marginBottom: "12px", animation: "fadeUp 0.5s ease-out 0.3s both" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px" }}>
          {[
            { icon: "💨", label: "Wind", value: `${current.windSpeed}`, unit: "mph", sub: current.windDir, extra: <WindArrow dir={current.windDir} /> },
            { icon: "💧", label: "Humidity", value: `${current.humidity}`, unit: "%", sub: `Dew ${t(current.dewPoint)}°` },
            { icon: "🌡️", label: "Pressure", value: `${current.pressure}`, unit: "hPa", sub: current.pressure > 1013 ? "High" : "Low" },
            { icon: "☀️", label: "UV", value: `${current.uvIndex}`, unit: "", sub: getUVLabel(current.uvIndex), color: getUVColor(current.uvIndex) },
            { icon: "👁️", label: "Visibility", value: `${current.visibility}`, unit: "mi", sub: current.visibility >= 10 ? "Clear" : "Moderate" },
            { icon: "🌡️", label: "Feels Like", value: `${t(current.feelsLike)}°`, unit: "", sub: current.feelsLike > current.temp ? "Warmer" : current.feelsLike < current.temp ? "Cooler" : "Same" },
          ].map((item: any, i: number) => (
            <div key={i} style={{ ...glass(0.1), padding: "12px" }}>
              <div style={{ fontSize: "10px", fontWeight: 600, textTransform: "uppercase" as const, letterSpacing: "0.5px", opacity: 0.6, marginBottom: "6px" }}>{item.icon} {item.label}</div>
              <div style={{ fontSize: "22px", fontWeight: 700, letterSpacing: "-1px", color: item.color || "inherit", display: "flex", alignItems: "center", gap: "6px" }}>
                {item.value}<span style={{ fontSize: "11px", fontWeight: 400, opacity: 0.7 }}>{item.unit ? ` ${item.unit}` : ""}</span>
                {item.extra}
              </div>
              <div style={{ fontSize: "11px", opacity: 0.5, marginTop: "2px" }}>{item.sub}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ padding: "0 16px", marginBottom: "12px", animation: "fadeUp 0.5s ease-out 0.4s both" }}>
        <div style={{ ...glass(0.1), padding: "12px", overflow: "hidden" }}>
          <div style={{ fontSize: "10px", fontWeight: 600, textTransform: "uppercase" as const, letterSpacing: "1px", opacity: 0.6, marginBottom: "8px", display: "flex", alignItems: "center", gap: "6px" }}>
            <span>📍</span> Location
          </div>
          <WeatherMap lat={lat} lon={lon} city={city} />
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: "8px", fontSize: "11px", opacity: 0.5 }}>
            <span>{lat.toFixed(2)}°{lat >= 0 ? "N" : "S"}, {Math.abs(lon).toFixed(2)}°{lon >= 0 ? "E" : "W"}</span>
            <span>{data.timezone}</span>
          </div>
        </div>
      </div>

      {/* ── Actions ── */}
      <div style={{ padding: "0 16px 20px", display: "flex", gap: "8px" }}>
        <button onClick={handleRefresh} style={{ flex: 1, ...glass(0.12), padding: "10px", border: "1px solid rgba(255,255,255,0.18)", color: "#fff", fontSize: "13px", fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}
          onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.22)"}
          onMouseLeave={e => e.currentTarget.style.background = "rgba(255,255,255,0.12)"}>
          🔄 Refresh
        </button>
        <button onClick={() => appRef.current?.openLink({ url: `https://www.google.com/search?q=weather+${encodeURIComponent(city)}` })}
          style={{ flex: 1, ...glass(0.12), padding: "10px", border: "1px solid rgba(255,255,255,0.18)", color: "#fff", fontSize: "13px", fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px" }}
          onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.22)"}
          onMouseLeave={e => e.currentTarget.style.background = "rgba(255,255,255,0.12)"}>
          🌐 Full Forecast
        </button>
      </div>

      {/* Footer */}
      <div style={{ textAlign: "center" as const, padding: "0 16px 14px", fontSize: "10px", opacity: 0.3 }}>
        Powered by Open-Meteo • Live data
      </div>
    </div>
  );
}

/* ── Mount ── */
const root = createRoot(document.getElementById("root")!);
root.render(<WeatherView />);
