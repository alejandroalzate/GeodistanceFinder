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

const GEOCODE_API_URL = "https://maps.googleapis.com/maps/api/geocode/json";
const DIRECTIONS_API_URL = "https://maps.googleapis.com/maps/api/directions/json";

async function geocodeCity(city: string, apiKey: string): Promise<Point> {
  const response = await fetch(
    `${GEOCODE_API_URL}?address=${encodeURIComponent(city)}&key=${apiKey}`
  );
  const data = await response.json();
  if (data.status !== "OK" || data.results.length === 0) {
    throw new Error(`Could not find coordinates for ${city}. Please be more specific.`);
  }
  return data.results[0].geometry.location;
}

export async function getRouteAndLandmarks(
  values: z.infer<typeof formSchema>
): Promise<ActionResponse> {
  try {
    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (!apiKey) {
      return { error: "API key is not configured on the server." };
    }

    const [startLocation, endLocation, landmarkData] = await Promise.all([
      geocodeCity(values.city1, apiKey),
      geocodeCity(values.city2, apiKey),
      suggestNearbyLandmarks({ city1: values.city1, city2: values.city2 }),
    ]);

    const directionsResponse = await fetch(
      `${DIRECTIONS_API_URL}?origin=${startLocation.lat},${startLocation.lng}&destination=${endLocation.lat},${endLocation.lng}&key=${apiKey}`
    );
    const directionsData = await directionsResponse.json();

    if (directionsData.status !== "OK" || directionsData.routes.length === 0) {
      return { error: "Could not find a route between the specified cities." };
    }

    const route = directionsData.routes[0];
    
    const data: RouteData = {
      start: startLocation,
      end: endLocation,
      bounds: {
        northeast: route.bounds.northeast,
        southwest: route.bounds.southwest,
      },
      route: route.overview_polyline.points,
      distance: route.legs[0].distance.value, // distance in meters
      landmarks: landmarkData.pointsOfInterest || [],
    };

    return { data };
  } catch (err) {
    if (err instanceof Error) {
      return { error: err.message };
    }
    return { error: "An unknown error occurred." };
  }
}
