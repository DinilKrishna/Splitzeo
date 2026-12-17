export interface RecentGroup {
  id: string;
  name: string;
  visitedAt: number;
}

export const RECENT_GROUPS_KEY = 'splitzeo.recentGroups';
export const MAX_RECENT_GROUPS = 30;

// Used when localStorage is unavailable (private mode, blocked storage).
let memory: RecentGroup[] = [];

function isRecent(v: unknown): v is RecentGroup {
  const r = v as RecentGroup;
  return (
    typeof r === 'object' &&
    r !== null &&
    typeof r.id === 'string' &&
    typeof r.name === 'string' &&
    typeof r.visitedAt === 'number'
  );
}

function load(): RecentGroup[] {
  try {
    const raw = window.localStorage.getItem(RECENT_GROUPS_KEY);
    if (raw === null) return memory;
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isRecent) : [];
  } catch (e) {
    // Corrupted JSON is treated as empty; a storage error falls back to memory.
    return e instanceof SyntaxError ? [] : memory;
  }
}

function save(list: RecentGroup[]): void {
  memory = list;
  try {
    window.localStorage.setItem(RECENT_GROUPS_KEY, JSON.stringify(list));
  } catch {
    // storage unavailable: the in-memory copy is all we have
  }
}

/** Most recently visited first. */
export function getRecentGroups(): RecentGroup[] {
  return [...load()].sort((a, b) => b.visitedAt - a.visitedAt);
}

export function upsertRecentGroup(group: { id: string; name: string }, now = Date.now()): void {
  const rest = load().filter((g) => g.id !== group.id);
  const next = [{ id: group.id, name: group.name, visitedAt: now }, ...rest]
    .sort((a, b) => b.visitedAt - a.visitedAt)
    .slice(0, MAX_RECENT_GROUPS);
  save(next);
}

export function removeRecentGroup(id: string): void {
  save(load().filter((g) => g.id !== id));
}

/** Test helper: forget the in-memory fallback. */
export function resetRecentGroupsMemory(): void {
  memory = [];
}
