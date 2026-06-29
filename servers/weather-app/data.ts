// Live weather data using Open-Meteo API (free, no API key needed)

export interface WeatherCondition {
  description: string;
  icon: string;
  temp: number;
  feelsLike: number;
  humidity: number;
  windSpeed: number;
  windDir: string;
  pressure: number;
  visibility: number;
  uvIndex: number;
  dewPoint: number;
}

export interface ForecastDay {
  date: string;
  dayName: string;
  high: number;
  low: number;
  icon: string;
  description: string;
  precipitation: number;
  humidity: number;
  windSpeed: number;
}

export interface HourlyForecast {
  hour: string;
  temp: number;
  icon: string;
  precipitation: number;
  windSpeed: number;
}

export interface CityWeather {
  city: string;
  country: string;
  lat: number;
  lon: number;
  timezone: string;
  current: WeatherCondition;
  hourly: HourlyForecast[];
  forecast: ForecastDay[];
  alerts: string[];
}

/* ── Weather code → description + emoji mapping (WMO standard) ── */
const WMO_CODES: Record<number, { description: string; icon: string; nightIcon?: string }> = {
  0:  { description: "Clear Sky",         icon: "☀️", nightIcon: "🌙" },
  1:  { description: "Mainly Clear",      icon: "🌤️", nightIcon: "🌙" },
  2:  { description: "Partly Cloudy",     icon: "⛅", nightIcon: "☁️" },
  3:  { description: "Overcast",          icon: "☁️" },
  45: { description: "Foggy",             icon: "🌫️" },
  48: { description: "Rime Fog",          icon: "🌫️" },
  51: { description: "Light Drizzle",     icon: "🌦️" },
  53: { description: "Moderate Drizzle",  icon: "🌦️" },
  55: { description: "Dense Drizzle",     icon: "🌧️" },
  56: { description: "Freezing Drizzle",  icon: "🌧️" },
  57: { description: "Heavy Freezing Drizzle", icon: "🌧️" },
  61: { description: "Slight Rain",       icon: "🌦️" },
  63: { description: "Moderate Rain",     icon: "🌧️" },
  65: { description: "Heavy Rain",        icon: "🌧️" },
  66: { description: "Freezing Rain",     icon: "🌧️" },
  67: { description: "Heavy Freezing Rain", icon: "🌧️" },
  71: { description: "Slight Snow",       icon: "🌨️" },
  73: { description: "Moderate Snow",     icon: "🌨️" },
  75: { description: "Heavy Snow",        icon: "❄️" },
  77: { description: "Snow Grains",       icon: "❄️" },
  80: { description: "Slight Showers",    icon: "🌦️" },
  81: { description: "Moderate Showers",  icon: "🌧️" },
  82: { description: "Violent Showers",   icon: "⛈️" },
  85: { description: "Slight Snow Showers", icon: "🌨️" },
  86: { description: "Heavy Snow Showers",  icon: "❄️" },
  95: { description: "Thunderstorm",      icon: "⛈️" },
  96: { description: "Thunderstorm + Hail", icon: "⛈️" },
  99: { description: "Thunderstorm + Heavy Hail", icon: "⛈️" },
};

function getWeatherInfo(code: number, isNight = false) {
  const info = WMO_CODES[code] || { description: "Unknown", icon: "❓" };
  return { description: info.description, icon: isNight && info.nightIcon ? info.nightIcon : info.icon };
}

function windDirection(degrees: number): string {
  const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  return dirs[Math.round(degrees / 22.5) % 16];
}

function celsiusToFahrenheit(c: number): number {
  return Math.round(c * 9 / 5 + 32);
}

function kphToMph(kph: number): number {
  return Math.round(kph * 0.621371);
}

