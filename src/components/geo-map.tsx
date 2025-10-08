"use client";

import "leaflet/dist/leaflet.css";
import "leaflet-defaulticon-compatibility/dist/leaflet-defaulticon-compatibility.css";
import "leaflet-defaulticon-compatibility";

import { useEffect, useRef } from "react";
import L, {
  type LatLngExpression,
  Map,
  Polyline as LeafletPolyline,
  Marker as LeafletMarker,
} from "leaflet";
import polyline from "polyline-encoded";

import type { Point, RouteInfo } from "@/lib/types";

type GeoMapProps = {
  waypoints?: Point[];
  routes?: RouteInfo[];
  selectedRoute?: number;
};

export default function GeoMap({ waypoints, routes, selectedRoute = 0 }: GeoMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<Map | null>(null);
  const routeLayersRef = useRef<LeafletPolyline[]>([]);
  const markerLayersRef = useRef<LeafletMarker[]>([]);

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
    routeLayersRef.current.forEach(layer => map.removeLayer(layer));
    routeLayersRef.current = [];
    markerLayersRef.current.forEach(marker => map.removeLayer(marker));
    markerLayersRef.current = [];
    
    // Default view when there is no route
    if (!routes || routes.length === 0 || !waypoints || waypoints.length === 0) {
        map.setView(defaultCenter, 3);
        return;
    }

    // Add new layers
    let allPositions: LatLngExpression[] = [];
    routes.forEach((route, index) => {
        const routePositions: LatLngExpression[] = polyline
        .decode(route.geometry)
        .map((p: number[]) => [p[0], p[1]]);
        
        allPositions = [...allPositions, ...routePositions];

        const isSelected = index === selectedRoute;
        const routeLine = L.polyline(routePositions, {
            color: isSelected ? "hsl(var(--accent))" : "hsl(var(--border))",
            weight: isSelected ? 6 : 4,
            opacity: isSelected ? 1 : 0.7,
        }).addTo(map);

        if (isSelected) {
          routeLine.bringToFront();
        }
        
        routeLayersRef.current.push(routeLine);
    });

    waypoints.forEach((waypoint, index) => {
      const marker = L.marker([waypoint.lat, waypoint.lng]).addTo(map)
        .bindPopup(`Stop ${index + 1}`);
      markerLayersRef.current.push(marker);
    });
      
    if (allPositions.length > 0) {
        const bounds = L.latLngBounds(allPositions);
        if (bounds.isValid()) {
            map.fitBounds(bounds, { padding: [50, 50] });
        }
    }
  }, [routes, waypoints, selectedRoute, defaultCenter]);

  return <div ref={mapRef} className="w-full h-full" />;
}