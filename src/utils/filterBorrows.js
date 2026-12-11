import { getDueStatus } from "./borrowDates";

// Filter the dashboard's active borrows by a search query and a due
// status. The query is matched case-insensitively against the book
// name, author, borrower name and borrower email; an empty query
// matches every borrow. The status filter keeps only borrows in that
// due state: "overdue" (past the return date), "due-soon" (due today
// or tomorrow) or "on-time" (anything else still out, including
// legacy records without a parseable return date). "all" keeps
// everything.
export const BORROW_STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "overdue", label: "Overdue" },
  { value: "due-soon", label: "Due soon" },
  { value: "on-time", label: "On time" },
];

export const filterBorrows = (borrows, query, statusFilter = "all") => {
  const list = Array.isArray(borrows) ? borrows : [];
  const term = (query || "").trim().toLowerCase();
  return list.filter((record) => {
    if (statusFilter && statusFilter !== "all") {
      const status = getDueStatus(record);
      if (statusFilter === "overdue" && status !== "overdue") return false;
      if (statusFilter === "due-soon" && status !== "due-soon") return false;
      if (
        statusFilter === "on-time" &&
        status !== "ok" &&
        status !== "unknown"
      ) {
        return false;
      }
    }
    if (!term) return true;
    const haystack = [record.bookName, record.author, record.name, record.email]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(term);
  });
};

export default filterBorrows;
