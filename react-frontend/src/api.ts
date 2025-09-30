export interface Balloon {
  lat: number;
  lon: number;
  altitude: number;
  weather?: {
    temp?: number;
    humidity?: number;
    pressure?: number;
    wind_speed?: number;
  };
}

export interface BalloonData {
  hour: string;
  data: Balloon[];
}

export interface FinalBalloonData {
  balloons: BalloonData[];
}
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

export async function fetchBalloonData() {
  const res = await fetch(`${API_URL}/balloons`);
  if (!res.ok) throw new Error(`Failed to fetch data: ${res.status}`);
  return res.json();
}

export async function fetchWeatherData(lat: number, lon: number) {
  const res = await fetch(`${API_URL}/weather?lat=${lat}&lon=${lon}`);
  if (!res.ok) throw new Error(`Failed to fetch data: ${res.status}`);
  return res.json();
}
