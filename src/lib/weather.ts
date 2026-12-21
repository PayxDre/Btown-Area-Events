export interface DayWeather { day: string; hi: number; lo: number; rain: number; code: number; label: string; icon: "sun" | "cloud" | "fog" | "rain" | "snow" | "storm" }
export const describe = (c: number): Pick<DayWeather, "label" | "icon"> =>
  c <= 1 ? { label: "Mostly sunny", icon: "sun" } : c <= 3 ? { label: "Cloudy", icon: "cloud" } : c <= 48 ? { label: "Foggy", icon: "fog" }
  : (c >= 71 && c <= 77) || c === 85 || c === 86 ? { label: "Snow", icon: "snow" } : c >= 95 ? { label: "Storms", icon: "storm" }
  : c === 56 || c === 57 || c === 66 || c === 67 ? { label: "Freezing rain", icon: "snow" } : { label: "Rain", icon: "rain" };
export const isIndoorDay = (d: DayWeather) => d.rain >= 50 || d.hi <= 38 || ["rain", "snow", "storm"].includes(d.icon);

/** One forecast point (Gilbertsville, midway). The three towns share a forecast in practice. */
export async function forecast(): Promise<DayWeather[]> {
  const url = "https://api.open-meteo.com/v1/forecast?latitude=40.32&longitude=-75.61&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&temperature_unit=fahrenheit&timezone=America%2FNew_York&forecast_days=14";
  const res = await fetch(url, { next: { revalidate: 10800 }, signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`Open-Meteo answered ${res.status}`);
  const { daily: d } = (await res.json()) as { daily: { time: string[]; weather_code: number[]; temperature_2m_max: number[]; temperature_2m_min: number[]; precipitation_probability_max: (number | null)[] } };
  return d.time.map((day, i) => ({ day, hi: Math.round(d.temperature_2m_max[i]), lo: Math.round(d.temperature_2m_min[i]), rain: d.precipitation_probability_max[i] ?? 0, code: d.weather_code[i], ...describe(d.weather_code[i]) }));
}
