/** Resolve player-built homes to reviewed building templates without changing saved IDs. */
export type NexusEstateHouseStyle = 'cottage' | 'townhouse' | 'observatory' | 'forest-cabin' | 'garden-house';

export interface NexusEstateHouseIdentity {
  readonly style: NexusEstateHouseStyle;
  readonly plotId: 'lot-northwest' | 'lot-northeast' | 'lot-southwest' | 'lot-southeast';
  readonly templateId: string;
  readonly title: string;
}

const ESTATE_HOUSE_TEMPLATES: Readonly<Record<NexusEstateHouseStyle, { templateId: string; title: string }>> = Object.freeze({
  cottage: { templateId: 'city-building-cottage-01', title: 'Meadow Cottage' },
  townhouse: { templateId: 'city-building-townhouse-03', title: 'Meadow Rowhouse' },
  observatory: { templateId: 'city-building-observatory-09', title: 'Astral Dome Observatory' },
  'forest-cabin': { templateId: 'city-building-forest-cabin-17', title: 'Pinecrest A-Frame' },
  'garden-house': { templateId: 'city-building-garden-house-19', title: 'Sunroom Garden House' }
});

const ESTATE_HOUSE_ID = /^estate-house-(cottage|townhouse|observatory|forest-cabin|garden-house)-(lot-(?:northwest|northeast|southwest|southeast))$/;

/** Parse only the deterministic IDs emitted by the estate build action. */
export function getNexusEstateHouseIdentity(buildingId: string): NexusEstateHouseIdentity | undefined {
  const match = ESTATE_HOUSE_ID.exec(buildingId);
  if (!match) return undefined;
  const style = match[1] as NexusEstateHouseStyle;
  const plotId = match[2] as NexusEstateHouseIdentity['plotId'];
  const template = ESTATE_HOUSE_TEMPLATES[style];
  return { style, plotId, templateId: template.templateId, title: template.title };
}

export function getNexusEstateHouseTemplateId(buildingId: string): string | undefined {
  return getNexusEstateHouseIdentity(buildingId)?.templateId;
}
