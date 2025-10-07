"use client";

import "leaflet/dist/leaflet.css";
import "leaflet-defaulticon-compatibility/dist/leaflet-defaulticon-compatibility.css";
import "leaflet-defaulticon-compatibility";

import { useEffect, useRef } from "react";
import L, {
  type LatLngExpression,
  type LatLngBounds,
  Map,
  Polyline as LeafletPolyline,
  Marker as LeafletMarker,
} from "leaflet";
import polyline from "polyline-encoded";

import type { Point } from "@/lib/types";

type GeoMapProps = {
  start?: Point;
  end?: Point;
  route?: string;
};

export default function GeoMap({ start, end, route }: GeoMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<Map | null>(null);
  const routeLayerRef = useRef<LeafletPolyline | null>(null);
  const startMarkerRef = useRef<LeafletMarker | null>(null);
  const endMarkerRef = useRef<LeafletMarker | null>(null);

  const defaultCenter: LatLngExpression = [40.7128, -74.006];

  useEffect(() => {
    if (mapRef.current && !mapInstanceRef.current) {
      // Initialize the map only once
      const map = L.map(mapRef.current).setView(defaultCenter, 3);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      mapInstanceRef.current = map;
    }
  }, [defaultCenter]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // Clear previous layers
    if (routeLayerRef.current) {
      map.removeLayer(routeLayerRef.current);
      routeLayerRef.current = null;
    }
    if (startMarkerRef.current) {
      map.removeLayer(startMarkerRef.current);
      startMarkerRef.current = null;
    }
    if (endMarkerRef.current) {
      map.removeLayer(endMarkerRef.current);
      endMarkerRef.current = null;
    }
    
    // Default view when there is no route
    if (!route || !start || !end) {
        map.setView(defaultCenter, 3);
        return;
    }

    // Add new layers
    const routePositions: LatLngExpression[] = polyline
      .decode(route)
      .map((p: number[]) => [p[0], p[1]]);
      
    if (routePositions.length > 0) {
      const routeLine = L.polyline(routePositions, {
        color: "hsl(var(--accent))",
        weight: 5,
      }).addTo(map);
      routeLayerRef.current = routeLine;

      const startMarker = L.marker([start.lat, start.lng]).addTo(map);
      startMarkerRef.current = startMarker;

      const endMarker = L.marker([end.lat, end.lng]).addTo(map);
      endMarkerRef.current = endMarker;
      
      const bounds = L.latLngBounds(routePositions);
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [50, 50] });
      }
    }
  }, [route, start, end, defaultCenter]);

  return <div ref={mapRef} className="w-full h-full" />;
}
