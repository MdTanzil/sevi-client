// Book details from Open Library by ISBN, for the Add Book form's
// metadata auto-fill. Uses the Books API "data" view, which returns
// title, authors, publishers, publish date and page count in one call:
//   https://openlibrary.org/api/books?bibkeys=ISBN:<isbn>&jscmd=data&format=json
// parseOpenLibraryBook is pure (unit-tested); fetchBookByIsbn wraps it
// and resolves to null when Open Library has no record for the ISBN.
export const parseOpenLibraryBook = (data, isbn) => {
  const entry = data?.[`ISBN:${isbn}`];
  if (!entry || typeof entry !== "object") return null;

  const yearMatch = String(entry.publish_date || "").match(/\b(1\d{3}|20\d{2})\b/);
  const pages = Number(entry.number_of_pages);

  const details = {
    title: typeof entry.title === "string" ? entry.title.trim() : "",
    author: Array.isArray(entry.authors)
      ? entry.authors
          .map((author) => author?.name)
          .filter(Boolean)
          .join(", ")
      : "",
    publisher: Array.isArray(entry.publishers)
      ? entry.publishers[0]?.name || ""
      : "",
    year: yearMatch ? Number(yearMatch[1]) : "",
    pages: Number.isFinite(pages) && pages > 0 ? pages : "",
  };

  return Object.values(details).some((value) => value !== "")
    ? details
    : null;
};

export const fetchBookByIsbn = async (isbn) => {
  const response = await fetch(
    `https://openlibrary.org/api/books?bibkeys=ISBN:${encodeURIComponent(
      isbn
    )}&jscmd=data&format=json`
  );
  if (!response.ok) return null;
  const data = await response.json();
  return parseOpenLibraryBook(data, isbn);
};
