import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

function getPriorityColor(tier) {
  switch (tier) {
    case "Critical":
      return "#e11d48";
    case "High":
      return "#ea580c";
    case "Medium":
      return "#d97706";
    default:
      return "#0284c7";
  }
}

export default function BhopalMap({
  hotspots = [],
  complaints = [],
  onSelectCluster,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [23.235, 77.415],
      zoom: 12,
      scrollWheelZoom: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layerGroupRef.current;
    const map = mapRef.current;
    if (!group || !map) return;

    group.clearLayers();

    // Cluster hotspot circles
    hotspots.forEach((h) => {
      const color = getPriorityColor(h.priority_tier);
      const radiusMeters = Math.min(1100, 260 + h.complaint_count * 95);

      const circle = L.circle([h.latitude, h.longitude], {
        color,
        fillColor: color,
        fillOpacity: 0.22,
        weight: 2,
        radius: radiusMeters,
      });

      circle.bindPopup(
        `<div style="min-width:190px">
          <div style="font-weight:700;font-size:13px;margin-bottom:4px;">${h.locality} — ${h.category.toUpperCase()}</div>
          <div style="font-size:12px;color:#334155;">Complaints: <b>${h.complaint_count}</b> (${h.independent_user_count} independent users)</div>
          <div style="font-size:12px;color:#334155;">Priority: <b>${h.priority_score}/100 (${h.priority_tier})</b></div>
          <div style="font-size:11px;color:#64748b;margin-top:4px;">Cluster ID: ${h.cluster_id}</div>
        </div>`
      );

      if (onSelectCluster) {
        circle.on("dblclick", () => onSelectCluster(h.cluster_id));
      }
      circle.addTo(group);
    });

    // Individual complaint pins
    complaints.slice(0, 80).forEach((c) => {
      const pinColor =
        c.status === "Resolved"
          ? "#059669"
          : c.status === "Under Investigation"
          ? "#0284c7"
          : "#f59e0b";

      const marker = L.circleMarker([c.latitude, c.longitude], {
        radius: 5,
        color: "#ffffff",
        weight: 1.5,
        fillColor: pinColor,
        fillOpacity: 0.92,
      });

      marker.bindPopup(
        `<div style="min-width:190px">
          <div style="font-weight:700;font-size:12px;">${c.complaint_code}</div>
          <div style="font-size:12px;margin:2px 0;">${c.title}</div>
          <div style="font-size:11px;color:#475569;">${c.locality} • ${c.category} • <b>${c.status}</b></div>
        </div>`
      );
      marker.addTo(group);
    });
  }, [hotspots, complaints, onSelectCluster]);

  return (
    <div className="w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
      <div ref={containerRef} className="w-full h-[360px] sm:h-[420px]" />
    </div>
  );
}
