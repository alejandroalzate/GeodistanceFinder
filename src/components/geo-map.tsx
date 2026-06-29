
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
import { useIsMobile } from "@/hooks/use-mobile";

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

const pinSVG = (color: string, isStart: boolean = false, isEnd: boolean = false) => {
  if (isStart) {
    return `
      <div style="position:relative;transform-origin:bottom;animation:mapPinBounce 0.4s ease-out">
        <svg viewBox="0 0 24 36" width="28" height="42" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="startGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="hsl(var(--accent))" />
              <stop offset="100%" stop-color="hsl(var(--accent) / 0.7)" />
            </linearGradient>
          </defs>
          <ellipse cx="12" cy="34" rx="6" ry="2" fill="hsl(var(--foreground) / 0.15)" />
          <path d="M12 2C7 2 3 6.5 3 12c0 6 9 18 9 18s9-12 9-18c0-5.5-4-10-9-10z" fill="url(#startGrad)" stroke="white" stroke-width="1.5"/>
          <circle cx="12" cy="11" r="4" fill="white" />
        </svg>
      </div>`;
  }
  if (isEnd) {
    return `
      <div style="position:relative;transform-origin:bottom;animation:mapPinBounce 0.4s ease-out 0.1s both">
        <svg viewBox="0 0 24 36" width="28" height="42" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="endGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="hsl(var(--destructive))" />
              <stop offset="100%" stop-color="hsl(var(--destructive) / 0.7)" />
            </linearGradient>
          </defs>
          <ellipse cx="12" cy="34" rx="6" ry="2" fill="hsl(var(--foreground) / 0.15)" />
          <path d="M12 2C7 2 3 6.5 3 12c0 6 9 18 9 18s9-12 9-18c0-5.5-4-10-9-10z" fill="url(#endGrad)" stroke="white" stroke-width="1.5"/>
          <circle cx="12" cy="11" r="4" fill="white" />
          <path d="M9 9l6 6M15 9l-6 6" stroke="var(--destructive)" stroke-width="2" stroke-linecap="round" />
        </svg>
      </div>`;
  }
  return `
    <div style="position:relative;transform-origin:bottom;animation:mapPinBounce 0.4s ease-out 0.05s both">
      <svg viewBox="0 0 24 36" width="24" height="36" fill="none" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="12" cy="34" rx="5" ry="1.5" fill="hsl(var(--foreground) / 0.1)" />
        <path d="M12 2C7.5 2 4 6 4 11c0 5.5 8 16 8 16s8-10.5 8-16c0-5-3.5-9-8-9z" fill="${color}" stroke="white" stroke-width="1.5"/>
        <circle cx="12" cy="10" r="3.5" fill="white" />
      </svg>
    </div>`;
};

const landmarkSVG = (color: string) => `
  <div style="position:relative;transform-origin:center;animation:mapPinBounce 0.4s ease-out 0.1s both">
    <svg viewBox="0 0 24 24" width="26" height="26" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="lmGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${color}" />
          <stop offset="100%" stop-color="${color.replace(')', ' / 0.8)')}" />
        </linearGradient>
      </defs>
      <path d="M12 2l2.5 7.5L22 10l-6 5 2 8-6-4.5L6 23l2-8-6-5 7.5-.5L12 2z" fill="url(#lmGrad)" stroke="white" stroke-width="1.2" stroke-linejoin="round"/>
    </svg>
  </div>`;

const greenIcon = new L.DivIcon({
  html: pinSVG('hsl(var(--accent))', true, false),
  className: '',
  iconSize: [28, 42],
  iconAnchor: [14, 42],
  popupAnchor: [0, -42]
});

const redIcon = new L.DivIcon({
  html: pinSVG('hsl(var(--destructive))', false, true),
  className: '',
  iconSize: [28, 42],
  iconAnchor: [14, 42],
  popupAnchor: [0, -42]
});

const landmarkIcon = new L.DivIcon({
  html: landmarkSVG('hsl(var(--primary))'),
  className: '',
  iconSize: [26, 26],
  iconAnchor: [13, 13],
  popupAnchor: [0, -18]
});

