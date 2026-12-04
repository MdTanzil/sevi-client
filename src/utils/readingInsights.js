// Personal reading insights for the profile page, computed from the
// member's full borrow history (GET /borrows/history: active +
// returned). Category and author come from the book itself when it is
// still in the library (joined via GET /books), falling back to the
// borrow record's own bookCategorie/author fields for books that were
// deleted after the borrow. Records with neither are skipped for the
// favourite-category / most-read-author picks.
const MAX_ACTIVE_BORROWS = 3;

const dateOnly = (value) =>
  typeof value === "string" ? value.slice(0, 10) : "";

// Highest count wins; ties break alphabetically (case-insensitive) so
// the pick is deterministic.
const topEntry = (counts) => {
  let best = null;
  for (const [name, count] of counts.entries()) {
    if (
      !best ||
      count > best.count ||
      (count === best.count &&
        name.localeCompare(best.name, undefined, { sensitivity: "base" }) <
          0)
    ) {
      best = { name, count };
    }
  }
  return best;
};

export const computeReadingInsights = (history, books) => {
  const records = Array.isArray(history) ? history : [];
  const bookById = new Map(
    (Array.isArray(books) ? books : []).map((book) => [
      String(book._id),
      book,
    ])
  );

  const returned = records.filter((record) => record.status === "returned");
  // Only returns with both dates can be judged on-time (returnedDate
  // and retunDate are YYYY-MM-DD strings, so they compare directly).
  const countableReturns = returned.filter(
    (record) => dateOnly(record.returnedDate) && dateOnly(record.retunDate)
  );
  const onTimeCount = countableReturns.filter(
    (record) => dateOnly(record.returnedDate) <= dateOnly(record.retunDate)
  ).length;

  const categoryCounts = new Map();
  const authorCounts = new Map();
  for (const record of records) {
    const book = bookById.get(String(record.bookId));
    const category = book?.category || record.bookCategorie || null;
    const author = book?.author || record.author || null;
    if (category) {
      categoryCounts.set(category, (categoryCounts.get(category) || 0) + 1);
    }
    if (author) {
      authorCounts.set(author, (authorCounts.get(author) || 0) + 1);
    }
  }

  const favourite = topEntry(categoryCounts);
  const mostRead = topEntry(authorCounts);

  return {
    totalBorrows: records.length,
    returnedCount: returned.length,
    activeCount: records.length - returned.length,
    maxActiveBorrows: MAX_ACTIVE_BORROWS,
    countableReturns: countableReturns.length,
    onTimeCount,
    onTimePercent:
      countableReturns.length > 0
        ? Math.round((onTimeCount / countableReturns.length) * 100)
        : null,
    favouriteCategory: favourite
      ? { category: favourite.name, count: favourite.count }
      : null,
    mostReadAuthor: mostRead
      ? { author: mostRead.name, count: mostRead.count }
      : null,
  };
};
