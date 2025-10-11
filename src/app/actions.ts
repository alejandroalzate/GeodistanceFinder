
"use server";

import { z } from "zod";
import { suggestNearbyLandmarks } from "@/ai/flows/suggest-nearby-landmarks";
import type { RouteData, RouteInfo, Point, Leg, Step, LocationSearchResult } from "@/lib/types";

const formSchema = z.object({
  stops: z.array(z.object({ value: z.string().min(2) })),
  units: z.enum(["km", "miles"]),
  vehicle: z.enum(["driving", "bike", "foot", "motorcycle"]),
  excludeHighways: z.boolean(),
  excludeTolls: z.boolean(),
  excludeUnpaved: z.boolean(),
});

type ActionResponse = {
  data?: RouteData;
  error?: string;
};

// Using OpenStreetMap's Nominatim for geocoding
const GEOCODE_API_URL = "https://nominatim.openstreetmap.org/search";
const REVERSE_GEOCODE_API_URL = "https://nominatim.openstreetmap.org/reverse";
// Using OSRM for routing
const DIRECTIONS_API_URL = "https://router.project-osrm.org/route/v1/";

async function geocodeCity(city: string): Promise<any> {
  const response = await fetch(
    `${GEOCODE_API_URL}?q=${encodeURIComponent(city)}&format=json&limit=1`,
    { headers: { "User-Agent": "GeoDistanceFinder/1.0" } }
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
      { headers: { "User-Agent": "GeoDistanceFinder/1.0" } }
    );
    if (!response.ok) {
      console.error("Location search API request failed.");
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
      { headers: { "User-Agent": "GeoDistanceFinder/1.0" } }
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

export async function getRouteAndLandmarks(
  values: z.infer<typeof formSchema>,
  locale: string
): Promise<ActionResponse> {
  try {
    const locations = await Promise.all(
      values.stops.map(stop => geocodeCity(stop.value))
    );

    const landmarkData = await suggestNearbyLandmarks({
      city1: values.stops[0].value,
      city2: values.stops[values.stops.length - 1].value,
      language: locale,
    });
    
    const coordinates = locations.map(loc => `${loc.lng},${loc.lat}`).join(';');
    const profile = values.vehicle === 'motorcycle' ? 'driving' : values.vehicle;
    
    const exclusions = new Set<string>();
    if (values.excludeHighways || values.vehicle === 'motorcycle') exclusions.add('motorway');
    if (values.excludeTolls) exclusions.add('toll');
    // Note: OSRM does not have a simple 'unpaved' exclusion. 
    // This is a placeholder and might not work as expected without a custom profile.
    if (values.excludeUnpaved) exclusions.add('ferry');


    const queryParams = new URLSearchParams({
      overview: 'full',
      geometries: 'polyline',
      alternatives: '3',
      steps: 'true',
    });
    
    const exclusionList = Array.from(exclusions);
    if (exclusionList.length > 0) {
      queryParams.append('exclude', exclusionList.join(','));
    }

    const directionsUrl = `${DIRECTIONS_API_URL}${profile}/${coordinates}?${queryParams.toString()}`;

    const directionsResponse = await fetch(directionsUrl);

     if (!directionsResponse.ok) {
        const errorText = await directionsResponse.text();
        console.error("OSRM API Error:", errorText);
        return { error: `Could not get route from API. Status: ${directionsResponse.status}` };
    }
    const directionsData = await directionsResponse.json();

    if (directionsData.code !== "Ok" || directionsData.routes.length === 0) {
      return { error: directionsData.message || "Could not find a route between the specified cities." };
    }

    const data: RouteData = {
      waypoints: directionsData.waypoints.map((waypoint: any) => ({ lat: waypoint.location[1], lng: waypoint.location[0] })),
      routes: directionsData.routes,
      landmarks: landmarkData.landmarks || [],
    };

    return { data };
  } catch (err) {
    if (err instanceof Error) {
      return { error: err.message };
    }
    return { error: "An unknown error occurred during route calculation." };
  }
}
