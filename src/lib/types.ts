export type Point = {
  lat: number;
  lng: number;
};

export type Step = {
  maneuver: {
    instruction: string;
  };
  distance: number;
  duration: number; // in seconds
};

export type Leg = {
  steps: Step[];
};

export type RouteInfo = {
  geometry: string; // Encoded polyline
  distance: number; // in meters
  duration: number; // in seconds
  legs: Leg[];
};

export type Landmark = {
  name: string;
  description: string;
};

export type RouteData = {
  waypoints: Point[];
  routes: RouteInfo[];
  landmarks: Landmark[];
};

export type LocationSearchResult = {
  id: number;
  name: string;
};
