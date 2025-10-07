"use client";

import "leaflet/dist/leaflet.css";
import "leaflet-defaulticon-compatibility/dist/leaflet-defaulticon-compatibility.css";
import "leaflet-defaulticon-compatibility";

import { useEffect, useRef } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  useMap,
} from "react-leaflet";
import L, {
  type LatLngExpression,
  type LatLngBoundsExpression,
  LatLngBounds,
} from "leaflet";
import polyline from "polyline-encoded";

import type { Point } from "@/lib/types";

type GeoMapProps = {
  start?: Point;
  end?: Point;
  route?: string;
};

function ChangeView({
  routePositions,
}: {
  routePositions: LatLngExpression[];
}) {
  const map = useMap();
  useEffect(() => {
    if (routePositions.length > 0) {
      const bounds = new LatLngBounds(routePositions);
      map.fitBounds(bounds, { padding: [50, 50] });
    }
  }, [map, routePositions]);
  return null;
}

export default function GeoMap({ start, end, route }: GeoMapProps) {
  const defaultCenter: LatLngExpression = [40.7128, -74.006]; // Default to NYC

  const routePositions: LatLngExpression[] = route
    ? polyline.decode(route).map((p: number[]) => [p[0], p[1]])
    : [];

  return (
    <MapContainer
      center={defaultCenter}
      zoom={3}
      scrollWheelZoom={true}
      className="w-full h-full"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.stadiamaps.com/" target="_blank">Stadia Maps</a>, &copy; <a href="https://openmaptiles.org/" target="_blank">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tiles.stadiamaps.com/tiles/stamen_toner/{z}/{x}/{y}{r}.png"
      />
      {start && <Marker position={[start.lat, start.lng]} />}
      {end && <Marker position={[end.lat, end.lng]} />}
      {routePositions.length > 0 && (
        <>
          <Polyline
            positions={routePositions}
            color="hsl(var(--accent))"
            weight={5}
          />
          <ChangeView routePositions={routePositions} />
        </>
      )}
    </MapContainer>
  );
}
