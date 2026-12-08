// Filter a list of books by a search query, category and availability.
//
// The query is matched case-insensitively against the book name, author,
// category, ISBN and publisher. ISBNs also match with hyphens and spaces
// ignored, so "978-0-451-52493-5" finds a book stored as "9780451524935"
// (and a partial ISBN matches too). An empty query matches every book.
// When category is not "all", only books in that exact category are kept.
// When availableOnly is true, only books with at least one copy in stock
// are kept.
const normalizeIsbn = (value) =>
  String(value || "")
    .replace(/[-\s]/g, "")
    .toLowerCase();

export const filterBooks = (
  books,
  query,
  availableOnly = false,
  category = "all"
) => {
  const list = Array.isArray(books) ? books : [];
  const term = (query || "").trim().toLowerCase();
  const isbnTerm = normalizeIsbn(term);
  return list.filter((book) => {
    if (availableOnly && !(book.quantity > 0)) {
      return false;
    }
    if (category && category !== "all" && book.category !== category) {
      return false;
    }
    if (!term) {
      return true;
    }
    const haystack = [book.name, book.author, book.category, book.publisher]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    if (haystack.includes(term)) {
      return true;
    }
    // ISBN match, ignoring hyphens/spaces on both sides.
    return (
      isbnTerm.length > 0 && normalizeIsbn(book.isbn).includes(isbnTerm)
    );
  });
};

export default filterBooks;
