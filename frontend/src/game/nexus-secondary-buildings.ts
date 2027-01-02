import { NEXUS_CITY_FRONTAGES } from '../core/nexus-city-frontages';

/** Names for the existing street-front buildings. Their IDs and positions are
 *  retained so the same buildings remain recognizable across sessions. */
const FRONTAGE_NAMES: Readonly<Record<string, string>> = Object.freeze({
  'meadow-townhouse-row-01': 'Meadow Lane Cottage',
  'meadow-townhouse-row-02': 'Meadow Terrace House',
  'market-workshop-row-01': 'Market Court Hall',
  'market-workshop-row-02': 'Bakery Lane Shop',
  'observatory-rowhouse-01': 'Skywatch Pavilion',
  'observatory-rowhouse-02': 'Meridian Annex',
  'riverside-inn-row-01': 'Willowbank Guest House',
  'riverside-inn-row-02': 'Harbour Guest House',
  'forest-cabin-row-01': 'Pine Trail Cabin',
  'forest-cabin-row-02': 'Fern Trail Cabin',
  'atrium-arcade-north-west': 'Northwest Craft Hall',
  'atrium-arcade-north-east': 'Northeast Market Hall',
  'atrium-arcade-south-west': 'Southwest Garden Cottage',
  'atrium-arcade-east-walk': 'East Walk Glasshouse',
  'meadow-townhouse-row-03': 'Meadow Corner Cottage',
  'meadow-townhouse-row-04': 'Meadow Lane Rowhouse',
  'meadow-townhouse-row-05': 'Meadow Orchard Cottage',
  'meadow-townhouse-row-06': 'Meadow Garden Cottage',
  'market-shopfront-row-03': 'North Market Hall',
  'market-shopfront-row-04': 'West Clockwork Shop',
  'market-shopfront-row-05': 'Market Corner Bakery',
  'market-shopfront-row-06': 'Market Craft Workshop',
  'market-shopfront-row-07': 'East Market Bakery',
  'market-shopfront-row-08': 'South Market Bakery',
  'market-shopfront-row-09': 'Market Arcade Hall',
  'market-shopfront-row-10': 'South Clockwork Shop',
  'atrium-arcade-west-south': 'West Walk Cottage',
  'atrium-arcade-east-north': 'East Walk Cottage',
  'atrium-arcade-north-west-row-02': 'Northwest Walk Cottage',
  'observatory-rowhouse-03': 'Skywatch Observatory Annex',
  'observatory-rowhouse-04': 'Meridian Clock Annex',
  'observatory-rowhouse-05': 'Moon Archive Annex',
  'riverside-inn-row-03': 'Riverside Cottage',
  'riverside-inn-row-04': 'Willowbank Cottage',
  'forest-cabin-row-03': 'Woodland Herb Cabin',
  'forest-cabin-row-04': 'Pine Grove Herb Cabin',
  'forest-cabin-row-05': 'Whispering Pine Cabin',
  'forest-cabin-row-06': 'Forest Crossing Cabin'
});

export interface NexusSecondaryBuilding {
  readonly id: string;
  readonly templateId: string;
  readonly title: string;
  readonly x: number;
  readonly y: number;
}

export const NEXUS_SECONDARY_BUILDINGS: readonly NexusSecondaryBuilding[] = Object.freeze(
  NEXUS_CITY_FRONTAGES.flatMap(front => {
    const title = FRONTAGE_NAMES[front.id];
    return title ? [{ id: front.id, templateId: front.buildingId, title, x: front.x, y: front.y }] : [];
  })
);
const byId = new Map(NEXUS_SECONDARY_BUILDINGS.map(building => [building.id, building]));

export function getNexusSecondaryBuilding(id: string): NexusSecondaryBuilding | undefined {
  return byId.get(id);
}
