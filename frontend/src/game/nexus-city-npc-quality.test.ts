import { describe, expect, it } from 'vitest';
import { getNexusCityNpcQualityReport } from './nexus-city-npc-quality';

describe('Nexus City 80-resident production quality gate', () => {
  const report = getNexusCityNpcQualityReport();

  it('covers all 80 unique identities, homes, birthdays and six districts', () => {
    expect(report.residentCount).toBe(80);
    expect(report.districtCount).toBe(6);
    expect(report.uniqueHomes).toBe(80);
    expect(report.residentsWithBirthdays).toBe(80);
    expect(new Set(report.entries.map((entry) => entry.id)).size).toBe(80);
    expect(new Set(report.entries.map((entry) => entry.name)).size).toBe(80);
    expect(new Set(report.entries.map((entry) => entry.district)).size).toBe(6);
    expect(report.entries.every((entry) => entry.home.x >= 0 && entry.home.y >= 0)).toBe(true);
  });

  it('gives every resident a functioning routine across all weekdays, seasons and shared dayparts', () => {
    expect(report.residentsWithScheduleCoverage).toBe(80);
    for (const resident of report.entries) {
      expect(resident.schedulePhases.length, resident.id).toBeGreaterThanOrEqual(4);
      expect(resident.schedulePhases).toContain('sleep');
      expect(resident.schedulePhases).toContain('work');
    }
  });

  it('renders all 80 residents through the same native code-only pipeline', () => {
    expect(report.sourceArtResidents).toBe(0);
    expect(report.codeDrawnNativeResidents).toBe(80);
    expect(report.nativeIdentityRedraws).toBe(51);
    expect(report.nativeRoleRedraws).toBe(29);
    expect(report.nativeProceduralFallbacks).toBe(0);
    expect(report.unavailablePlayableSourceArt).toBe(0);
    expect(report.blockedArtIdentities).toBe(0);
    expect(report.entries.every((entry) => entry.runtimeRenderer === 'native-code')).toBe(true);
    expect(report.sourceArtResidents + report.nativeIdentityRedraws + report.nativeRoleRedraws + report.nativeProceduralFallbacks).toBe(80);
  });

  it('keeps Aster, Orbit and Postmark as native code-drawn residents without imported rigs', () => {
    for (const id of ['npc_aster', 'npc_orbit', 'npc_postmark']) {
      const resident = report.entries.find((entry) => entry.id === id);
      expect(resident, id).toBeDefined();
      expect(resident?.runtimeRenderer).toBe('native-code');
      expect(resident?.artReadiness).toBe('native-identity-redraw');
    }
  });

  it('keeps known source-sheet review flags visible instead of treating candidates as approved art', () => {
    expect(report.entries.find((entry) => entry.id === 'npc_aster')?.reviewFlags).toContain('source-frame-completeness');
    expect(report.entries.find((entry) => entry.id === 'npc_postmark')?.reviewFlags).toContain('source-frame-completeness');
    expect(report.entries.find((entry) => entry.id === 'npc_orbit')?.reviewFlags).toContain('source-identity-mapping');
    expect(report.entries.find((entry) => entry.id === 'npc_bram')?.reviewFlags).toContain('owner-visual-review');
    expect(report.entries.find((entry) => entry.id === 'npc_kiwi')?.reviewFlags).toContain('provisional-source-pairing');
    expect(report.entries.find((entry) => entry.id === 'npc_comet')?.reviewFlags).toContain('runtime-source-owner-signoff');
  });
});
