/**
 * Shared street sections for the city. Each section is an axis-aligned
 * pedestrian street on the logical grid. The street builder clips sections
 * against buildings, waterways and protected homestead lots.
 */
export interface NexusStreetSection {
  from: readonly [number, number];
  to: readonly [number, number];
  sidewalk: boolean;
}

export const NEXUS_STREET_SECTIONS: readonly NexusStreetSection[] = [
  // Meadow Homes: residential lanes and the homestead approach.
  { from: [5, 15], to: [34, 15], sidewalk: true },
  { from: [5, 27], to: [34, 27], sidewalk: true },
  { from: [12, 10], to: [12, 37], sidewalk: true },
  { from: [31, 10], to: [31, 37], sidewalk: true },
  { from: [5, 38], to: [33, 38], sidewalk: false },
  // Market Street: cross streets and shop lanes.
  { from: [40, 16], to: [79, 16], sidewalk: true },
  { from: [40, 24], to: [79, 24], sidewalk: true },
  { from: [53, 9], to: [53, 34], sidewalk: true },
  { from: [67, 9], to: [67, 34], sidewalk: true },
  // Observatory Hill: a ring around the observatory garden.
  { from: [93, 10], to: [107, 10], sidewalk: true },
  { from: [93, 30], to: [107, 30], sidewalk: true },
  { from: [93, 10], to: [93, 30], sidewalk: true },
  { from: [107, 10], to: [107, 30], sidewalk: true },
  { from: [85, 43], to: [115, 43], sidewalk: false },
  // Heartroot: a pedestrian perimeter and community approaches.
  { from: [45, 48], to: [75, 48], sidewalk: true },
  { from: [45, 72], to: [75, 72], sidewalk: true },
  { from: [45, 48], to: [45, 72], sidewalk: true },
  { from: [75, 48], to: [75, 72], sidewalk: true },
  // Riverside: paths terminate at the creek and use the existing bridges.
  { from: [6, 86], to: [34, 86], sidewalk: false },
  { from: [16, 86], to: [16, 112], sidewalk: false },
  { from: [22, 104], to: [48, 104], sidewalk: true },
  { from: [24, 115], to: [46, 115], sidewalk: true },
  // Whispering Woods: a clearing loop with short cabin approaches.
  { from: [90, 84], to: [110, 84], sidewalk: false },
  { from: [91, 106], to: [109, 106], sidewalk: false },
  { from: [91, 84], to: [91, 106], sidewalk: false },
  { from: [109, 84], to: [109, 106], sidewalk: false },
  { from: [86, 115], to: [112, 115], sidewalk: false }
];

export function isNexusHomesteadLot(x: number, y: number): boolean {
  return [10, 24].some(cx => [42, 50].some(cy =>
    x >= cx - 3 && x < cx + 3 && y >= cy - 3 && y < cy + 3
  ));
}

/** Public courts between the street fronts. Garden and water cells are kept. */
export const NEXUS_PUBLIC_COURTS: readonly (readonly [number, number, number, number])[] = [
  [8, 17, 9, 7], [23, 17, 6, 7],       // residential garden squares
  [46, 17, 12, 6], [62, 17, 12, 6],    // market courts
  [95, 15, 10, 10],                    // observatory terrace
  [49, 53, 22, 14],                    // Heartroot civic square
  [18, 99, 13, 8], [35, 104, 10, 9],  // waterfront terraces
  [95, 96, 10, 9]                     // woodland clearing
];
