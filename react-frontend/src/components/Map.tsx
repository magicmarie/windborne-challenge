import React, { useEffect, useState, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet-markers-canvas";
import { fetchBalloonData, fetchWeatherData } from "../api";
import type { BalloonData } from "../api";

import styles from './Map.module.css';

// Hour colors
const hourColors = [
  "#1f77b4", "#ff7f0e", "#2ca02c", "#d62728", "#9467bd", "#8c564b",
  "#e377c2", "#7f7f7f", "#bcbd22", "#17becf", "#393b79", "#637939",
  "#8c6d31", "#843c39", "#7b4173", "#3182bd", "#31a354", "#756bb1",
  "#636363", "#e6550d", "#31a354", "#6baed6", "#fd8d3c", "#9e9ac8"
];

// SVG circle icon as data URL
const createIcon = (color: string) =>
  new L.Icon({
    iconUrl: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10">
        <circle cx="5" cy="5" r="4" fill="${color}" stroke="white" stroke-width="1"/>
      </svg>
    `)}`,
    iconSize: [10, 10],
    iconAnchor: [5, 5],
  });

// Extend Leaflet types for TypeScript
declare module 'leaflet' {
  export class MarkersCanvas extends L.Layer {
    constructor();
    addTo(map: L.Map): this;
    addMarker(marker: L.Marker): this;
  }
}

const Map: React.FC = () => {
  const [balloons, setBalloons] = useState<BalloonData[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingWeather, setLoadingWeather] = useState(false);
  const [selectedBalloon, setSelectedBalloon] = useState<any>(null);
  const [selectedHours, setSelectedHours] = useState<string[]>([]);
  const mapRef = useRef<HTMLDivElement>(null);

  // Fetch balloon data
  useEffect(() => {
    const loadData = () => {
      fetchBalloonData()
        .then((data) => {
          setBalloons(data.balloons);
            setSelectedHours(data.balloons.map((h: { hour: string }) => h.hour)); // select all hours initially
        })
        .catch(console.error)
        .finally(() => setLoading(false));
    };
    loadData();
    const interval = setInterval(loadData, 60 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  // Fetch weather when a balloon is clicked
  const handleBalloonClick = (hourIndex: number, bIdx: number) => {
    setLoadingWeather(true);
    const b = balloons[hourIndex].data[bIdx];
    setSelectedBalloon(balloons[hourIndex].data[bIdx]);
    if (!b.weather) {
      fetchWeatherData(b.lat, b.lon)
        .then(weather => {
          setLoadingWeather(false);
          setBalloons(prev => prev.map((h, hi) => hi === hourIndex ?
          { ...h, data: h.data.map((balloon, i) => i === bIdx ? { ...balloon, weather } : balloon), } : h));
          setSelectedBalloon((prev: BalloonData["data"][number]) => ({ ...prev, weather }));
        });
    }
  };

  // Render map with canvas markers
  useEffect(() => {
    if (!mapRef.current || balloons.length === 0) return;

    const map = L.map(mapRef.current).setView([0, 0], 2);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(map);

    const markersCanvas = new L.MarkersCanvas();
    markersCanvas.addTo(map);

    const allMarkers = balloons.flatMap((hourData, idx) => {
      if (!selectedHours.includes(hourData.hour)) return []; // skip unselected hours
      return hourData.data.map((b, bIdx) => ({
        lat: b.lat,
        lon: b.lon,
        color: hourColors[idx % hourColors.length],
        data: { ...b, hourIndex: idx, bIdx, hour: hourData.hour }
      }));
    });

    allMarkers.forEach((m) => {
      const marker = L.marker([m.lat, m.lon], { icon: createIcon(m.color) });
      marker.on("click", () => handleBalloonClick(m.data.hourIndex, m.data.bIdx));
      markersCanvas.addMarker(marker);
    });

    return () => { map.remove(); };
  }, [balloons, selectedHours]);

  if (loading) return <div>Loading balloon data...</div>;

  return (
    <>
      <div style={{ position: "relative" }}>
        {/* Map container (Leaflet renders map into this div) */}
        <div ref={mapRef} className={styles.mapContainer} />
      </div>
      <div>
        {/* Info panel showing details of the selected balloon */}
        {selectedBalloon && ((loadingWeather) ? (
          <div className={styles.infoPanel}>Loading weather...</div>
        ) : (
          <div className={styles.infoPanel}>
            <strong>Hour:</strong> {selectedBalloon.hour} <br />
            <strong>Altitude:</strong> {selectedBalloon.altitude.toFixed(0)} m <br />
            <strong>Temp:</strong> {selectedBalloon.weather?.main?.temp ?? "N/A"}°C <br />
            <strong>Humidity:</strong> {selectedBalloon.weather?.main?.humidity ?? "N/A"}% <br />
            <strong>Pressure:</strong> {selectedBalloon.weather?.main?.pressure ?? "N/A"} hPa <br />
            <strong>Wind Speed:</strong> {selectedBalloon.weather?.wind.speed ?? "N/A"} m/s
          </div>
        ))}

        {/* Hour color legend with interactive selection */}
        <div className={styles.legend}>
          <h4>Hour Color</h4>
          {balloons.map((hourData, idx) => {
            const isSelected = selectedHours.includes(hourData.hour);
            return (
              <div
                key={hourData.hour}
                className={styles.legendItem}
                style={{ opacity: isSelected ? 1 : 0.4, cursor: "pointer" }}
                // Toggle selection for this hour when clicked
                onClick={() => {
                  setSelectedHours(prev =>
                    prev.includes(hourData.hour)
                      ? prev.filter(h => h !== hourData.hour) // remove if already selected
                      : [...prev, hourData.hour] // add if not selected
                  );
                }}
              >
                {/* Color dot for this hour */}
                <div
                  className={styles.legendColor}
                  style={{ backgroundColor: hourColors[idx % hourColors.length] }}
                />
                <span>{hourData.hour}</span>
              </div>
            );
          })}

          {/* Buttons to quickly select all or clear all hours */}
          <div style={{ marginTop: 5 }}>
            <button onClick={() => setSelectedHours(balloons.map(h => h.hour))}>Select All</button>
            <button onClick={() => setSelectedHours([])}>Clear All</button>
          </div>
        </div>
      </div>
    </>
  );
};
export default Map;
