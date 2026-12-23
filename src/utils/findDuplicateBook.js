// Duplicate detection for the Add Book form: warn when the book being
// added already exists in the catalogue, so stock is updated on the
// existing entry instead of being split across two entries.
//
// A match is either the same ISBN (hyphens/spaces ignored, compared
// only when both sides carry a full 10/13-character ISBN so partial
// typing never matches) or the same title AND author (case, extra
// spaces and trailing punctuation ignored). Returns
// { book, matchedBy: "isbn" | "title-author" } or null.
export const normalizeIsbn = (value) =>
  String(value || "")
    .replace(/[\s-]/g, "")
    .toUpperCase();

export const normalizeBookText = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.\s]+$/, "");

const findDuplicateBook = (books, candidate, excludeBookId) => {
  if (!Array.isArray(books) || !candidate) return null;
  const others = books.filter(
    (book) => String(book?._id) !== String(excludeBookId || "")
  );

  const isbn = normalizeIsbn(candidate.isbn);
  if (isbn.length >= 10) {
    const byIsbn = others.find(
      (book) => normalizeIsbn(book.isbn) === isbn
    );
    if (byIsbn) return { book: byIsbn, matchedBy: "isbn" };
  }

  const name = normalizeBookText(candidate.name);
  const author = normalizeBookText(candidate.author);
  if (name && author) {
    const byTitleAuthor = others.find(
      (book) =>
        normalizeBookText(book.name) === name &&
        normalizeBookText(book.author) === author
    );
    if (byTitleAuthor) return { book: byTitleAuthor, matchedBy: "title-author" };
  }

  return null;
};

export default findDuplicateBook;
