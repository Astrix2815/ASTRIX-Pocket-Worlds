import { describe, expect, it } from 'vitest';
import { createWorldClockAtTownDate } from '../core/world-clock';
import { getNexusCityDailyActivityBoard } from './nexus-city-daily-board';

describe('Nexus City daily activity suggestions', () => {
  it('creates three varied suggestions with stable IDs from the UTC+7 simulated town day', () => {
    const morning = createWorldClockAtTownDate('2026-12-28', 8, 0);
    const evening = createWorldClockAtTownDate('2026-12-28', 21, 30);
    const first = getNexusCityDailyActivityBoard(morning, 'en');
    const second = getNexusCityDailyActivityBoard(evening, 'en');

    expect(first).toEqual(second);
    expect(first.townDate).toBe('2026-12-28');
    expect(first.activities).toHaveLength(3);
    expect(first.activities.map((item) => item.category).sort()).toEqual(['cozy', 'explore', 'social']);
    expect(new Set(first.activities.map((item) => item.id)).size).toBe(3);
    expect(first.rewardClaimsEnabled).toBe(false);
  });

  it('rotates suggestions across consecutive simulated town days', () => {
    const dates = Array.from({ length: 8 }, (_, index) => {
      const day = new Date(Date.UTC(2027, 0, 1 + index, 8, 0));
      return day.toISOString().slice(0, 10);
    });
    const boards = dates.map((date) =>
      getNexusCityDailyActivityBoard(createWorldClockAtTownDate(date), 'en')
    );

    for (let index = 1; index < boards.length; index += 1) {
      expect(
        boards[index]!.activities.map((item) => item.activityId)
      ).not.toEqual(boards[index - 1]!.activities.map((item) => item.activityId));
    }
  });

  it('targets a stable resident whenever the rotating social suggestion is a greeting', () => {
    const boardWithGreeting = Array.from({ length: 12 }, (_, index) => {
      const townDay = new Date(Date.UTC(2026, 11, 28 + index, 8, 0)).toISOString().slice(0, 10);
      return getNexusCityDailyActivityBoard(createWorldClockAtTownDate(townDay), 'vi');
    }).find((board) => board.activities.some((item) => item.activityId === 'greet-resident'));

    expect(boardWithGreeting).toBeDefined();
    const greeting = boardWithGreeting!.activities.find((item) => item.activityId === 'greet-resident');
    expect(greeting).toMatchObject({
      category: 'social',
      goal: 1,
      targetNpcId: expect.stringMatching(/^npc_/)
    });
    expect(greeting?.targetNpcName).toBeTruthy();
    expect(greeting?.title).toContain(greeting?.targetNpcName ?? '---');

    const repeated = getNexusCityDailyActivityBoard(
      createWorldClockAtTownDate(boardWithGreeting!.townDate),
      'vi'
    ).activities.find((item) => item.activityId === 'greet-resident');
    expect(repeated?.targetNpcId).toBe(greeting?.targetNpcId);
  });

  it('offers a playable shop-visit objective instead of an unavailable photo action', () => {
    const boards = Array.from({ length: 30 }, (_, index) => {
      const date = new Date(Date.UTC(2027, 0, 1 + index, 8, 0)).toISOString().slice(0, 10);
      return getNexusCityDailyActivityBoard(createWorldClockAtTownDate(date), 'vi');
    });
    const board = boards.find((candidate) => candidate.activities.some((item) => item.activityId === 'browse-shops'));
    expect(board).toBeDefined();
    const shops = board!.activities.find((item) => item.activityId === 'browse-shops');
    expect(shops).toMatchObject({ category: 'cozy', goal: 2 });
    expect(shops?.title).toBe('Ghé thăm hai cửa hàng');
    expect(shops?.description).toContain('hai cửa hàng khác nhau');
    expect(board!.activities.some((item) => String(item.activityId) === 'photo')).toBe(false);
  });

  it('rotates a workshop-production objective that the gameplay action can complete', () => {
    const boards = Array.from({ length: 30 }, (_, index) => {
      const date = new Date(Date.UTC(2027, 0, 1 + index, 8, 0)).toISOString().slice(0, 10);
      return getNexusCityDailyActivityBoard(createWorldClockAtTownDate(date), 'vi');
    });
    const board = boards.find((candidate) => candidate.activities.some((item) => item.activityId === 'workshop-production'));
    expect(board).toBeDefined();
    const activity = board!.activities.find((item) => item.activityId === 'workshop-production');
    expect(activity).toMatchObject({ category: 'cozy', goal: 1 });
    expect(activity?.title).toBe('Chế tạo tại xưởng');
    expect(activity?.description).toContain('Chế tạo một món đồ');
  });

  it('localizes workshop-production suggestions in all six supported languages', () => {
    const languages = ['en', 'vi', 'ja', 'zh-CN', 'hi', 'ko'] as const;
    for (const language of languages) {
      const board = Array.from({ length: 30 }, (_, index) => {
        const date = new Date(Date.UTC(2027, 0, 1 + index, 8, 0)).toISOString().slice(0, 10);
        return getNexusCityDailyActivityBoard(createWorldClockAtTownDate(date), language);
      }).find((candidate) => candidate.activities.some((item) => item.activityId === 'workshop-production'));
      const activity = board?.activities.find((item) => item.activityId === 'workshop-production');
      expect(activity?.title.length, language).toBeGreaterThan(0);
      expect(activity?.description.length, language).toBeGreaterThan(0);
    }
  });

  it('adds birthday and festival suggestions only when those events exist on the town date', () => {
    const birthdayBoard = getNexusCityDailyActivityBoard(
      createWorldClockAtTownDate('2026-01-11', 12, 0),
      'en'
    );
    expect(birthdayBoard.activities.some((item) => item.activityId === 'celebrate-birthday')).toBe(true);

    const festivalBoard = getNexusCityDailyActivityBoard(
      createWorldClockAtTownDate('2026-03-20', 12, 0),
      'vi'
    );
    expect(festivalBoard.activities.some((item) => item.activityId === 'attend-festival' && item.eventId === 'bloomlight')).toBe(true);
    expect(birthdayBoard.activities.some((item) => item.activityId === 'celebrate-birthday' && item.targetNpcId === 'npc_mira')).toBe(true);
  });

  it('provides complete localized copy in all six production languages', () => {
    const clock = createWorldClockAtTownDate('2026-12-28');
    const languages = ['en', 'vi', 'ja', 'zh-CN', 'hi', 'ko'] as const;
    for (const language of languages) {
      const board = getNexusCityDailyActivityBoard(clock, language);
      expect(board.title.length).toBeGreaterThan(0);
      expect(board.subtitle.length).toBeGreaterThan(0);
      expect(board.activities).toHaveLength(3);
      for (const activity of board.activities) {
        expect(activity.title.length).toBeGreaterThan(0);
        expect(activity.description.length).toBeGreaterThan(0);
        expect(activity.id).toContain(board.townDate);
      }
    }
  });

  it('does not expose client-authored seed or bond rewards', () => {
    const board = getNexusCityDailyActivityBoard(
      createWorldClockAtTownDate('2026-12-28'),
      'en'
    );
    for (const activity of board.activities) {
      expect(activity).not.toHaveProperty('reward');
      expect(activity).not.toHaveProperty('seeds');
      expect(activity).not.toHaveProperty('friendship');
    }
    expect(board.rewardClaimsEnabled).toBe(false);
  });
});
