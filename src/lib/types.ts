export type Point = {
  lat: number;
  lng: number;
};

export type Step = {
  maneuver: {
    instruction: string;
  };
  distance: number;
};

export type Leg = {
  steps: Step[];
};

export type RouteInfo = {
  geometry: string; // Encoded polyline
  distance: number; // in meters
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
