// Recently viewed books, kept in the browser (localStorage) — no
// account or server involved, so it works for signed-out visitors
// too. Only book ids are stored, most recent first; the home shelf
// resolves them against the live catalogue, so deleted books simply
// drop off and stock stays current.
export const RECENTLY_VIEWED_KEY = "sevi-recently-viewed";
export const RECENTLY_VIEWED_MAX = 12;

// Pure: put `id` at the front, de-duplicated and capped.
export const addToRecentlyViewed = (ids, id, max = RECENTLY_VIEWED_MAX) => {
  const list = Array.isArray(ids) ? ids.map(String) : [];
  return [String(id), ...list.filter((entry) => entry !== String(id))].slice(
    0,
    max
  );
};

export const getRecentlyViewedIds = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENTLY_VIEWED_KEY));
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
};

export const recordRecentlyViewed = (id) => {
  if (!id) return;
  try {
    localStorage.setItem(
      RECENTLY_VIEWED_KEY,
      JSON.stringify(addToRecentlyViewed(getRecentlyViewedIds(), id))
    );
  } catch {
    // Storage full/blocked — recently viewed is a nicety, never an error.
  }
};

export const clearRecentlyViewed = () => {
  try {
    localStorage.removeItem(RECENTLY_VIEWED_KEY);
  } catch {
    // Ignore — see above.
  }
};
