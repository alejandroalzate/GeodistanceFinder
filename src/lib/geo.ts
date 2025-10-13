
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

/**
 * Finds the closest point on a polyline to a given point.
 * @param point The point to find the closest point to.
 * @param polyline An array of points representing the polyline.
 * @returns An object containing the closest point, its distance, and the index of the segment.
 */
export function findClosestPointOnPolyline(point: Point, polyline: Point[]): { point: Point, distance: number, index: number } {
    let minDistance = Infinity;
    let closestPoint: Point | null = null;
    let closestSegmentIndex = -1;

    for (let i = 0; i < polyline.length - 1; i++) {
        const p1 = polyline[i];
        const p2 = polyline[i + 1];

        const l2 = haversineDistance(p1, p2) ** 2;
        if (l2 === 0) continue;

        let t = ((point.lat - p1.lat) * (p2.lat - p1.lat) + (point.lng - p1.lng) * (p2.lng - p1.lng)) / l2;
        t = Math.max(0, Math.min(1, t));

        const projection = {
            lat: p1.lat + t * (p2.lat - p1.lat),
            lng: p1.lng + t * (p2.lng - p1.lng),
        };
        
        const distance = haversineDistance(point, projection);

        if (distance < minDistance) {
            minDistance = distance;
            closestPoint = projection;
            closestSegmentIndex = i;
        }
    }

    if (!closestPoint) {
        // Fallback for single-point polyline or other edge cases
        closestPoint = polyline[0];
        minDistance = haversineDistance(point, closestPoint);
        closestSegmentIndex = 0;
    }

    return {
        point: closestPoint,
        distance: minDistance,
        index: closestSegmentIndex,
    };
}
