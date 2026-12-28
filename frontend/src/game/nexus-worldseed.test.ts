import { describe, expect, it } from 'vitest';
import { createWorldseedGarden, crossbreedWorldseed, getWorldseedGrowthStage, plantWorldseed, waterWorldseed } from './nexus-worldseed';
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
  it('rejects duplicate/oversized plot definitions', () => {
    expect(() => createWorldseedGarden([])).toThrow();
    expect(() => createWorldseedGarden(['same', 'same'])).toThrow();
    expect(() => createWorldseedGarden(Array.from({ length: 65 }, (_, i) => 'plot-' + i))).toThrow();
  });
});
