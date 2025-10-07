export type Point = {
  lat: number;
  lng: number;
};

export type RouteData = {
  start: Point;
  end: Point;
  bounds: {
    northeast: Point;
    southwest: Point;
  };
  route: string; // Encoded polyline
  distance: number; // in meters
  landmarks: string[];
};
