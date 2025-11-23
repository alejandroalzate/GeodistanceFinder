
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
import { Crosshair, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, PanelLeftOpen } from "lucide-react";

import type { Point, RouteInfo, Step, Landmark } from "@/lib/types";
import { Button } from "./ui/button";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

type GeoMapProps = {
  waypoints?: Point[];
  stops?: { value: string }[];
  routes?: RouteInfo[];
  selectedRoute?: number;
  hoveredRoute?: number | null;
  onMapClick?: (coords: Point) => void;
  onLandmarkAdd?: (coords: Point) => void;
  currentStepId?: string;
  landmarks?: Landmark[];
  userLocation?: Point | null;
  followUser?: boolean;
  onMapInteraction?: () => void;
  userBearing?: number;
  isPanelOpen?: boolean;
  setIsPanelOpen?: (open: boolean) => void;
};

// SVG for a standard map pin
const pinSVG = (color: string) => `
  <svg viewBox="0 0 24 24" width="32" height="32" fill="${color}" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 0C7.589 0 4 3.589 4 8c0 4.411 8 16 8 16s8-11.589 8-16c0-4.411-3.589-8-8-8zm0 12c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4z"/>
  </svg>
`;

const starSVG = (color: string) => `
  <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="${color}" stroke="hsl(var(--background))" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
  </svg>
`;

const greenIcon = new L.DivIcon({
  html: pinSVG('hsl(var(--accent))'),
  className: '', // remove default styles
  iconSize: [32, 32],
  iconAnchor: [16, 32],
  popupAnchor: [0, -32]
});

const redIcon = new L.DivIcon({
  html: pinSVG('hsl(var(--destructive))'),
  className: '',
  iconSize: [32, 32],
  iconAnchor: [16, 32],
  popupAnchor: [0, -32]
});

const landmarkIcon = new L.DivIcon({
  html: starSVG('hsl(var(--primary))'),
  className: '',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
  popupAnchor: [0, -14]
});

const defaultIcon = new L.DivIcon({
  html: pinSVG('hsl(var(--muted-foreground))'),
  className: '',
  iconSize: [32, 32],
  iconAnchor: [16, 32],
  popupAnchor: [0, -32]
});

