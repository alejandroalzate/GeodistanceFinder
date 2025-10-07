"use server";

import { z } from "zod";
import { suggestNearbyLandmarks } from "@/ai/flows/suggest-nearby-landmarks";
import type { RouteData, Point } from "@/lib/types";

const formSchema = z.object({
  city1: z.string().min(2),
  city2: z.string().min(2),
  units: z.enum(["km", "miles"]),
});

type ActionResponse = {
  data?: RouteData;
  error?: string;
};

// Using OpenStreetMap's Nominatim for geocoding
const GEOCODE_API_URL = "https://nominatim.openstreetmap.org/search";
// Using OSRM for routing
const DIRECTIONS_API_URL = "https://router.project-osrm.org/route/v1/driving/";

async function geocodeCity(city: string): Promise<Point> {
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

export async function getRouteAndLandmarks(
  values: z.infer<typeof formSchema>
): Promise<ActionResponse> {
  try {
    const [startLocation, endLocation, landmarkData] = await Promise.all([
      geocodeCity(values.city1),
      geocodeCity(values.city2),
      suggestNearbyLandmarks({ city1: values.city1, city2: values.city2 }),
    ]);

    const coordinates = `${startLocation.lng},${startLocation.lat};${endLocation.lng},${endLocation.lat}`;
    const directionsResponse = await fetch(
      `${DIRECTIONS_API_URL}${coordinates}?overview=full&geometries=polyline`
    );
     if (!directionsResponse.ok) {
        const errorText = await directionsResponse.text();
        console.error("OSRM API Error:", errorText);
        return { error: `Could not get route from API. Status: ${directionsResponse.status}` };
    }
    const directionsData = await directionsResponse.json();

    if (directionsData.code !== "Ok" || directionsData.routes.length === 0) {
      return { error: directionsData.message || "Could not find a route between the specified cities." };
    }

    const route = directionsData.routes[0];
    const routeLeg = route.legs[0];

    const data: RouteData = {
      start: startLocation,
      end: endLocation,
      bounds: {
        northeast: { lat: 0, lng: 0 }, // OSRM doesn't provide bounds, will be calculated on client
        southwest: { lat: 0, lng: 0 },
      },
      route: route.geometry, // OSRM provides encoded polyline
      distance: routeLeg.distance, // distance in meters
      landmarks: landmarkData.pointsOfInterest || [],
    };

    return { data };
  } catch (err) {
    if (err instanceof Error) {
      return { error: err.message };
    }
    return { error: "An unknown error occurred during route calculation." };
  }
}
