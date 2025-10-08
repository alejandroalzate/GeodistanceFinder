export type Point = {
  lat: number;
  lng: number;
};

export type RouteInfo = {
  geometry: string; // Encoded polyline
  distance: number; // in meters
};

export type Landmark = {
  name: string;
  description: string;
};

export type RouteData = {
  start: Point;
  end: Point;
  routes: RouteInfo[];
  landmarks: Landmark[];
};
