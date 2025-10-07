"use client";

import "leaflet/dist/leaflet.css";
import "leaflet-defaulticon-compatibility/dist/leaflet-defaulticon-compatibility.css";
import "leaflet-defaulticon-compatibility";

import { useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  useMap,
} from "react-leaflet";
import type { LatLngExpression, LatLngBoundsExpression } from "leaflet";
import polyline from "polyline-encoded";

import type { Point } from "@/lib/types";

type GeoMapProps = {
  start?: Point;
  end?: Point;
  route?: string;
  bounds?: {
    northeast: Point;
    southwest: Point;
  };
};

function ChangeView({ bounds }: { bounds?: LatLngBoundsExpression }) {
  const map = useMap();
  useEffect(() => {
    if (bounds) {
      map.fitBounds(bounds, { padding: [50, 50] });
    }
  }, [map, bounds]);
  return null;
}

export default function GeoMap({ start, end, route, bounds }: GeoMapProps) {
  const defaultCenter: LatLngExpression = [40.7128, -74.006]; // Default to NYC

  const routePositions: LatLngExpression[] = route
    ? polyline.decode(route).map((p: number[]) => [p[0], p[1]])
    : [];
  
  const mapBounds: LatLngBoundsExpression | undefined = bounds ? [
    [bounds.northeast.lat, bounds.northeast.lng],
    [bounds.southwest.lat, bounds.southwest.lng]
  ] : undefined;

  // By providing a key that changes when the core data changes, we ensure
  // React unmounts the old map and mounts a new one, avoiding the initialization error.
  const mapKey = route || 'default';

  return (
    <MapContainer
      key={mapKey}
      center={defaultCenter}
      zoom={3}
      scrollWheelZoom={true}
      className="w-full h-full border-l"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {start && <Marker position={[start.lat, start.lng]} />}
      {end && <Marker position={[end.lat, end.lng]} />}
      {routePositions.length > 0 && <Polyline positions={routePositions} color="hsl(var(--accent))" weight={5} />}
      <ChangeView bounds={mapBounds} />
    </MapContainer>
  );
}
