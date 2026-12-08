import { Cache } from "~/utils/cache";

const RECENT_ITEM_CACHE_KEY = "recentlyUsedItem";
export const RECENT_ITEM_TTL_MS = 5 * 60 * 1000;

type RecentItemEntry = { id: string; usedAt: number };

/** Records that a field of the given vault item was just copied or pasted. */
export function markItemUsed(itemId: string | undefined) {
  if (!itemId) return;
  const entry: RecentItemEntry = { id: itemId, usedAt: Date.now() };
  Cache.set(RECENT_ITEM_CACHE_KEY, JSON.stringify(entry));
}

/** Returns the id of the item last used within {@link RECENT_ITEM_TTL_MS}, if any. */
export function getRecentItemId(now = Date.now()): string | undefined {
  const raw = Cache.get(RECENT_ITEM_CACHE_KEY);
  if (!raw) return undefined;
  try {
    const entry = JSON.parse(raw) as RecentItemEntry;
    if (typeof entry.id === "string" && typeof entry.usedAt === "number" && now - entry.usedAt <= RECENT_ITEM_TTL_MS) {
      return entry.id;
    }
  } catch {
    // fall through and drop the malformed entry
  }
  Cache.remove(RECENT_ITEM_CACHE_KEY);
  return undefined;
}
