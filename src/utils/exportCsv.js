import { getDueStatus } from "./borrowDates";

// CSV export helpers for the dashboard. Everything runs in the
// browser: rows are turned into CSV text (fields containing a comma,
// quote or newline are quoted, inner quotes doubled) and downloaded
// as a file. A UTF-8 BOM is prepended so Excel shows non-ASCII
// titles and names correctly.

const escapeField = (value) => {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const toCsv = (rows) =>
  rows.map((row) => row.map(escapeField).join(",")).join("\r\n");

export const downloadCsv = (filename, rows) => {
  const blob = new Blob(["\uFEFF" + toCsv(rows)], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

// One row per book in the catalogue view being exported.
export const booksToCsvRows = (books) => [
  [
    "Title",
    "Author",
    "Category",
    "Quantity",
    "Rating",
    "ISBN",
    "Publisher",
    "Published Year",
    "Language",
    "Pages",
  ],
  ...(Array.isArray(books) ? books : []).map((book) => [
    book.name || "",
    book.author || "",
    book.category || "",
    book.quantity ?? "",
    book.rating ?? "",
    book.isbn || "",
    book.publisher || "",
    book.publishedYear ?? "",
    book.language || "",
    book.pages ?? "",
  ]),
];

// One row per active borrow, with the same due-status wording as the
// dashboard badges (Overdue / Due soon / Borrowed).
export const borrowsToCsvRows = (borrows) => [
  [
    "Book",
    "Author",
    "Borrower Name",
    "Borrower Email",
    "Borrowed Date",
    "Due Date",
    "Status",
  ],
  ...(Array.isArray(borrows) ? borrows : []).map((record) => {
    const status = getDueStatus(record);
    return [
      record.bookName || "",
      record.author || "",
      record.name || "",
      record.email || "",
      record.borrowedDate || "",
      record.retunDate || "",
      status === "overdue"
        ? "Overdue"
        : status === "due-soon"
        ? "Due soon"
        : "Borrowed",
    ];
  }),
];
