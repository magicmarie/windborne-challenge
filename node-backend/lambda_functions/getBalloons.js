const WINDBORNE_BASE = "https://a.windbornesystems.com/treasure";

// normalize [lat, lon, alt] arrays → {lat, lon, altitude}
function toLatLonAlt(arr) {
  if (Array.isArray(arr) && arr.length >= 2) {
    const lat = Number(arr[0]);
    const lon = Number(arr[1]);
    const altitude = arr.length >= 3 ? Number(arr[2]) : 0;
    if (!isNaN(lat) && !isNaN(lon)) return { lat, lon, altitude };
  }
  return null;
}

// Cache for balloons data and timestamp
let balloonsCache = null;
let cacheTimestamp = 0;

// Fetch balloons data (all 24 hours)
async function fetchBalloons() {
  const hours = [...Array(24).keys()].map(h => String(h).padStart(2, "0"));

  const balloons = await Promise.all(
    hours.map(async (hour) => {
      try {
        const raw = await fetch(`${WINDBORNE_BASE}/${hour}.json`);
        const arr = await raw.json();
        const data = [];
        for (const x of arr) {
          const mapped = toLatLonAlt(x);
          if (mapped) data.push(mapped);
        }
        return { hour, data };
      } catch (err) {
        console.error(`Failed to fetch hour ${hour}`, err);
        return { hour, data: [] };
      }
    })
  );

  balloonsCache = balloons;
  cacheTimestamp = Date.now();
  return balloons;
}

// Lambda handler
export const handler = async () => {
  // If cache is older than 1 hour, refresh
  const ONE_HOUR = 1000 * 60 * 60;
  if (!balloonsCache || Date.now() - cacheTimestamp > ONE_HOUR) {
    await fetchBalloons();
  }

  return {
    statusCode: 200,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,OPTIONS"
    },
    body: JSON.stringify({ balloons: balloonsCache }),
  };
};
