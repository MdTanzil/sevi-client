// Catalogue completeness: which optional fields each book is missing,
// so staff can finish incomplete catalogue entries from the dashboard.
// Pure function over the already-loaded books list.
export const COMPLETENESS_FIELDS = [
  { key: "isbn", label: "ISBN" },
  { key: "publisher", label: "Publisher" },
  { key: "publishedYear", label: "Published year" },
  { key: "language", label: "Language" },
  { key: "pages", label: "Pages" },
  { key: "imageUrl", label: "Cover" },
];

const isMissing = (book, key) => {
  const value = book?.[key];
  return value === undefined || value === null || String(value).trim() === "";
};

export const catalogueCompleteness = (books) => {
  const list = Array.isArray(books) ? books : [];
  const fieldCounts = COMPLETENESS_FIELDS.map(({ key, label }) => ({
    key,
    label,
    missing: list.filter((book) => isMissing(book, key)).length,
  }));
  const incomplete = list
    .map((book) => ({
      book,
      missing: COMPLETENESS_FIELDS.filter(({ key }) => isMissing(book, key)),
    }))
    .filter((entry) => entry.missing.length > 0)
    .sort(
      (a, b) =>
        b.missing.length - a.missing.length ||
        String(a.book.name).localeCompare(String(b.book.name), undefined, {
          sensitivity: "base",
        })
    );
  return {
    total: list.length,
    complete: list.length - incomplete.length,
    incompleteCount: incomplete.length,
    fieldCounts,
    worst: incomplete.slice(0, 8),
  };
};