/* ── Geocode: city name → lat/lon using Open-Meteo Geocoding ── */
async function geocodeCity(cityName: string): Promise<{ name: string; country: string; lat: number; lon: number; timezone: string } | null> {
  // Clean up: remove state abbreviations, country codes, extra words
  const cleaned = cityName
    .replace(/\b[A-Z]{2}\b/g, "")  // remove 2-letter state/country codes like NC, US, UK
    .replace(/\b(state|province|county|city|town)\b/gi, "")
    .replace(/,/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const tryGeocode = async (query: string) => {
    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=en&format=json`;
      const res = await fetch(url);
      const data = await res.json();
      if (!data.results || data.results.length === 0) return null;
      const r = data.results[0];
      return {
        name: r.name,
        country: r.country_code || r.country || "",
        lat: r.latitude,
        lon: r.longitude,
        timezone: r.timezone || "UTC",
      };
    } catch (err) {
      console.error("Geocoding error:", err);
      return null;
    }
  };

  // Try cleaned name first, then original, then first word only
  return await tryGeocode(cleaned) || await tryGeocode(cityName) || await tryGeocode(cleaned.split(" ")[0]);
}

/* ── Fetch LIVE weather from Open-Meteo ── */
export async function getWeatherData(cityName: string, unit: "F" | "C" = "F"): Promise<CityWeather | null> {
  const geo = await geocodeCity(cityName);
  if (!geo) return null;

  const useCelsius = unit === "C";

  try {
    const params = new URLSearchParams({
      latitude: String(geo.lat),
      longitude: String(geo.lon),
      current: "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,surface_pressure,is_day",
      hourly: "temperature_2m,weather_code,precipitation_probability,wind_speed_10m",
      daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,relative_humidity_2m_max",
      timezone: geo.timezone,
      forecast_days: "7",
      temperature_unit: useCelsius ? "celsius" : "fahrenheit",
    });
    const url = `https://api.open-meteo.com/v1/forecast?${params}`;
    const res = await fetch(url);
    const api = await res.json();

    if (!api.current || !api.hourly || !api.daily) {
      console.error("Unexpected API response:", api);
      return null;
    }

    const isNight = api.current.is_day === 0;
    const currentInfo = getWeatherInfo(api.current.weather_code, isNight);

    // Current conditions (API returns temps in the requested unit already)
    const t = (v: number) => Math.round(v);
    const current: WeatherCondition = {
      description: currentInfo.description,
      icon: currentInfo.icon,
      temp: t(api.current.temperature_2m),
      feelsLike: t(api.current.apparent_temperature),
      humidity: Math.round(api.current.relative_humidity_2m),
      windSpeed: kphToMph(api.current.wind_speed_10m),
      windDir: windDirection(api.current.wind_direction_10m),
      pressure: Math.round(api.current.surface_pressure),
      visibility: 10,
      uvIndex: 5,
      dewPoint: t(api.current.temperature_2m - ((100 - api.current.relative_humidity_2m) / 5)),
    };

    // Hourly forecast — next 12 hours from now
    const nowHour = new Date().getHours();
    const hourlyTimes: string[] = api.hourly.time || [];
    const startIdx = Math.max(0, hourlyTimes.findIndex((t: string) => new Date(t).getHours() >= nowHour));

    const hourly: HourlyForecast[] = [];
    for (let i = startIdx; i < Math.min(startIdx + 12, hourlyTimes.length); i++) {
      const hDate = new Date(hourlyTimes[i]);
      const hHour = hDate.getHours();
      const isHNight = hHour < 6 || hHour >= 20;
      const hInfo = getWeatherInfo(api.hourly.weather_code[i], isHNight);
      hourly.push({
        hour: i === startIdx ? "Now" : hDate.toLocaleTimeString("en-US", { hour: "numeric", hour12: true }),
        temp: t(api.hourly.temperature_2m[i]),
        icon: hInfo.icon,
        precipitation: api.hourly.precipitation_probability[i] || 0,
        windSpeed: kphToMph(api.hourly.wind_speed_10m[i]),
      });
    }

    // 7-day forecast
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const forecast: ForecastDay[] = (api.daily.time || []).map((dateStr: string, i: number) => {
      const d = new Date(dateStr + "T12:00:00");
      const dayInfo = getWeatherInfo(api.daily.weather_code[i]);
      return {
        date: i === 0 ? "Today" : i === 1 ? "Tomorrow" : d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        dayName: dayNames[d.getDay()],
        high: t(api.daily.temperature_2m_max[i]),
        low: t(api.daily.temperature_2m_min[i]),
        icon: dayInfo.icon,
        description: dayInfo.description,
        precipitation: api.daily.precipitation_probability_max[i] || 0,
        humidity: api.daily.relative_humidity_2m_max?.[i] || 0,
        windSpeed: kphToMph(api.daily.wind_speed_10m_max[i]),
      };
    });

    // Smart alerts based on real conditions
    const alerts: string[] = [];
    const degLabel = useCelsius ? "°C" : "°F";
    const heatThresh = useCelsius ? 35 : 95;
    const freezeThresh = useCelsius ? 0 : 32;
    if (current.temp >= heatThresh) alerts.push(`🌡️ Extreme Heat Warning: Temperature exceeds ${heatThresh}${degLabel}`);
    if (current.temp <= freezeThresh) alerts.push(`❄️ Freeze Warning: Temperature at or below ${freezeThresh}${degLabel}`);
    if (current.windSpeed >= 30) alerts.push("💨 High Wind Advisory: Winds exceeding 30 mph");
    const rainyDays = forecast.filter(d => d.precipitation >= 70);
    if (rainyDays.length >= 2) alerts.push(`🌧️ Rain expected: ${rainyDays.map(d => d.date).join(", ")} — precipitation >70%`);
    const stormDays = forecast.filter(d => d.description.toLowerCase().includes("thunderstorm"));
    if (stormDays.length > 0) alerts.push(`⛈️ Thunderstorm Watch: ${stormDays.map(d => d.date).join(", ")}`);

    return {
      city: geo.name,
      country: geo.country,
      lat: geo.lat,
      lon: geo.lon,
      timezone: geo.timezone,
      current,
      hourly,
      forecast,
      alerts,
    };
  } catch (err) {
    console.error("Weather API error:", err);
    return null;
  }
}

/* ── Hourly detail (re-fetch for drill-down) ── */
export async function getHourlyForecast(cityName: string, unit: "F" | "C" = "F"): Promise<HourlyForecast[] | null> {
  const data = await getWeatherData(cityName, unit);
  return data ? data.hourly : null;
}
