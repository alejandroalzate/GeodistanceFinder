"use client";

import { useEffect, useRef, useState } from "react";
import {
  APIProvider,
  Map,
  AdvancedMarker,
  useMap,
} from "@vis.gl/react-google-maps";
import type { Point } from "@/lib/types";
import { MapPin } from "lucide-react";

type GeoMapProps = {
  start?: Point;
  end?: Point;
  route?: string;
};

function RoutePolyline({ route }: { route?: string }) {
  const map = useMap();
  const [polyline, setPolyline] = useState<google.maps.Polyline | null>(null);

  useEffect(() => {
    if (!map || !route) return;

    if (polyline) {
      polyline.setMap(null);
    }
    
    const decodedPath = google.maps.geometry.encoding.decodePath(route);
    const newPolyline = new google.maps.Polyline({
      path: decodedPath,
      strokeColor: "hsl(var(--accent))",
      strokeOpacity: 0.8,
      strokeWeight: 6,
    });

    newPolyline.setMap(map);
    setPolyline(newPolyline);
    
    return () => {
      newPolyline.setMap(null);
    };
  }, [map, route]);

  return null;
}

export default function GeoMap({ start, end, route }: GeoMapProps) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const mapRef = useRef<google.maps.Map | null>(null);

  useEffect(() => {
    if (mapRef.current && start && end) {
      const bounds = new google.maps.LatLngBounds();
      bounds.extend(new google.maps.LatLng(start.lat, start.lng));
      bounds.extend(new google.maps.LatLng(end.lat, end.lng));
      mapRef.current.fitBounds(bounds, 100);
    }
  }, [start, end]);

  if (!apiKey) {
    return (
      <div className="w-full h-full bg-muted flex items-center justify-center">
        <p className="text-muted-foreground text-center p-8">
          Google Maps API key is not configured.
          <br />
          Please set NEXT_PUBLIC_GOOGLE_MAPS_API_KEY in your .env.local file.
        </p>
      </div>
    );
  }

  const defaultCenter = { lat: 40.7128, lng: -74.006 }; // Default to NYC

  return (
    <APIProvider apiKey={apiKey} libraries={["geometry"]}>
      <Map
        ref={mapRef}
        mapId="geodistance_map"
        defaultCenter={defaultCenter}
        defaultZoom={3}
        gestureHandling={"greedy"}
        disableDefaultUI={true}
        mapTypeControl={false}
        streetViewControl={false}
        zoomControl={true}
        className="w-full h-full border-l"
        styles={[
          {
            featureType: "poi",
            elementType: "labels",
            stylers: [{ visibility: "off" }],
          },
          {
            featureType: "transit",
            elementType: "labels.icon",
            stylers: [{ visibility: "off" }],
          },
        ]}
      >
        {start && (
          <AdvancedMarker position={start}>
            <MapPin className="text-primary h-8 w-8" fill="hsl(var(--primary))" strokeWidth={1.5} stroke="hsl(var(--primary-foreground))"/>
          </AdvancedMarker>
        )}
        {end && (
          <AdvancedMarker position={end}>
            <MapPin className="text-red-500 h-8 w-8" fill="hsl(var(--destructive))" strokeWidth={1.5} stroke="hsl(var(--destructive-foreground))"/>
          </AdvancedMarker>
        )}
        <RoutePolyline route={route} />
      </Map>
    </APIProvider>
  );
}
