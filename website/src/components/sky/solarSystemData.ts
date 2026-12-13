import {
  degreesToRadians,
  planetHeliocentricAlignment,
  planetHeliocentricPosition,
  type HeliocentricAlignment,
} from "@openwaters/almanac";

export const SOLAR_PLANETS = [
  // Even spacing keeps the inner planets readable on a phone.
  { id: "mercury", name: "Mercury", label: "Me", color: "#c4c8d0", radius: 45 },
  { id: "venus", name: "Venus", label: "V", color: "#f3d68a", radius: 80 },
  { id: "earth", name: "Earth", label: "E", color: "#87c9ed", radius: 115 },
  { id: "mars", name: "Mars", label: "Ma", color: "#ff947d", radius: 150 },
  { id: "jupiter", name: "Jupiter", label: "J", color: "#e5b88e", radius: 190 },
  { id: "saturn", name: "Saturn", label: "S", color: "#b8a7ef", radius: 230 },
  { id: "uranus", name: "Uranus", label: "U", color: "#8fd9d2", radius: 270 },
  { id: "neptune", name: "Neptune", label: "N", color: "#7f9cf5", radius: 305 },
] as const;

const all = SOLAR_PLANETS.map((p) => p.id);
// Smallest spreads sampled at 00:00 UTC each day from Jan 1, 2026 through Jan 1, 2056.
export const SOLAR_GROUPS = [
  { label: "All eight", time: Date.UTC(2036, 0, 12), planets: all },
  {
    label: "Inner four",
    time: Date.UTC(2037, 11, 8),
    planets: all.slice(0, 4),
  },
] as const;

function orbitPoint(radius: number, longitudeDeg: number) {
  const angle = degreesToRadians(longitudeDeg);
  return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
}

export function alignmentSector(arc: HeliocentricAlignment) {
  const radius = 325;
  const start = orbitPoint(radius, arc.startLongitudeDeg);
  const end = orbitPoint(radius, arc.endLongitudeDeg);
  // SVG y increases downward, so increasing longitude uses a counterclockwise sweep.
  const ray = `M 0 0 L ${start.x} ${-start.y}`;
  if (arc.spreadDeg === 0) return ray;
  return `${ray} A ${radius} ${radius} 0 ${arc.spreadDeg > 180 ? 1 : 0} 0 ${end.x} ${-end.y} Z`;
}

export function solarSystemPositions(time: Date) {
  return SOLAR_PLANETS.map((planet) => {
    const p = planetHeliocentricPosition(planet.id, time);
    // A one-planet arc gives the marker's longitude in the exact frame of the sector.
    const { startLongitudeDeg } = planetHeliocentricAlignment(
      [planet.id],
      time,
    );
    return {
      ...planet,
      ...orbitPoint(planet.radius, startLongitudeDeg),
      distanceAu: Math.hypot(p.xAu, p.yAu, p.zAu),
    };
  });
}
