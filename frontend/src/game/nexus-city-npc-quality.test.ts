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

  it('gives every resident a functioning daily routine across the sampled dayparts', () => {
    expect(report.residentsWithScheduleCoverage).toBe(80);
    for (const resident of report.entries) {
      expect(resident.schedulePhases.length, resident.id).toBeGreaterThanOrEqual(4);
      expect(resident.schedulePhases).toContain('sleep');
      expect(resident.schedulePhases).toContain('work');
    }
  });

  it('keeps source-art exceptions visible through native identity fallbacks and reports them honestly', () => {
    expect(report.nativeIdentityFallbacks).toBeGreaterThanOrEqual(3);
    expect(report.blockedArtIdentities).toBe(0);
    expect(report.reviewedSourceRigs + report.nativeIdentityFallbacks).toBe(80);
    const fallbackIds = report.entries.filter((entry) => entry.artReadiness === 'native-identity-fallback').map((entry) => entry.id);
    expect(fallbackIds).toEqual(expect.arrayContaining(['npc_aster', 'npc_orbit', 'npc_postmark']));
    expect(report.entries.find((entry) => entry.id === 'npc_aster')?.reviewFlags).toContain('source-frame-completeness');
    expect(report.entries.find((entry) => entry.id === 'npc_postmark')?.reviewFlags).toContain('source-frame-completeness');
    expect(report.entries.find((entry) => entry.id === 'npc_orbit')?.reviewFlags).toContain('source-identity-mapping');
  });
});