export default function GeoMap({ waypoints, stops, routes, selectedRoute = 0, hoveredRoute = null, onMapClick, onLandmarkAdd, currentStepId, landmarks, userLocation, followUser = false, onMapInteraction, userBearing = 0, isPanelOpen, setIsPanelOpen }: GeoMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<Map | null>(null);
  const routeLayersRef = useRef<LeafletPolyline[]>([]);
  const markerLayersRef = useRef<LeafletMarker[]>([]);
  const landmarkLayersRef = useRef<LeafletMarker[]>([]);
  const userLocationMarkerRef = useRef<LeafletMarker | null>(null);
  const currentStepLayerRef = useRef<LeafletPolyline | null>(null);


  const { toast } = useToast();

  const defaultCenter: LatLngExpression = [40.7128, -74.006];

  useEffect(() => {
    if (mapRef.current && !mapInstanceRef.current) {
      const standardLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      });
      
      const darkLayer = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
        subdomains: 'abcd',
        maxZoom: 20
      });

      const satelliteLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community'
      });
      
      const baseMaps = {
        "Standard": standardLayer,
        "Dark": darkLayer,
        "Satellite": satelliteLayer,
      };

      const map = L.map(mapRef.current, { 
        zoomControl: false,
        layers: [standardLayer] 
      }).setView(defaultCenter, 3);
      
      L.control.layers(baseMaps, undefined, { position: 'bottomleft' }).addTo(map);

      // Add zoom control to top-left
      L.control.zoom({ position: 'topleft' }).addTo(map);

      map.on('click', (e) => {
        // Disable map click during navigation mode
        if (onMapClick && !currentStepId) {
          onMapClick({ lat: e.latlng.lat, lng: e.latlng.lng });
        }
      });

      map.on('contextmenu', (e) => {
        if (onLandmarkAdd) {
            e.originalEvent.preventDefault();
            onLandmarkAdd({ lat: e.latlng.lat, lng: e.latlng.lng });
        }
      });
      
      map.on('dragstart', () => onMapInteraction && onMapInteraction());
      map.on('zoomstart', () => onMapInteraction && onMapInteraction());
      
      mapInstanceRef.current = map;
    }
  }, [defaultCenter, onMapClick, onMapInteraction, currentStepId, onLandmarkAdd]);

  // Effect for drawing/updating routes
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // Clear previous route layers
    routeLayersRef.current.forEach(layer => map.removeLayer(layer));
    routeLayersRef.current = [];
    if (currentStepLayerRef.current) {
        map.removeLayer(currentStepLayerRef.current);
        currentStepLayerRef.current = null;
    }
    
    if (routes && routes.length > 0) {
      routes.forEach((route, index) => {
          const routePositions: LatLngExpression[] = polyline
          .decode(route.geometry)
          .map((p: number[]) => [p[0], p[1]]);
          
          const isSelected = index === selectedRoute;
          const isHovered = index === hoveredRoute;

          let color = "hsl(var(--border))";
          let weight = 4;
          let opacity = 0.6;

          if (isSelected) {
              color = "hsl(var(--accent))";
              weight = 6;
              opacity = 1;
          } else if (isHovered) {
              color = "hsl(var(--primary))";
              weight = 5;
              opacity = 0.8;
          }
          
          if (currentStepId) { // Dim route in navigation mode
            color = "hsl(var(--border))";
            weight = 5;
            opacity = 0.5;
          }

          const routeLine = L.polyline(routePositions, { color, weight, opacity }).addTo(map);

          if (isSelected || isHovered) {
            routeLine.bringToFront();
          }
          
          routeLayersRef.current.push(routeLine);
      });

      // Ensure selected route is always on top of hovered
      if (selectedRoute !== null && hoveredRoute !== null && selectedRoute !== hoveredRoute && routeLayersRef.current[selectedRoute] && !currentStepId) {
        routeLayersRef.current[selectedRoute].bringToFront();
      } else if (hoveredRoute === null && selectedRoute !== null && routeLayersRef.current[selectedRoute] && !currentStepId) {
         routeLayersRef.current[selectedRoute].bringToFront();
      }
    }

    // Highlight current step in navigation mode
    if (currentStepId && routes && routes[selectedRoute]) {
        const [_, routeIndex, __, legIndex, ___, stepIndex] = currentStepId.split('-');
        
        const currentStep = routes[parseInt(routeIndex, 10)]?.legs[parseInt(legIndex, 10)]?.steps[parseInt(stepIndex, 10)];
        
        if (currentStep) {
            const stepPositions: LatLngExpression[] = polyline
                .decode(currentStep.geometry)
                .map((p: number[]) => [p[0], p[1]]);
            
            if (stepPositions.length > 0) {
              const stepLine = L.polyline(stepPositions, {
                  color: 'hsl(var(--primary))',
                  weight: 8,
                  opacity: 1,
              }).addTo(map);
              stepLine.bringToFront();
              currentStepLayerRef.current = stepLine;
            }
        }
    }
  }, [routes, selectedRoute, hoveredRoute, currentStepId]);

  // Effect for drawing/updating waypoints and landmarks
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // Clear previous markers
    markerLayersRef.current.forEach(marker => map.removeLayer(marker));
    markerLayersRef.current = [];
    landmarkLayersRef.current.forEach(marker => map.removeLayer(marker));
    landmarkLayersRef.current = [];

    let allPositions: LatLngExpression[] = [];

    // Draw waypoint markers
    if (waypoints && waypoints.length > 0) {
      waypoints.forEach((waypoint, index) => {
        let icon = defaultIcon;
        if (index === 0) {
          icon = greenIcon;
        } else if (index === waypoints.length - 1) {
          icon = redIcon;
        }
        
        const stopName = stops?.[index]?.value || `Stop ${index + 1}`;
        const marker = L.marker([waypoint.lat, waypoint.lng], { icon })
          .addTo(map)
          .bindPopup(`<b>${stopName}</b>`);
        markerLayersRef.current.push(marker);
        allPositions.push([waypoint.lat, waypoint.lng]);
      });
    }

    // Draw landmark markers
    if (landmarks) {
      landmarks.forEach(landmark => {
        if (landmark.lat && landmark.lng) {
          const landmarkPosition: LatLngExpression = [landmark.lat, landmark.lng];
          const marker = L.marker(landmarkPosition, { icon: landmarkIcon })
            .addTo(map)
            .bindPopup(`<b>${landmark.name}</b><br>${landmark.description}`);
          landmarkLayersRef.current.push(marker);
          allPositions.push(landmarkPosition);
        }
      });
    }

    // Fit map to bounds if we have waypoints/landmarks and not in navigation mode
    if (allPositions.length > 0 && !currentStepId) {
        const bounds = L.latLngBounds(allPositions);
        if (bounds.isValid()) {
            map.fitBounds(bounds, { padding: [50, 50] });
        }
    } else if (!routes && allPositions.length === 0) {
        map.setView(defaultCenter, 3);
    }

  }, [waypoints, stops, landmarks, routes, currentStepId, defaultCenter]);


  // Effect for user location
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
  
    if (userLocation) {
      const userLatLng: LatLngExpression = [userLocation.lat, userLocation.lng];
      const isFirstUpdate = userLocationMarkerRef.current === null;
  
      const userIconHTML = `
        <div style="transform: rotate(${userBearing}deg);">
          <svg viewBox="0 0 24 24" width="28" height="28" fill="hsl(var(--primary))" stroke="white" stroke-width="1.5">
            <path d="M12 2L2.5 21.5 12 17.5 21.5 21.5z"/>
          </svg>
        </div>`;
      
      const userIcon = L.divIcon({
        html: userIconHTML,
        className: 'bg-transparent border-0',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
  
      if (userLocationMarkerRef.current) {
        userLocationMarkerRef.current.setLatLng(userLatLng);
        userLocationMarkerRef.current.setIcon(userIcon);
      } else {
        userLocationMarkerRef.current = L.marker(userLatLng, { icon: userIcon, zIndexOffset: 1000 }).addTo(map)
          .bindPopup("Your Location");
      }
      
      if (followUser) {
        if (isFirstUpdate) {
          map.flyTo(userLatLng, 16, { animate: true, duration: 1.5 });
        } else {
          map.panTo(userLatLng, { animate: true, duration: 1 });
        }
      }
  
    } else {
      if (userLocationMarkerRef.current) {
        map.removeLayer(userLocationMarkerRef.current);
        userLocationMarkerRef.current = null;
      }
    }
  
  }, [userLocation, followUser, userBearing]);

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
  
  const handlePan = (direction: 'up' | 'down' | 'left' | 'right') => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const panOffset = 50; // pixels
    let panBy: L.PointTuple = [0, 0];
    switch (direction) {
      case 'up':
        panBy = [0, -panOffset];
        break;
      case 'down':
        panBy = [0, panOffset];
        break;
      case 'left':
        panBy = [-panOffset, 0];
        break;
      case 'right':
        panBy = [panOffset, 0];
        break;
    }
    map.panBy(panBy);
  };


  return (
    <div className="relative w-full h-full">
        <div ref={mapRef} className="w-full h-full" />
        
        {!currentStepId && (
            <>
              {!isPanelOpen && setIsPanelOpen && (
                <Button
                    size="icon"
                    onClick={() => setIsPanelOpen && setIsPanelOpen(true)}
                    className={cn(
                        "absolute bottom-24 left-3 bg-background/80 text-foreground hover:bg-background backdrop-blur-sm z-[1000]",
                    )}
                    aria-label="Open Panel"
                >
                    <PanelLeftOpen />
                </Button>
              )}

                <div className="absolute top-4 right-4 flex flex-col items-center gap-1 z-[1000]">
                <Button size="icon" onClick={() => handlePan('up')} className="bg-background/80 text-foreground hover:bg-background backdrop-blur-sm w-10 h-10" aria-label="Pan Up"><ArrowUp className="h-5 w-5"/></Button>
                <div className="flex gap-1">
                    <Button size="icon" onClick={() => handlePan('left')} className="bg-background/80 text-foreground hover:bg-background backdrop-blur-sm w-10 h-10" aria-label="Pan Left"><ArrowLeft className="h-5 w-5"/></Button>
                    <Button size="icon" onClick={() => handlePan('down')} className="bg-background/80 text-foreground hover:bg-background backdrop-blur-sm w-10 h-10" aria-label="Pan Down"><ArrowDown className="h-5 w-5"/></Button>
                    <Button size="icon" onClick={() => handlePan('right')} className="bg-background/80 text-foreground hover:bg-background backdrop-blur-sm w-10 h-10" aria-label="Pan Right"><ArrowRight className="h-5 w-5"/></Button>
                </div>
                </div>

                <Button
                    size="icon"
                    onClick={handleGeolocate}
                    className={cn(
                        "absolute bottom-4 right-4 bg-background/80 text-foreground hover:bg-background backdrop-blur-sm z-[1000]",
                    )}
                    aria-label="Geolocate"
                >
                    <Crosshair className="h-5 w-5" />
                </Button>
            </>
        )}
    </div>
  )
}
