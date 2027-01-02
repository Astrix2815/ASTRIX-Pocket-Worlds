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

  it('accounts for the actual city renderer path of all 80 residents', () => {
    expect(report.sourceArtResidents).toBe(24);
    expect(report.nativeIdentityRedraws).toBe(27);
    expect(report.nativeProceduralFallbacks).toBe(29);
    expect(report.unavailablePlayableSourceArt).toBe(0);
    expect(report.blockedArtIdentities).toBe(0);
    expect(report.sourceArtResidents + report.nativeIdentityRedraws + report.nativeProceduralFallbacks).toBe(80);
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
