import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MAX_RECENT_GROUPS,
  RECENT_GROUPS_KEY,
  getRecentGroups,
  removeRecentGroup,
  resetRecentGroupsMemory,
  upsertRecentGroup,
} from '../src/lib/recentGroups';

beforeEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
  resetRecentGroupsMemory();
});

describe('recentGroups', () => {
  it('adds a group and reads it back', () => {
    upsertRecentGroup({ id: 'a', name: 'Trip' }, 100);
    expect(getRecentGroups()).toEqual([{ id: 'a', name: 'Trip', visitedAt: 100 }]);
  });

  it('upserts an existing group: updates name and time without duplicating', () => {
    upsertRecentGroup({ id: 'a', name: 'Trip' }, 100);
    upsertRecentGroup({ id: 'a', name: 'Trip 2' }, 200);
    expect(getRecentGroups()).toEqual([{ id: 'a', name: 'Trip 2', visitedAt: 200 }]);
  });

  it('orders most recently visited first', () => {
    upsertRecentGroup({ id: 'a', name: 'A' }, 100);
    upsertRecentGroup({ id: 'b', name: 'B' }, 300);
    upsertRecentGroup({ id: 'c', name: 'C' }, 200);
    upsertRecentGroup({ id: 'a', name: 'A' }, 400);
    expect(getRecentGroups().map((g) => g.id)).toEqual(['a', 'b', 'c']);
  });

  it('caps the list at 30, dropping the oldest', () => {
    for (let i = 0; i < MAX_RECENT_GROUPS + 5; i++) {
      upsertRecentGroup({ id: `g${i}`, name: `G${i}` }, i);
    }
    const list = getRecentGroups();
    expect(list).toHaveLength(MAX_RECENT_GROUPS);
    expect(list[0]?.id).toBe('g34');
    expect(list.some((g) => g.id === 'g0')).toBe(false);
  });

  it('removes a group', () => {
    upsertRecentGroup({ id: 'a', name: 'A' }, 1);
    upsertRecentGroup({ id: 'b', name: 'B' }, 2);
    removeRecentGroup('a');
    expect(getRecentGroups().map((g) => g.id)).toEqual(['b']);
  });

  it('treats corrupted JSON as empty and recovers on next write', () => {
    window.localStorage.setItem(RECENT_GROUPS_KEY, '{not json');
    expect(getRecentGroups()).toEqual([]);
    upsertRecentGroup({ id: 'a', name: 'A' }, 1);
    expect(getRecentGroups()).toHaveLength(1);
  });

  it('drops malformed entries', () => {
    window.localStorage.setItem(
      RECENT_GROUPS_KEY,
      JSON.stringify([{ id: 'a', name: 'A', visitedAt: 1 }, { id: 5 }, null]),
    );
    expect(getRecentGroups().map((g) => g.id)).toEqual(['a']);
  });

  it('falls back to memory when storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });
    upsertRecentGroup({ id: 'a', name: 'A' }, 1);
    upsertRecentGroup({ id: 'b', name: 'B' }, 2);
    expect(getRecentGroups().map((g) => g.id)).toEqual(['b', 'a']);
    removeRecentGroup('b');
    expect(getRecentGroups().map((g) => g.id)).toEqual(['a']);
  });
});
