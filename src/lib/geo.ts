
import type { Point } from "./types";

/**
 * Calculates the distance between two points on Earth using the Haversine formula.
 * @param p1 - The first point with latitude and longitude.
 * @param p2 - The second point with latitude and longitude.
 * @returns The distance between the two points in meters.
 */
export function haversineDistance(p1: Point, p2: Point): number {
  const R = 6371e3; // Earth's radius in meters
  const lat1Rad = toRadians(p1.lat);
  const lat2Rad = toRadians(p2.lat);
  const deltaLat = toRadians(p2.lat - p1.lat);
  const deltaLon = toRadians(p2.lng - p1.lng);

  const a =
    Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(lat1Rad) * Math.cos(lat2Rad) *
    Math.sin(deltaLon / 2) * Math.sin(deltaLon / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

function toRadians(degrees: number): number {
  return degrees * (Math.PI / 180);
}

    

    