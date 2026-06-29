export type Point = {
  lat: number;
  lng: number;
};

export type Maneuver = {
  bearing_after: number;
  bearing_before: number;
  location: [number, number];
  type: string;
  modifier?: string;
  instruction: string;
};

export type Step = {
  id?: string;
  geometry: string;
  maneuver: Maneuver;
  mode: string;
  driving_side: string;
  name: string;
  intersections: any[];
  weight: number;
  duration: number;
  distance: number;
};

export type Leg = {
  steps: Step[];
  summary: string;
  weight: number;
  duration: number;
  distance: number;
};

export type RouteInfo = {
  geometry: string; // Encoded polyline
  legs: Leg[];
  weight_name: string;
  weight: number;
  duration: number;
  distance: number;
};

export type Landmark = {
  name: string;
  description: string;
  lat: number;
  lng: number;
};

export type RouteData = {
  waypoints: Point[];
  routes: RouteInfo[];
  landmarks: Landmark[];
};

export type LocationSearchResult = {
  id: number;
  name: string;
  shortName: string;
};
