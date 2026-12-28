import { describe, expect, it } from 'vitest';
import { createDefaultWorldseedGardenSave, createWorldseedGarden, crossbreedWorldseed, getWorldseedGrowthStage, isValidWorldseedGardenSave, parseWorldseedGardenSave, plantWorldseed, serializeWorldseedGardenSave, waterWorldseed, WORLDSEED_PLOT_IDS } from './nexus-worldseed';
describe('Worldseed Garden', () => {
  it('creates bounded stable plots and plants species only in their season', () => {
    const state = createWorldseedGarden(['plot-a', 'plot-b']);
    const planted = plantWorldseed(state, 'plot-a', 'lumen-petal', '2027-03-20T08:00:00Z', 'spring');
    expect(planted.plots['plot-a']?.speciesId).toBe('lumen-petal');
    expect(() => plantWorldseed(state, 'plot-a', 'moon-bloom', '2027-03-20T08:00:00Z', 'spring')).toThrow();
  });
  it('unlocks seasonal starter seeds but keeps hybrid species behind crossbreeding', () => {
    const state = createWorldseedGarden(['plot-a']);
    expect(state.unlockedSpecies).toEqual([
      'lumen-petal', 'moon-bloom', 'resonance-vine', 'stardust-orchid', 'glass-daisy'
    ]);
    expect(state.unlockedSpecies).not.toContain('aurora-bloom');
    expect(state.unlockedSpecies).not.toContain('echo-orchid');
  });
  it('tracks growth and validates monotonic watering', () => {
    let state = createWorldseedGarden(['plot-a']);
    state = plantWorldseed(state, 'plot-a', 'lumen-petal', '2027-03-20T08:00:00Z', 'spring');
    expect(getWorldseedGrowthStage(state.plots['plot-a']!, '2027-03-20T10:00:00Z')).toBe('sprout');
    state = waterWorldseed(state, 'plot-a', '2027-03-20T10:00:00Z');
    expect(state.plots['plot-a']?.lastWateredAt).toBe('2027-03-20T10:00:00Z');
    expect(() => waterWorldseed(state, 'plot-a', '2027-03-20T09:00:00Z')).toThrow();
  });
  it('supports hybrid recipes without overwriting the parent plots', () => {
    let state = createWorldseedGarden(['plot-a', 'plot-b', 'plot-c']);
    state = { ...state, unlockedSpecies: ['lumen-petal', 'moon-bloom'] };
    const hybrid = crossbreedWorldseed(state, 'plot-c', 'lumen-petal', 'moon-bloom', '2027-03-20T12:00:00Z');
    expect(hybrid.plots['plot-c']?.speciesId).toBe('aurora-bloom');
    expect(getWorldseedGrowthStage(hybrid.plots['plot-c']!, '2027-03-20T13:00:00Z')).toBe('seed');
    expect(hybrid.plots['plot-a']).toEqual(state.plots['plot-a']);
  });
  it('round-trips a bounded portable garden journal and planted plots', () => {
    const initial = createDefaultWorldseedGardenSave();
    const garden = {
      ...initial,
      garden: plantWorldseed(initial.garden, WORLDSEED_PLOT_IDS[0], 'lumen-petal', '2027-03-20T08:00:00.000Z', 'spring'),
      journal: [{ speciesId: 'glass-daisy', harvestedAt: '2027-03-20T09:00:00.000Z', count: 2 }]
    };
    const parsed = parseWorldseedGardenSave(serializeWorldseedGardenSave(garden));
    expect(parsed).toEqual(garden);
    expect(isValidWorldseedGardenSave(parsed)).toBe(true);
  });
  it('rejects unknown plots, invalid hybrid ancestry and oversized journals', () => {
    const initial = createDefaultWorldseedGardenSave();
    const extraPlot = {
      ...initial,
      garden: { ...initial.garden, plots: { ...initial.garden.plots, injected: { id: 'injected' } } }
    };
    expect(isValidWorldseedGardenSave(extraPlot)).toBe(false);
    const wrongHybrid = {
      ...initial,
      garden: {
        ...initial.garden,
        plots: {
          ...initial.garden.plots,
          [WORLDSEED_PLOT_IDS[0]]: {
            id: WORLDSEED_PLOT_IDS[0], speciesId: 'aurora-bloom',
            plantedAt: '2027-03-20T08:00:00.000Z',
            lastWateredAt: '2027-03-20T08:00:00.000Z',
            growthMinutesAccrued: 0,
            hybridParents: ['lumen-petal', 'glass-daisy']
          }
        }
      }
    };
    expect(isValidWorldseedGardenSave(wrongHybrid)).toBe(false);
    const oversized = { ...initial, journal: Array.from({ length: 129 }, () => ({ speciesId: 'glass-daisy', harvestedAt: '2027-03-20T09:00:00.000Z', count: 1 })) };
    expect(isValidWorldseedGardenSave(oversized)).toBe(false);
    expect(() => parseWorldseedGardenSave('{broken')).toThrow();
  });
  it('rejects duplicate/oversized plot definitions', () => {
    expect(() => createWorldseedGarden([])).toThrow();
    expect(() => createWorldseedGarden(['same', 'same'])).toThrow();
    expect(() => createWorldseedGarden(Array.from({ length: 65 }, (_, i) => 'plot-' + i))).toThrow();
  });
});
