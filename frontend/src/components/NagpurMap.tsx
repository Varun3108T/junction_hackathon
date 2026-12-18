"use client";

import { useEffect, useRef } from "react";
import type L from "leaflet";
import { Facility, SearchResultItem } from "@/lib/types";

interface NagpurMapProps {
  callerFacility: Facility;
  results: SearchResultItem[];
  maxRadiusKm: number;
  selectedItemId: string | null;
  onSelectResult: (itemId: string) => void;
}

export default function NagpurMap({
  callerFacility,
  results,
  maxRadiusKm,
  selectedItemId,
  onSelectResult,
}: NagpurMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    let mounted = true;

    async function initMap() {
      if (!containerRef.current || mapRef.current) return;
      const leaflet = (await import("leaflet")).default;
      if (!mounted || !containerRef.current) return;

      const map = leaflet.map(containerRef.current, {
        center: [callerFacility.lat, callerFacility.lng],
        zoom: 12,
        zoomControl: true,
      });

      leaflet
        .tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap contributors",
          maxZoom: 18,
        })
        .addTo(map);

      const group = leaflet.layerGroup().addTo(map);
      mapRef.current = map;
      layerGroupRef.current = group;
    }

    initMap();

    return () => {
      mounted = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerGroupRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let active = true;

    async function updateMarkers() {
      if (!mapRef.current || !layerGroupRef.current) return;
      const leaflet = (await import("leaflet")).default;
      if (!active || !mapRef.current || !layerGroupRef.current) return;

      const group = layerGroupRef.current;
      group.clearLayers();

      // Radius ring around active facility
      leaflet
        .circle([callerFacility.lat, callerFacility.lng], {
          radius: maxRadiusKm * 1000,
          color: "#f59e0b",
          weight: 1.5,
          dashArray: "6 6",
          fillColor: "#f59e0b",
          fillOpacity: 0.06,
        })
        .addTo(group);

      // Caller facility marker
      const callerMarker = leaflet.circleMarker(
        [callerFacility.lat, callerFacility.lng],
        {
          radius: 10,
          color: "#0f172a",
          weight: 3,
          fillColor: "#3b82f6",
          fillOpacity: 1,
        }
      );
      callerMarker.bindPopup(
        `<div style="font-size:12px;">
          <strong>YOU: ${callerFacility.name}</strong><br/>
          <span>${callerFacility.clusterZone}</span>
        </div>`
      );
      callerMarker.addTo(group);

      // Result markers
      const boundsPoints: [number, number][] = [[callerFacility.lat, callerFacility.lng]];

      results.forEach((res) => {
        const isSelected = res.item.id === selectedItemId;
        const fillColor =
          res.matchTier === "EXACT_SPEC"
            ? "#16a34a"
            : res.matchTier === "COMPATIBLE_SUBSTITUTE"
            ? "#f59e0b"
            : "#475569";

        const marker = leaflet.circleMarker([res.facility.lat, res.facility.lng], {
          radius: isSelected ? 11 : 8,
          color: isSelected ? "#0f172a" : "#ffffff",
          weight: isSelected ? 3 : 2,
          fillColor,
          fillOpacity: 0.95,
        });

        marker.bindPopup(
          `<div style="font-size:12px; min-width:170px;">
            <strong>${res.facility.name}</strong><br/>
            <span style="color:#475569;">${res.facility.clusterZone} • ${res.distanceKm} km</span><br/>
            <span style="font-weight:600;">${res.item.canonicalName}</span><br/>
            <span>Qty: ${res.item.quantityAvailable} • ₹${res.item.unitPriceInr ?? "—"}</span>
          </div>`
        );

        marker.on("click", () => onSelectResult(res.item.id));
        marker.addTo(group);
        boundsPoints.push([res.facility.lat, res.facility.lng]);
      });

      if (boundsPoints.length > 1) {
        mapRef.current.fitBounds(boundsPoints, { padding: [36, 36], maxZoom: 13 });
      } else {
        mapRef.current.setView([callerFacility.lat, callerFacility.lng], 12);
      }
    }

    updateMarkers();
    return () => {
      active = false;
    };
  }, [callerFacility, results, maxRadiusKm, selectedItemId, onSelectResult]);

  return (
    <div className="relative h-[420px] w-full overflow-hidden rounded-2xl border border-slate-200/90 bg-slate-100 shadow-sm lg:h-[560px]">
      <div ref={containerRef} className="h-full w-full" />
      <div className="pointer-events-none absolute right-3 top-3 z-20 rounded-lg border border-slate-700/60 bg-slate-950/90 px-3 py-1.5 text-[11px] font-semibold text-white shadow-sm backdrop-blur tabular-nums">
        {results.length} active pin{results.length === 1 ? "" : "s"} • {maxRadiusKm} km radius
      </div>
      <div className="pointer-events-none absolute bottom-3 left-3 z-20 flex flex-wrap gap-2 rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-[11px] font-medium text-slate-700 shadow-sm backdrop-blur">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-blue-500 ring-2 ring-slate-900" />
          Your Facility
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
          Exact Spec
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
          Compatible
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-600" />
          Semantic
        </span>
      </div>
    </div>
  );
}
