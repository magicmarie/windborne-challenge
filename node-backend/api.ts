import express from "express";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const PORT = process.env.PORT || 5173;
const WINDBORNE_BASE = "https://a.windbornesystems.com/treasure";
const OPENWEATHER_KEY = process.env.OPENWEATHER_API_KEY || "";
const OPENWEATHER_API_URL = process.env.OPENWEATHER_API_URL;

const app = express();
app.use(cors());


// normalize [lat, lon, alt] arrays → {lat, lon, altitude}
function toLatLonAlt(arr: any): { lat: number; lon: number; altitude: number } | null {
  if (Array.isArray(arr) && arr.length >= 2) {
    const lat = Number(arr[0]);
    const lon = Number(arr[1]);
    const altitude = arr.length >= 3 ? Number(arr[2]) : 0;
    if (!isNaN(lat) && !isNaN(lon)) {
      return { lat, lon, altitude };
    }
  }
  return null;
}

// ----------- routes -----------

// GET /balloons → { balloons: [ { hour, data: [ {lat,lon,altitude}, ... ] } ... ] }
app.get("/balloons", async (_req, res) => {
  const hours = [...Array(24).keys()].map((h) => String(h).padStart(2, "0"));

  const balloons = await Promise.all(
    hours.map(async (hour) => {
      try {
        const raw = await fetch(`${WINDBORNE_BASE}/${hour}.json`);
        const arr: any[] = await raw.json();
        const data = arr
          .map(toLatLonAlt)
          .filter((x): x is { lat: number; lon: number; altitude: number } => !!x);
        return { hour, data };
      } catch {
        return { hour, data: [] };
      }
    })
  );

  res.json({ balloons });
});

// GET /weather?lat=..&lon=.. → OpenWeather current conditions
app.get("/weather", async (req, res) => {
  const lat = req.query.lat;
  const lon = req.query.lon;
  if (!OPENWEATHER_KEY) {
    return res.status(500).json({ error: "Server misconfiguration" });
  }

  if (!lat || !lon) {
    return res
      .status(400)
      .json({ error: "lat, lon required" });
  }

  const url = `${OPENWEATHER_API_URL}?lat=${lat}&lon=${lon}&appid=${OPENWEATHER_KEY}&units=metric`;
  const r = await fetch(url);
  const data = await r.json();
  res.json(data);
});

// start server
app.listen(PORT, () => {
  console.log(`API running at http://localhost:${PORT}`);
});
