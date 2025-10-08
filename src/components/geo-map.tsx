"use client";

import "leaflet/dist/leaflet.css";
import "leaflet-defaulticon-compatibility/dist/leaflet-defaulticon-compatibility.css";
import "leaflet-defaulticon-compatibility";

import { useEffect, useRef, useState } from "react";
import L, {
  type LatLngExpression,
  Map,
  Polyline as LeafletPolyline,
  Marker as LeafletMarker,
} from "leaflet";
import polyline from "polyline-encoded";
import { Crosshair } from "lucide-react";

import type { Point, RouteInfo } from "@/lib/types";
import { Button } from "./ui/button";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

type GeoMapProps = {
  waypoints?: Point[];
  routes?: RouteInfo[];
  selectedRoute?: number;
  onMapClick?: (coords: Point) => void;
};

export default function GeoMap({ waypoints, routes, selectedRoute = 0, onMapClick }: GeoMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<Map | null>(null);
  const routeLayersRef = useRef<LeafletPolyline[]>([]);
  const markerLayersRef = useRef<LeafletMarker[]>([]);
  const userLocationMarkerRef = useRef<LeafletMarker | null>(null);

  const { toast } = useToast();

  const defaultCenter: LatLngExpression = [40.7128, -74.006];

  useEffect(() => {
    if (mapRef.current && !mapInstanceRef.current) {
      // Initialize the map only once
      const map = L.map(mapRef.current).setView(defaultCenter, 3);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);

      map.on('click', (e) => {
        if (onMapClick) {
          onMapClick({ lat: e.latlng.lat, lng: e.latlng.lng });
        }
      });
      
      mapInstanceRef.current = map;
    }
  }, [defaultCenter, onMapClick]);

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

  const handleGeolocate = () => {
    const map = mapInstanceRef.current;
    if (!map) return;

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const userLatLng: LatLngExpression = [latitude, longitude];
        
        map.flyTo(userLatLng, 14);

        if (userLocationMarkerRef.current) {
            userLocationMarkerRef.current.setLatLng(userLatLng);
        } else {
            const userIcon = L.divIcon({
                html: `<span class="relative flex h-3 w-3"><span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span><span class="relative inline-flex rounded-full h-3 w-3 bg-primary/80 border-white border-2"></span></span>`,
                className: 'bg-transparent border-0',
                iconSize: [12, 12],
            });
            userLocationMarkerRef.current = L.marker(userLatLng, { icon: userIcon }).addTo(map)
                .bindPopup("Your Location");
        }
      },
      (error) => {
        toast({
            variant: "destructive",
            title: "Geolocation Error",
            description: "Could not get your location. Please check your browser permissions."
        })
        console.error("Geolocation error:", error);
      }
    );
  };

  return (
    <div className="relative w-full h-full">
        <div ref={mapRef} className="w-full h-full" />
        <Button
            size="icon"
            onClick={handleGeolocate}
            className={cn(
                "absolute z-[1000] bottom-4 right-4 bg-background/80 text-foreground hover:bg-background backdrop-blur-sm",
            )}
            aria-label="Geolocate"
        >
            <Crosshair className="h-5 w-5" />
        </Button>
    </div>
  )
}
