
"use server";

import { z } from "zod";
import { suggestNearbyLandmarks } from "@/ai/flows/suggest-nearby-landmarks";
import type { RouteData, RouteInfo, Point, Leg, Step, LocationSearchResult } from "@/lib/types";

const formSchema = z.object({
  stops: z.array(z.object({ value: z.string().min(2) })),
  units: z.enum(["km", "miles"]),
  vehicle: z.enum(["driving", "bike", "foot", "motorcycle"]),
});

type ActionResponse = {
  data?: RouteData;
  error?: string;
};

type OptimizeResponse = {
  data?: string[];
  error?: string;
}

// Using OpenStreetMap's Nominatim for geocoding
const GEOCODE_API_URL = "https://nominatim.openstreetmap.org/search";
const REVERSE_GEOCODE_API_URL = "https://nominatim.openstreetmap.org/reverse";
// Using OSRM for routing
const DIRECTIONS_API_URL = "https://router.project-osrm.org/route/v1/";
const TRIP_API_URL = "https://router.project-osrm.org/trip/v1/";

const nominatimHeaders = {
  "User-Agent": "GeoDistanceFinder/1.0 (info@geodistancefinder.com)"
};

export async function geocodeCity(city: string): Promise<any> {
  const response = await fetch(
    `${GEOCODE_API_URL}?q=${encodeURIComponent(city)}&format=json&limit=1`,
    { headers: nominatimHeaders }
  );
  if (!response.ok) {
    throw new Error(`Geocoding API request failed for ${city}.`);
  }
  const data = await response.json();
  if (data.length === 0) {
    throw new Error(`Could not find coordinates for ${city}. Please be more specific.`);
  }
  return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
}

export async function searchLocations(query: string): Promise<LocationSearchResult[]> {
  if (query.length < 3) return [];

  try {
    const response = await fetch(
      `${GEOCODE_API_URL}?q=${encodeURIComponent(query)}&format=json&limit=5&addressdetails=1`,
      { headers: nominatimHeaders }
    );
    if (!response.ok) {
      console.error("Location search API request failed with status:", response.status);
      return [];
    }
    const data = await response.json();
    return data.map((item: any) => ({
      id: item.osm_id,
      name: item.display_name,
    }));
  } catch (error) {
    console.error("Error searching locations:", error);
    return [];
  }
}


export async function reverseGeocode(coords: Point): Promise<{ name?: string, error?: string }> {
  try {
    const response = await fetch(
      `${REVERSE_GEOCODE_API_URL}?lat=${coords.lat}&lon=${coords.lng}&format=json`,
      { headers: nominatimHeaders }
    );
    if (!response.ok) {
      return { error: 'Reverse geocoding failed.' };
    }
    const data = await response.json();
    
    // Construct a readable name from the address components
    const address = data.address;
    const name = data.display_name;

    if (!name) {
      return { error: 'Could not determine location name.' };
    }
    
    return { name };

  } catch (error) {
    if (error instanceof Error) {
        return { error: error.message };
    }
    return { error: 'An unknown error occurred during reverse geocoding.' };
  }
}

async function fetchWithRetry(url: string, options: RequestInit, retries = 3, backoff = 1000): Promise<Response> {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url, options);
      if (response.ok) {
        return response;
      }
      if (response.status >= 500) { // Retry on server errors
        throw new Error(`Server error: ${response.status}`);
      }
      // Don't retry on client errors (4xx)
      return response; 
    } catch (error) {
      if (i === retries - 1) throw error;
      await new Promise(res => setTimeout(res, backoff * (2 ** i)));
    }
  }
  throw new Error("Failed to fetch after multiple retries.");
}


async function fetchRouteFromOSRM(profile: string, coordinates: string) {
  const queryParams = new URLSearchParams({
    overview: 'full',
    geometries: 'polyline',
    alternatives: '3',
    steps: 'true',
  });

  const directionsUrl = `${DIRECTIONS_API_URL}${profile}/${coordinates}?${queryParams.toString()}`;
  const response = await fetchWithRetry(directionsUrl, {});

  if (!response.ok) {
      const errorText = await response.text();
      console.error("OSRM API Error:", errorText);
      throw new Error(`Could not get route from API. Status: ${response.status}`);
  }
  return response.json();
}

export async function optimizeRoute(
  stops: string[],
): Promise<OptimizeResponse> {
  try {
    const locations = await Promise.all(
      stops.map(stop => geocodeCity(stop))
    );
    const coordinates = locations.map(loc => `${loc.lng},${loc.lat}`).join(';');
    
    const optimizeUrl = `${TRIP_API_URL}driving/${coordinates}?roundtrip=false&source=first&destination=last`;
    
    const response = await fetchWithRetry(optimizeUrl, {});
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Route optimization API failed. ${errorText}`);
    }

    const data = await response.json();
    if (data.code !== 'Ok' || !data.waypoints) {
      throw new Error(data.message || 'Failed to optimize route.');
    }
    
    const originalStops = [...stops];
    const optimizedStops = data.waypoints.map((waypoint: any) => originalStops[waypoint.waypoint_index]);

    return { data: optimizedStops };

  } catch (err) {
    if (err instanceof Error) {
      return { error: err.message };
    }
    return { error: "An unknown error occurred during route optimization." };
  }
}


export async function getRouteAndLandmarks(
  values: z.infer<typeof formSchema>,
  locale: string
): Promise<ActionResponse> {
  try {
    const locations = await Promise.all(
      values.stops.map(stop => geocodeCity(stop.value))
    );
    
    const coordinates = locations.map(loc => `${loc.lng},${loc.lat}`).join(';');
    const profile = values.vehicle === 'motorcycle' ? 'driving' : values.vehicle;

    const directionsData = await fetchRouteFromOSRM(profile, coordinates);

    if (directionsData.code !== "Ok" || directionsData.routes.length === 0) {
      return { error: directionsData.message || "Could not find a route between the specified cities." };
    }
    
    let suggestedLandmarks = [];
    try {
      const landmarkData = await suggestNearbyLandmarks({
        city1: values.stops[0].value,
        city2: values.stops[values.stops.length - 1].value,
        language: locale,
      });
      suggestedLandmarks = landmarkData.landmarks || [];
    } catch (e) {
      console.warn("AI landmark suggestion failed, but continuing with route calculation:", e);
      // We will proceed without suggested landmarks if the AI call fails.
    }


    const data: RouteData = {
      waypoints: directionsData.waypoints.map((waypoint: any) => ({ lat: waypoint.location[1], lng: waypoint.location[0] })),
      routes: directionsData.routes,
      landmarks: suggestedLandmarks,
    };

    return { data };
  } catch (err) {
    if (err instanceof Error) {
      return { error: err.message };
    }
    return { error: "An unknown error occurred during route calculation." };
  }
}