const defaultIcon = new L.DivIcon({
  html: pinSVG('hsl(var(--muted-foreground))'),
  className: '',
  iconSize: [24, 36],
  iconAnchor: [12, 36],
  popupAnchor: [0, -36]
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
  const isMobile = useIsMobile();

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
        <div style="position:relative;transform: rotate(${userBearing}deg);filter:drop-shadow(0 2px 4px hsl(var(--foreground) / 0.2))">
          <svg viewBox="0 0 24 24" width="28" height="28" fill="hsl(var(--primary))" stroke="white" stroke-width="1.5">
            <path d="M12 2L2.5 21.5 12 17.5 21.5 21.5z"/>
          </svg>
          <div style="position:absolute;top:-4px;left:50%;transform:translateX(-50%);width:8px;height:8px;background:hsl(var(--primary));border-radius:50%;border:2px solid white;box-shadow:0 0 0 3px hsl(var(--primary) / 0.3);animation:pulse-dot 2s ease-in-out infinite;"></div>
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

    if (!navigator.geolocation) {
      toast({
        variant: "destructive",
        title: "Geolocation Error",
        description: "Your browser does not support geolocation."
      });
      return;
    }

    if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      toast({
        variant: "destructive",
        title: "Geolocation Error",
        description: "Geolocation requires HTTPS (except on localhost)."
      });
      return;
    }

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
        let description = "Could not get your location.";
        if (error.code === error.PERMISSION_DENIED) {
          description = "Geolocation permission denied. Please enable location permissions.";
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          description = "Location information unavailable.";
        } else if (error.code === error.TIMEOUT) {
          description = "Timeout expired getting location.";
        }
        toast({
            variant: "destructive",
            title: "Geolocation Error",
            description: description
        });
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
        <style>{`
          @keyframes mapPinBounce {
            0% { transform: scale(0.3) translateY(20px); opacity: 0; }
            50% { transform: scale(1.1) translateY(-4px); opacity: 1; }
            70% { transform: scale(0.95) translateY(2px); }
            100% { transform: scale(1) translateY(0); opacity: 1; }
          }
          .leaflet-popup-content-wrapper {
            border-radius: 12px !important;
            box-shadow: 0 4px 20px hsl(var(--foreground) / 0.1) !important;
          }
          .dark .leaflet-popup-content-wrapper {
            background: hsl(var(--card)) !important;
            color: hsl(var(--card-foreground)) !important;
          }
          .dark .leaflet-popup-tip {
            background: hsl(var(--card)) !important;
          }
          .leaflet-control-layers {
            border-radius: 10px !important;
            border: 1px solid hsl(var(--border) / 0.5) !important;
            backdrop-filter: blur(8px) !important;
            background: hsl(var(--card) / 0.8) !important;
          }
          .leaflet-control-zoom {
            border-radius: 10px !important;
            border: 1px solid hsl(var(--border) / 0.5) !important;
            backdrop-filter: blur(8px) !important;
            background: hsl(var(--card) / 0.8) !important;
          }
          .leaflet-control-zoom a {
            border-radius: 10px !important;
            background: transparent !important;
            color: hsl(var(--foreground)) !important;
            border-bottom: 1px solid hsl(var(--border) / 0.5) !important;
          }
          .dark .leaflet-control-zoom a {
            color: hsl(var(--foreground)) !important;
          }
        `}</style>
        <div ref={mapRef} className="w-full h-full" />
        
        {!currentStepId && (
            <>
              {!isPanelOpen && setIsPanelOpen && (
                <Button
                    size="icon"
                    onClick={() => setIsPanelOpen && setIsPanelOpen(true)}
                    className={cn(
                        "absolute bottom-24 left-3 bg-background/80 text-foreground hover:bg-background backdrop-blur-sm z-[1000] shadow-lg shadow-foreground/5 rounded-xl border border-border/50",
                    )}
                    aria-label="Open Panel"
                >
                    <PanelLeftOpen />
                </Button>
              )}

                <div className="absolute bottom-20 left-3 z-[1000]">
                  <div className="backdrop-blur-md bg-background/70 rounded-xl p-1.5 shadow-sm shadow-foreground/5 border border-border/50">
                    <div className="flex justify-center mb-0.5">
                      <Button size="icon" onClick={() => handlePan('up')} variant="ghost" className={cn("hover:bg-muted/60 rounded-lg", isMobile ? "w-10 h-10" : "w-8 h-8")} aria-label="Pan Up"><ArrowUp className={cn(isMobile ? "h-5 w-5" : "h-3.5 w-3.5")}/></Button>
                    </div>
                    <div className="flex gap-1.5 justify-center">
                      <Button size="icon" onClick={() => handlePan('left')} variant="ghost" className={cn("hover:bg-muted/60 rounded-lg", isMobile ? "w-10 h-10" : "w-8 h-8")} aria-label="Pan Left"><ArrowLeft className={cn(isMobile ? "h-5 w-5" : "h-3.5 w-3.5")}/></Button>
                      <Button size="icon" onClick={() => handlePan('down')} variant="ghost" className={cn("hover:bg-muted/60 rounded-lg", isMobile ? "w-10 h-10" : "w-8 h-8")} aria-label="Pan Down"><ArrowDown className={cn(isMobile ? "h-5 w-5" : "h-3.5 w-3.5")}/></Button>
                      <Button size="icon" onClick={() => handlePan('right')} variant="ghost" className={cn("hover:bg-muted/60 rounded-lg", isMobile ? "w-10 h-10" : "w-8 h-8")} aria-label="Pan Right"><ArrowRight className={cn(isMobile ? "h-5 w-5" : "h-3.5 w-3.5")}/></Button>
                    </div>
                  </div>
                </div>

        {navigator.geolocation && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') && (
                 <Button
                     size="icon"
                     onClick={handleGeolocate}
                     className={cn(
                         "absolute bottom-4 right-4 bg-background/80 text-foreground hover:bg-background backdrop-blur-sm z-[1000] rounded-xl border border-border/50 shadow-lg shadow-foreground/5",
                         "hover:scale-105 active:scale-95 transition-transform duration-150",
                         isMobile && "bottom-20 w-12 h-12"
                     )}
                     aria-label="Geolocate"
                 >
                     <Crosshair className={cn("h-5 w-5", isMobile && "h-6 w-6")} />
                 </Button>
                 )}
            </>
        )}
    </div>
  )
}
