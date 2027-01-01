import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import PropTypes from "prop-types";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  FormControl,
  InputLabel,
  LinearProgress,
  MenuItem,
  Pagination,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import DownloadIcon from "@mui/icons-material/Download";
import useAxios from "../hooks/useAxios";
import useProfile from "../hooks/useProfile";
import toast from "react-hot-toast";
import SafeImage from "../components/SafeImage";
import DashboardLayout from "../components/DashboardLayout";
import CategoryFormDialog from "../components/CategoryFormDialog";
import ConfirmDialog from "../components/ConfirmDialog";
import LendBookDialog from "../components/LendBookDialog";
import EditReturnDateDialog from "../components/EditReturnDateDialog";
import { filterBooks } from "../utils/searchBooks";
import { getDueStatus, toDateOnly } from "../utils/borrowDates";
import { catalogueCompleteness } from "../utils/catalogueCompleteness";
import { BORROW_STATUS_OPTIONS, filterBorrows } from "../utils/filterBorrows";
import {
  booksToCsvRows,
  borrowsToCsvRows,
  downloadCsv,
} from "../utils/exportCsv";

// Rows per page in the dashboard tables (books, categories, borrows).
const PAGE_SIZE = 10;

// Status badge for an active borrow record: overdue (past the return
// date) is red, due today/tomorrow is amber, anything else is blue.
const DueBadge = ({ record }) => {
  const status = getDueStatus(record);
  if (status === "overdue") {
    return <Chip label="Overdue" color="error" size="small" />;
  }
  if (status === "due-soon") {
    return <Chip label="Due soon" color="warning" size="small" />;
  }
  return <Chip label="Borrowed" color="info" size="small" />;
};

DueBadge.propTypes = {
  record: PropTypes.object,
};

// Status badge for a book request: pending is amber, fulfilled is
// green, rejected is red.
const RequestStatusChip = ({ status }) => {
  if (status === "fulfilled") {
    return <Chip label="Fulfilled" color="success" size="small" />;
  }
  if (status === "rejected") {
    return <Chip label="Rejected" color="error" size="small" />;
  }
  return <Chip label="Pending" color="warning" size="small" />;
};

RequestStatusChip.propTypes = {
  status: PropTypes.string,
};

// Read-only stock display for one book: the quantity plus an
// "Out of stock" chip at zero. Stock is changed from the Edit link
// (Update Book page), not inline.
const StockDisplay = ({ book }) => {
  const qty = Number(book.quantity) || 0;
  return (
    <div className="flex items-center gap-2">
      <span>{qty}</span>
      {qty === 0 && <Chip label="Out of stock" color="error" size="small" />}
    </div>
  );
};

StockDisplay.propTypes = {
  book: PropTypes.object.isRequired,
};

const VALID_SECTIONS = ["overview", "books", "borrows", "categories", "requests"];

const Dashboard = () => {
  const axios = useAxios();
  const queryClient = useQueryClient();
  const { canManageBooks, isLoading: profileLoading } = useProfile();
  const [searchTerm, setSearchTerm] = useState("");
  // The book currently being deleted (its Delete button is disabled).
  const [deletingId, setDeletingId] = useState(null);
  // The book/category/borrow awaiting confirmation in a dialog.
  const [pendingDeleteBook, setPendingDeleteBook] = useState(null);
  const [pendingDeleteCategory, setPendingDeleteCategory] = useState(null);
  const [pendingMarkReturned, setPendingMarkReturned] = useState(null);
  // Per-section pagination (each resets to 1 when its search changes).
  const [booksPage, setBooksPage] = useState(1);
  const [categorySearch, setCategorySearch] = useState("");
  const [categoriesPage, setCategoriesPage] = useState(1);
  const [borrowsPage, setBorrowsPage] = useState(1);
  // Active borrows: search text + due-status filter.
  const [borrowSearch, setBorrowSearch] = useState("");
  const [borrowStatusFilter, setBorrowStatusFilter] = useState("all");
  // Book requests: status filter + pagination + the request awaiting
  // deletion in the confirm dialog.
  const [requestsFilter, setRequestsFilter] = useState("all");
  const [requestsPage, setRequestsPage] = useState(1);
  const [pendingDeleteRequest, setPendingDeleteRequest] = useState(null);
  const [deletingRequestId, setDeletingRequestId] = useState(null);
  const [updatingRequestId, setUpdatingRequestId] = useState(null);
  // Category add/edit dialog: { open, category } (category null = add).
  const [categoryDialog, setCategoryDialog] = useState({
    open: false,
    category: null,
  });
  const [deletingCategoryId, setDeletingCategoryId] = useState(null);
  const [lendDialogOpen, setLendDialogOpen] = useState(false);
  // Edit-return-date dialog: { open, record }.
  const [editReturnDialog, setEditReturnDialog] = useState({
    open: false,
    record: null,
  });
  const [returningId, setReturningId] = useState(null);

  // Visible dashboard section, from the ?section= query param so the URL
  // stays shareable and refresh-safe (unknown values fall back to
  // overview). Kept in state so switching sections does not remount the
  // page or refetch the data; the param update keeps the URL in sync.
  const [searchParams, setSearchParams] = useSearchParams();
  const paramSection = searchParams.get("section");
  const [section, setSection] = useState(
    VALID_SECTIONS.includes(paramSection) ? paramSection : "overview"
  );
  useEffect(() => {
    setSection(
      VALID_SECTIONS.includes(paramSection) ? paramSection : "overview"
    );
  }, [paramSection]);
  const changeSection = (next) => {
    setSection(next);
    setSearchParams({ section: next });
  };

  const {
    data: stats,
    isLoading: statsLoading,
    isError: statsError,
    refetch: refetchStats,
  } = useQuery({
    queryKey: ["adminStats"],
    queryFn: async () => {
      const res = await axios.get("/admin/stats");
      return res.data;
    },
    enabled: canManageBooks,
  });

  // Same query key as the All Books page, so the book list is cached once.
  const {
    data: books = [],
    isLoading: booksLoading,
    isError: booksError,
    refetch: refetchBooks,
  } = useQuery({
    queryKey: ["allBooks"],
    queryFn: async () => {
      const res = await axios.get("/books");
      return res.data;
    },
    enabled: canManageBooks,
  });

  const {
    data: borrows = [],
    isLoading: borrowsLoading,
    isError: borrowsError,
    refetch: refetchBorrows,
  } = useQuery({
    queryKey: ["adminBorrows"],
    queryFn: async () => {
      const res = await axios.get("/admin/borrows");
      return res.data;
    },
    enabled: canManageBooks,
  });

  // Same query key as the Add Book page, so the list is cached once.
  const {
    data: categories = [],
    isLoading: categoriesLoading,
    isError: categoriesError,
    refetch: refetchCategories,
  } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const res = await axios.get("/categories");
      return res.data;
    },
    enabled: canManageBooks,
  });

  // Users, for borrower display names in the tracking summary and for
  // the lend dialog's user selector.
  const {
    data: adminUsers = [],
    isLoading: adminUsersLoading,
    isError: adminUsersError,
    refetch: refetchAdminUsers,
  } = useQuery({
    queryKey: ["adminUsers"],
    queryFn: async () => {
      const res = await axios.get("/admin/users");
      return res.data;
    },
    enabled: canManageBooks,
  });

  // Book requests from members, for the Requests section.
  const {
    data: bookRequests = [],
    isLoading: bookRequestsLoading,
    isError: bookRequestsError,
    refetch: refetchBookRequests,
  } = useQuery({
    queryKey: ["adminBookRequests"],
    queryFn: async () => {
      const res = await axios.get("/admin/book-requests");
      return res.data;
    },
    enabled: canManageBooks,
  });

  const displayBooks = useMemo(
    () => filterBooks(books, searchTerm),
    [books, searchTerm]
  );

  // Books about to run out (0 or 1 copy left), worst first, for the
  // Overview restock card.
  const lowStockBooks = useMemo(
    () =>
      (Array.isArray(books) ? books : [])
        .filter((book) => Number(book.quantity) <= 1)
        .sort(
          (a, b) =>
            Number(a.quantity) - Number(b.quantity) ||
            String(a.name).localeCompare(String(b.name), undefined, {
              sensitivity: "base",
            })
        ),
    [books]
  );

  // Catalogue completeness from the same loaded books list.
  const completeness = useMemo(
    () => catalogueCompleteness(books),
    [books]
  );

  // Pagination applies AFTER the search/filter. The page clamps when the
  // list shrinks under it (e.g. a book is deleted on the last page).
  const paginate = (list, page) => {
    const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const start = (currentPage - 1) * PAGE_SIZE;
    return {
      totalPages,
      currentPage,
      pageItems: list.slice(start, start + PAGE_SIZE),
      rangeStart: list.length === 0 ? 0 : start + 1,
      rangeEnd: Math.min(start + PAGE_SIZE, list.length),
    };
  };
  const booksPaging = paginate(displayBooks, booksPage);
  // Active borrows, filtered by the search box and status dropdown,
  // then paginated. (The per-borrower summary cards above the list
  // always cover every active borrow.)
  const displayBorrows = useMemo(
    () => filterBorrows(borrows, borrowSearch, borrowStatusFilter),
    [borrows, borrowSearch, borrowStatusFilter]
  );
  const borrowsPaging = paginate(displayBorrows, borrowsPage);

  // CSV export of the current view: the books/borrows the search and
  // filters are showing, downloaded as a dated .csv file.
  const handleExportBooks = () => {
    downloadCsv(
      `sevi-books-${toDateOnly(new Date())}.csv`,
      booksToCsvRows(displayBooks)
    );
    toast.success(
      `Exported ${displayBooks.length} ${
        displayBooks.length === 1 ? "book" : "books"
      } to CSV`
    );
  };
  const handleExportBorrows = () => {
    downloadCsv(
      `sevi-active-borrows-${toDateOnly(new Date())}.csv`,
      borrowsToCsvRows(displayBorrows)
    );
    toast.success(
      `Exported ${displayBorrows.length} active ${
        displayBorrows.length === 1 ? "borrow" : "borrows"
      } to CSV`
    );
  };

  // Categories, filtered by the search box, then paginated.
  const displayCategories = useMemo(() => {
    const term = categorySearch.trim().toLowerCase();
    if (!term) return categories;
    return categories.filter((c) =>
      c.name?.toLowerCase().includes(term)
    );
  }, [categories, categorySearch]);
  const categoriesPaging = paginate(displayCategories, categoriesPage);

  // Book requests, filtered by the status dropdown, then paginated.
  const displayRequests = useMemo(() => {
    if (requestsFilter === "all") return bookRequests;
    return bookRequests.filter((r) => r.status === requestsFilter);
  }, [bookRequests, requestsFilter]);
  const requestsPaging = paginate(displayRequests, requestsPage);
  const pendingRequestsCount = bookRequests.filter(
    (r) => r.status === "pending"
  ).length;

  // Borrow tracking: group the active borrows by borrower — how many
  // books each user currently holds, and their earliest due date.
  const borrowerSummary = useMemo(() => {
    const byEmail = {};
    borrows.forEach((record) => {
      const email = record.email || "Unknown";
      if (!byEmail[email]) {
        byEmail[email] = {
          email,
          count: 0,
          earliestDue: record.retunDate || null,
        };
      }
      byEmail[email].count += 1;
      if (
        record.retunDate &&
        (!byEmail[email].earliestDue ||
          record.retunDate < byEmail[email].earliestDue)
      ) {
        byEmail[email].earliestDue = record.retunDate;
      }
    });
    return Object.values(byEmail).sort((a, b) => b.count - a.count);
  }, [borrows]);

  const userNameByEmail = useMemo(() => {
    const map = {};
    adminUsers.forEach((u) => {
      map[u.email] = u.name || null;
    });
    return map;
  }, [adminUsers]);

  // Books per category, for the Categories table (counted client-side
  // from the already-fetched book list).
  const booksPerCategory = useMemo(() => {
    const counts = {};
    books.forEach((book) => {
      if (!book.category) return;
      counts[book.category] = (counts[book.category] || 0) + 1;
    });
    return counts;
  }, [books]);

  // Delete a book from the dashboard (librarian/admin only). Confirms
  // first — the delete is permanent. The server refuses the delete with
  // a 409 while the book has an active borrow, and that message is shown
  // in the error toast.
  const handleDeleteBook = async (book) => {
    setPendingDeleteBook(null);
    // A borrowed book cannot be deleted — say so immediately instead of
    // removing the row and then putting it back when the server refuses.
    if (
      borrows.some((record) => String(record.bookId) === String(book._id))
    ) {
      toast.error(
        `Cannot delete "${book.name}" — it is currently borrowed.`
      );
      return;
    }
    setDeletingId(book._id);
    // Optimistic: drop the row from the table immediately. The table
    // updates in one step instead of sitting unchanged through the
    // request and then jumping when the refetch lands.
    queryClient.setQueryData(["allBooks"], (old) =>
      Array.isArray(old) ? old.filter((b) => b._id !== book._id) : old
    );
    try {
      await axios.delete(`/books/${book._id}`);
      toast.success(`"${book.name}" deleted`);
      refetchBooks();
      refetchStats();
    } catch (error) {
      toast.error(
        error?.response?.data?.error ||
          "Could not delete the book. Please try again."
      );
      refetchBooks();
    } finally {
      setDeletingId(null);
    }
  };

  // Delete a category from the dashboard (librarian/admin only). The
  // server refuses with a 409 while any book uses the category, and that
  // message is shown in the error toast.
  const handleDeleteCategory = async (category) => {
    setPendingDeleteCategory(null);
    // A category with books cannot be deleted — say so immediately
    // instead of removing the row and then putting it back.
    const booksInCategory = booksPerCategory[category.name] || 0;
    if (booksInCategory > 0) {
      toast.error(
        `Cannot delete "${category.name}" — it still has ${booksInCategory} book(s).`
      );
      return;
    }
    setDeletingCategoryId(category._id);
    // Optimistic: drop the row from the table immediately (see
    // handleDeleteBook).
    queryClient.setQueryData(["categories"], (old) =>
      Array.isArray(old)
        ? old.filter((c) => c._id !== category._id)
        : old
    );
    try {
      await axios.delete(`/admin/categories/${category._id}`);
      toast.success(`"${category.name}" deleted`);
      refetchCategories();
    } catch (error) {
      toast.error(
        error?.response?.data?.error ||
          "Could not delete the category. Please try again."
      );
      refetchCategories();
    } finally {
      setDeletingCategoryId(null);
    }
  };

  // Mark a borrow returned on the borrower's behalf (book handed back at
  // the desk). The server restores the book quantity by 1.
  const handleMarkReturned = async (record) => {
    setPendingMarkReturned(null);
    setReturningId(record._id);
    // Optimistic: drop the row from the active-borrows table immediately
    // (see handleDeleteBook).
    queryClient.setQueryData(["adminBorrows"], (old) =>
      Array.isArray(old) ? old.filter((r) => r._id !== record._id) : old
    );
    try {
      await axios.post(`/admin/borrows/${record._id}/return`);
      toast.success(`"${record.bookName}" returned`);
      refetchBorrows();
      refetchBooks();
      refetchStats();
    } catch (error) {
      toast.error(
        error?.response?.data?.error ||
          "Could not return the book. Please try again."
      );
      refetchBorrows();
    } finally {
      setReturningId(null);
    }
  };

  // Nudge the borrower about an overdue/due-soon loan (server allows
  // one reminder per borrow per day).
  const [remindingId, setRemindingId] = useState(null);
  const handleSendReminder = async (record) => {
    setRemindingId(record._id);
    try {
      await axios.post(`/admin/borrows/${record._id}/remind`);
      toast.success(`Reminder sent to ${record.email}`);
    } catch (error) {
      toast.error(
        error?.response?.data?.error ||
          "Could not send the reminder. Please try again."
      );
    } finally {
      setRemindingId(null);
    }
  };

  // Decide a book request (librarian/admin only): mark it fulfilled,
  // reject it, or reopen a decided one back to pending.
  const handleRequestStatus = async (request, status) => {
    setUpdatingRequestId(request._id);
    try {
      await axios.patch(`/admin/book-requests/${request._id}`, { status });
      toast.success(
        status === "fulfilled"
          ? `"${request.title}" marked as fulfilled`
          : status === "rejected"
          ? `"${request.title}" rejected`
          : `"${request.title}" reopened`
      );
      refetchBookRequests();
    } catch (error) {
      toast.error(
        error?.response?.data?.error ||
          "Could not update the book request. Please try again."
      );
    } finally {
      setUpdatingRequestId(null);
    }
  };

  // Delete a book request (librarian/admin only).
  const handleDeleteRequest = async (request) => {
    setPendingDeleteRequest(null);
    setDeletingRequestId(request._id);
    // Optimistic: drop the row from the table immediately (see
    // handleDeleteBook).
    queryClient.setQueryData(["adminBookRequests"], (old) =>
      Array.isArray(old) ? old.filter((r) => r._id !== request._id) : old
    );
    try {
      await axios.delete(`/book-requests/${request._id}`);
      toast.success(`Request for "${request.title}" deleted`);
      refetchBookRequests();
    } catch (error) {
      toast.error(
        error?.response?.data?.error ||
          "Could not delete the book request. Please try again."
      );
      refetchBookRequests();
    } finally {
      setDeletingRequestId(null);
    }
  };

  const handleRetry = () => {
    refetchStats();
    refetchBooks();
    refetchBorrows();
    refetchCategories();
    refetchAdminUsers();
    refetchBookRequests();
  };

  if (profileLoading) {
    return (
      <div className="flex justify-center my-48">
        <CircularProgress size={48} />
      </div>
    );
  }

  // UI-only gating — the server enforces who can use the dashboard.
  if (!canManageBooks) {
    return (
      <div className="my-48 text-center">
        <p className="text-2xl font-bold">Librarians and admins only</p>
        <p className="mt-2">
          Only librarians and admins can access the dashboard.
        </p>
        <Button
          component={Link}
          to="/all-book"
          variant="contained"
          size="small"
          sx={{ mt: 2 }}
        >
          Browse books
        </Button>
      </div>
    );
  }

  if (
    statsLoading ||
    booksLoading ||
    borrowsLoading ||
    categoriesLoading ||
    adminUsersLoading
  ) {
    return (
      <div className="flex justify-center my-48">
        <CircularProgress size={48} />
      </div>
    );
  }

  if (
    statsError ||
    booksError ||
    borrowsError ||
    categoriesError ||
    adminUsersError
  ) {
    return (
      <div className="my-48 text-center">
        <p className="text-2xl font-bold">Could not load the dashboard</p>
        <Button
          variant="contained"
          size="small"
          onClick={handleRetry}
          sx={{ mt: 2 }}
        >
          Try again
        </Button>
      </div>
    );
  }

  const statCards = [
    { label: "Total books", value: stats?.totalBooks ?? 0 },
    { label: "Total copies", value: stats?.totalCopies ?? 0 },
    { label: "Active borrows", value: stats?.activeBorrows ?? 0 },
    {
      label: "Overdue",
      value: stats?.overdueBorrows ?? 0,
      valueColor: stats?.overdueBorrows > 0 ? "error.main" : undefined,
    },
    { label: "Total users", value: stats?.totalUsers ?? 0 },
    {
      label: "Out of stock",
      value: stats?.outOfStockBooks ?? 0,
      valueColor: stats?.outOfStockBooks > 0 ? "warning.main" : undefined,
    },
  ];

  return (
    <DashboardLayout active={section} onSectionChange={changeSection}>
      <h1 className="text-3xl sm:text-4xl text-center font-bold playfair">
        <Box component="span" sx={{ color: "secondary.main" }}>
          Library
        </Box>{" "}
        Dashboard
      </h1>

      {/* Overview: the stat cards. */}
      {section === "overview" && (
        <>
          <h2 className="text-2xl font-bold playfair mt-6">Overview</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4 mt-4">
            {statCards.map((card) => (
              <Card key={card.label}>
                <CardContent sx={{ p: 2, "&:last-child": { pb: 2 } }}>
                  <Typography variant="body2" color="text.secondary">
                    {card.label}
                  </Typography>
                  <Typography
                    variant="h4"
                    component="p"
                    sx={{
                      fontSize: "1.875rem",
                      fontWeight: 700,
                      color: card.valueColor || "text.primary",
                    }}
                  >
                    {card.value}
                  </Typography>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Demand insights: what members actually borrow — the most
              borrowed books and borrows per category (from the stats
              response; counts cover every borrow, active + history,
              for books still in the library). */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4 mt-4 mb-6">
            <Card elevation={4}>
              <CardContent sx={{ p: { xs: 2, sm: 4 } }}>
                <Typography variant="h6" component="h3" gutterBottom>
                  Most borrowed books
                </Typography>
                {(stats?.mostBorrowed || []).length === 0 ? (
                  <p className="opacity-70">
                    No borrows yet. When members borrow books, the most
                    borrowed ones will show here.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {stats.mostBorrowed.map((entry, index) => (
                      <Box key={entry.bookId}>
                        <div className="flex items-center gap-2">
                          <span className="font-bold opacity-60 w-5">
                            {index + 1}.
                          </span>
                          <Link
                            to={`/books-details/${entry.bookId}`}
                            className="font-medium"
                          >
                            {entry.bookName}
                          </Link>
                          <Chip
                            label={`${entry.count} ${
                              entry.count === 1 ? "borrow" : "borrows"
                            }`}
                            color="primary"
                            size="small"
                            sx={{ ml: "auto" }}
                          />
                        </div>
                        <div className="text-sm opacity-70 ml-7">
                          by {entry.author}
                        </div>
                        <LinearProgress
                          variant="determinate"
                          value={
                            (entry.count / stats.mostBorrowed[0].count) * 100
                          }
                          sx={{
                            height: 6,
                            borderRadius: 3,
                            mt: 1,
                            ml: 3.5,
                          }}
                        />
                      </Box>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
            <Card elevation={4}>
              <CardContent sx={{ p: { xs: 2, sm: 4 } }}>
                <Typography variant="h6" component="h3" gutterBottom>
                  Borrows by category
                </Typography>
                {(stats?.borrowsByCategory || []).length === 0 ? (
                  <p className="opacity-70">
                    No borrows yet. When members borrow books, the
                    categories they read most will show here.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {stats.borrowsByCategory.map((entry) => (
                      <Box key={entry.category}>
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/books-category/${entry.category}`}
                            className="font-medium"
                          >
                            {entry.category}
                          </Link>
                          <Chip
                            label={`${entry.count} ${
                              entry.count === 1 ? "borrow" : "borrows"
                            }`}
                            color="primary"
                            size="small"
                            sx={{ ml: "auto" }}
                          />
                        </div>
                        <LinearProgress
                          variant="determinate"
                          value={
                            (entry.count /
                              stats.borrowsByCategory[0].count) *
                            100
                          }
                          sx={{
                            height: 6,
                            borderRadius: 3,
                            mt: 1,
                          }}
                        />
                      </Box>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Restock card: books with 0 or 1 copy left, so staff can
              spot what needs restocking without scanning the whole
              Books table. Edit opens the book form to raise stock. */}
          <Card elevation={4} sx={{ mb: 6 }}>
            <CardContent sx={{ p: { xs: 2, sm: 4 } }}>
              <Typography variant="h6" component="h3" gutterBottom>
                Low stock — restock needed
              </Typography>
              {lowStockBooks.length === 0 ? (
                <p className="opacity-70">
                  Every book has at least 2 copies in stock. Nothing to
                  restock right now.
                </p>
              ) : (
                <div className="space-y-3">
                  {lowStockBooks.map((book) => (
                    <Box key={book._id}>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/books-details/${book._id}`}
                          className="font-medium"
                        >
                          {book.name}
                        </Link>
                        <Chip
                          label={
                            Number(book.quantity) <= 0
                              ? "Out of stock"
                              : "1 left"
                          }
                          color={
                            Number(book.quantity) <= 0 ? "error" : "warning"
                          }
                          size="small"
                        />
                        <Button
                          component={Link}
                          to={`/books-update/${book._id}`}
                          size="small"
                          variant="outlined"
                          startIcon={<EditIcon />}
                          sx={{ ml: "auto" }}
                        >
                          Edit
                        </Button>
                      </div>
                      <div className="text-sm opacity-70">
                        by {book.author}
                      </div>
                    </Box>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Catalogue completeness: books missing optional metadata,
              worst first, so staff can finish entries via Edit. */}
          <Card elevation={4} sx={{ mb: 6 }}>
            <CardContent sx={{ p: { xs: 2, sm: 4 } }}>
              <Typography variant="h6" component="h3" gutterBottom>
                Catalogue completeness
              </Typography>
              {completeness.incompleteCount === 0 ? (
                <p className="opacity-70">
                  Every book has complete catalogue details. Nothing to
                  fill in.
                </p>
              ) : (
                <>
                  <p className="opacity-70">
                    {completeness.complete} of {completeness.total} books
                    are complete. Missing across the catalogue:{" "}
                    {completeness.fieldCounts
                      .filter((field) => field.missing > 0)
                      .map((field) => `${field.label} (${field.missing})`)
                      .join(", ")}
                    .
                  </p>
                  <div className="space-y-3 mt-3">
                    {completeness.worst.map(({ book, missing }) => (
                      <Box key={book._id}>
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/books-details/${book._id}`}
                            className="font-medium"
                          >
                            {book.name}
                          </Link>
                          <Chip
                            label={`${missing.length} missing`}
                            color="warning"
                            size="small"
                          />
                          <Button
                            component={Link}
                            to={`/books-update/${book._id}`}
                            size="small"
                            variant="outlined"
                            startIcon={<EditIcon />}
                            sx={{ ml: "auto" }}
                          >
                            Edit
                          </Button>
                        </div>
                        <div className="text-sm opacity-70">
                          Missing:{" "}
                          {missing.map((field) => field.label).join(", ")}
                        </div>
                      </Box>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* Books: searchable list. Stock is read-only here — use Edit
          to change it. */}
      {section === "books" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-6">
            <h2 className="text-2xl font-bold playfair">Books</h2>
        <Button
          component={Link}
          to="/add-book"
          variant="contained"
          size="small"
        >
          Add Book
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2 mt-4">
        <TextField
          type="text"
          size="small"
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setBooksPage(1);
          }}
          placeholder="Search by title, author or category"
          sx={{ width: "100%", maxWidth: "28rem" }}
        />
        {searchTerm && (
          <Button
            variant="outlined"
            size="small"
            onClick={() => {
              setSearchTerm("");
              setBooksPage(1);
            }}
          >
            Clear
          </Button>
        )}
        <Button
          variant="outlined"
          size="small"
          startIcon={<DownloadIcon />}
          onClick={handleExportBooks}
          disabled={displayBooks.length === 0}
          sx={{ ml: "auto" }}
        >
          Export CSV
        </Button>
      </div>
      {books.length > 0 && (
        <p className="mt-3 poppins">
          Showing {booksPaging.rangeStart}–{booksPaging.rangeEnd} of{" "}
          {displayBooks.length} books
          {searchTerm.trim() !== "" && ` (${books.length} total)`}
        </p>
      )}
      <Card elevation={4} className="mt-4 mb-6">
        <CardContent
          sx={{
            p: { xs: 2, sm: 4 },
            "&:last-child": { pb: { xs: 2, sm: 4 } },
          }}
        >
          {books.length === 0 ? (
            <p className="text-center my-8 opacity-70">No books yet.</p>
          ) : displayBooks.length === 0 ? (
            <div className="text-center my-8">
              <p className="text-xl font-bold">No books match your search</p>
              <p className="mt-2 poppins">
                Try a different title, author or category.
              </p>
              <Button
                variant="contained"
                size="small"
                onClick={() => {
                  setSearchTerm("");
                  setBooksPage(1);
                }}
                sx={{ mt: 2 }}
              >
                Clear Search
              </Button>
            </div>
          ) : (
            <>
              {/* Mobile: stacked cards (a 5-column table does not fit). */}
              <div className="md:hidden space-y-3">
                {booksPaging.pageItems.map((book) => (
                  <Box
                    key={book._id}
                    sx={{
                      borderRadius: 2,
                      border: 1,
                      borderColor: "divider",
                      p: 1.5,
                    }}
                  >
                    <p className="font-medium">{book.name}</p>
                    <p className="text-sm opacity-70">
                      by {book.author} · {book.category}
                    </p>
                    <div className="mt-3 flex items-center gap-2">
                      <span className="text-sm opacity-70">Stock:</span>
                      <StockDisplay book={book} />
                    </div>
                    <div className="flex flex-wrap gap-2 mt-3">
                      <Button
                        component={Link}
                        to={`/books-update/${book._id}`}
                        variant="outlined"
                        size="small"
                        startIcon={<EditIcon />}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="outlined"
                        color="error"
                        size="small"
                        startIcon={<DeleteIcon />}
                        onClick={() => setPendingDeleteBook(book)}
                        disabled={deletingId === book._id}
                      >
                        {deletingId === book._id ? "Deleting..." : "Delete"}
                      </Button>
                    </div>
                  </Box>
                ))}
              </div>
              {/* Desktop: the full table. */}
              <TableContainer className="hidden md:block">
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Title</TableCell>
                      <TableCell>Author</TableCell>
                      <TableCell>Category</TableCell>
                      <TableCell>Stock</TableCell>
                      {/* Sticky Actions column: on narrow screens the table
                          scrolls horizontally, but Edit/Delete stay pinned
                          on the right instead of sliding out of view. */}
                      <TableCell
                        sx={{
                          position: "sticky",
                          right: 0,
                          backgroundColor: "background.paper",
                          borderLeft: "1px solid",
                          borderColor: "divider",
                          zIndex: 1,
                        }}
                      >
                        Actions
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  {/* No zebra striping: positional stripes flip for every
                      row below a deleted one, so the whole table flashes
                      on every delete. The row dividers separate the rows. */}
                  <TableBody>
                    {booksPaging.pageItems.map((book) => (
                      <TableRow key={book._id}>
                        <TableCell sx={{ fontWeight: 500 }}>
                          {book.name}
                        </TableCell>
                        <TableCell>{book.author}</TableCell>
                        <TableCell>{book.category}</TableCell>
                        <TableCell>
                          <StockDisplay book={book} />
                        </TableCell>
                        <TableCell
                          sx={{
                            position: "sticky",
                            right: 0,
                            backgroundColor: "background.paper",
                            borderLeft: "1px solid",
                            borderColor: "divider",
                          }}
                        >
                          <div className="flex flex-wrap gap-2">
                            <Button
                              component={Link}
                              to={`/books-update/${book._id}`}
                              variant="outlined"
                              size="small"
                              startIcon={<EditIcon />}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="outlined"
                              color="error"
                              size="small"
                              startIcon={<DeleteIcon />}
                              onClick={() => setPendingDeleteBook(book)}
                              disabled={deletingId === book._id}
                            >
                              {deletingId === book._id
                                ? "Deleting..."
                                : "Delete"}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </>
          )}
        </CardContent>
      </Card>
      {booksPaging.totalPages > 1 && (
        <Box sx={{ display: "flex", justifyContent: "center", my: 3 }}>
          <Pagination
            count={booksPaging.totalPages}
            page={booksPaging.currentPage}
            onChange={(_event, page) => setBooksPage(page)}
            color="primary"
            aria-label="Books pages"
          />
        </Box>
      )}
        </>
      )}

      {/* Categories: searchable table with add, edit and delete. */}
      {section === "categories" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-6">
            <h2 className="text-2xl font-bold playfair">Categories</h2>
            <Button
              variant="contained"
              size="small"
              onClick={() =>
                setCategoryDialog({ open: true, category: null })
              }
            >
              Add Category
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-4">
            <TextField
              type="text"
              size="small"
              value={categorySearch}
              onChange={(e) => {
                setCategorySearch(e.target.value);
                setCategoriesPage(1);
              }}
              placeholder="Search categories by name"
              sx={{ width: "100%", maxWidth: "28rem" }}
            />
            {categorySearch && (
              <Button
                variant="outlined"
                size="small"
                onClick={() => {
                  setCategorySearch("");
                  setCategoriesPage(1);
                }}
              >
                Clear
              </Button>
            )}
          </div>
          {categories.length > 0 && (
            <p className="mt-3 poppins">
              Showing {categoriesPaging.rangeStart}–
              {categoriesPaging.rangeEnd} of {displayCategories.length}{" "}
              categories
              {categorySearch.trim() !== "" &&
                ` (${categories.length} total)`}
            </p>
          )}
          <Card elevation={4} className="mt-4 mb-6">
            <CardContent
              sx={{
                p: { xs: 2, sm: 4 },
                "&:last-child": { pb: { xs: 2, sm: 4 } },
              }}
            >
              {categories.length === 0 ? (
                <p className="text-center my-8 opacity-70">
                  No categories yet.
                </p>
              ) : displayCategories.length === 0 ? (
                <div className="text-center my-8">
                  <p className="text-xl font-bold">
                    No categories match your search
                  </p>
                  <Button
                    variant="contained"
                    size="small"
                    onClick={() => {
                      setCategorySearch("");
                      setCategoriesPage(1);
                    }}
                    sx={{ mt: 2 }}
                  >
                    Clear Search
                  </Button>
                </div>
              ) : (
                <>
                  {/* Mobile: stacked cards. */}
                  <div className="md:hidden space-y-3">
                    {categoriesPaging.pageItems.map((category) => (
                      <Box
                        key={category._id}
                        sx={{
                          borderRadius: 2,
                          border: 1,
                          borderColor: "divider",
                          p: 1.5,
                          display: "flex",
                          alignItems: "center",
                          gap: 2,
                        }}
                      >
                        <SafeImage
                          src={category.image}
                          alt={`${category.name} category image`}
                          className="h-12 w-16 object-cover rounded shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="font-medium">{category.name}</p>
                          <p className="text-sm opacity-70">
                            {booksPerCategory[category.name] || 0} books
                          </p>
                          <div className="flex flex-wrap gap-2 mt-2">
                            <Button
                              variant="outlined"
                              size="small"
                              startIcon={<EditIcon />}
                              onClick={() =>
                                setCategoryDialog({
                                  open: true,
                                  category,
                                })
                              }
                            >
                              Edit
                            </Button>
                            <Button
                              variant="outlined"
                              color="error"
                              size="small"
                              startIcon={<DeleteIcon />}
                              onClick={() => setPendingDeleteCategory(category)}
                              disabled={
                                deletingCategoryId === category._id
                              }
                            >
                              {deletingCategoryId === category._id
                                ? "Deleting..."
                                : "Delete"}
                            </Button>
                          </div>
                        </div>
                      </Box>
                    ))}
                  </div>
                  {/* Desktop: the full table. */}
                  <TableContainer className="hidden md:block">
                    <Table>
                      <TableHead>
                        <TableRow>
                          <TableCell>Image</TableCell>
                          <TableCell>Category</TableCell>
                          <TableCell>Books</TableCell>
                          <TableCell>Actions</TableCell>
                        </TableRow>
                      </TableHead>
                      {/* No zebra striping here either (see the books
                          table): positional stripes flash on delete. */}
                      <TableBody>
                        {categoriesPaging.pageItems.map((category) => (
                          <TableRow key={category._id}>
                            <TableCell>
                              <SafeImage
                                src={category.image}
                                alt={`${category.name} category image`}
                                className="h-12 w-16 object-cover rounded"
                              />
                            </TableCell>
                            <TableCell sx={{ fontWeight: 500 }}>
                              {category.name}
                            </TableCell>
                            <TableCell>
                              {booksPerCategory[category.name] || 0}
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-2">
                                <Button
                                  variant="outlined"
                                  size="small"
                                  startIcon={<EditIcon />}
                                  onClick={() =>
                                    setCategoryDialog({
                                      open: true,
                                      category,
                                    })
                                  }
                                >
                                  Edit
                                </Button>
                                <Button
                                  variant="outlined"
                                  color="error"
                                  size="small"
                                  startIcon={<DeleteIcon />}
                                  onClick={() =>
                                    setPendingDeleteCategory(category)
                                  }
                                  disabled={
                                    deletingCategoryId === category._id
                                  }
                                >
                                  {deletingCategoryId === category._id
                                    ? "Deleting..."
                                    : "Delete"}
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </>
              )}
            </CardContent>
          </Card>
          {categoriesPaging.totalPages > 1 && (
            <Box sx={{ display: "flex", justifyContent: "center", my: 3 }}>
              <Pagination
                count={categoriesPaging.totalPages}
                page={categoriesPaging.currentPage}
                onChange={(_event, page) => setCategoriesPage(page)}
                color="primary"
                aria-label="Categories pages"
              />
            </Box>
          )}
        </>
      )}

      {/* Active borrows across all users, with per-user tracking. */}
      {section === "borrows" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-6">
            <h2 className="text-2xl font-bold playfair">
              Active Borrows
              <span className="text-base font-normal opacity-70 ml-2">
                ({borrows.length})
              </span>
            </h2>
            <Button
              variant="contained"
              size="small"
              onClick={() => setLendDialogOpen(true)}
            >
              Lend a Book
            </Button>
          </div>
          {/* Tracking: who is holding books, how many, and the earliest
              due date per borrower. */}
          {borrowerSummary.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 mt-4">
              {borrowerSummary.map((borrower) => (
                <Card key={borrower.email} elevation={2}>
                  <CardContent sx={{ p: 2, "&:last-child": { pb: 2 } }}>
                    <Typography variant="subtitle1" fontWeight={600}>
                      {userNameByEmail[borrower.email] || borrower.email}
                    </Typography>
                    {/* Only show the email line when a real display name
                        exists — otherwise the email would print twice. */}
                    {userNameByEmail[borrower.email] &&
                      userNameByEmail[borrower.email] !== borrower.email && (
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          className="break-all"
                        >
                          {borrower.email}
                        </Typography>
                      )}
                    <Typography variant="body2" sx={{ mt: 1 }}>
                      Holding {borrower.count}{" "}
                      {borrower.count === 1 ? "book" : "books"}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Earliest due: {borrower.earliestDue || "—"}
                    </Typography>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
          {/* Search + due-status filter for the active borrows list. */}
          {borrows.length > 0 && (
            <Box className="flex flex-wrap items-center mt-4 gap-2">
              <TextField
                type="text"
                size="small"
                value={borrowSearch}
                onChange={(e) => {
                  setBorrowSearch(e.target.value);
                  setBorrowsPage(1);
                }}
                placeholder="Search by book, author or borrower"
                sx={{ flexGrow: 1, maxWidth: "28rem" }}
              />
              {borrowSearch && (
                <Button
                  variant="outlined"
                  size="small"
                  onClick={() => {
                    setBorrowSearch("");
                    setBorrowsPage(1);
                  }}
                >
                  Clear
                </Button>
              )}
              <FormControl size="small" sx={{ minWidth: "12rem" }}>
                <InputLabel id="borrow-status-label">Status</InputLabel>
                <Select
                  labelId="borrow-status-label"
                  value={borrowStatusFilter}
                  label="Status"
                  onChange={(event) => {
                    setBorrowStatusFilter(event.target.value);
                    setBorrowsPage(1);
                  }}
                >
                  {BORROW_STATUS_OPTIONS.map((option) => (
                    <MenuItem key={option.value} value={option.value}>
                      {option.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <Button
                variant="outlined"
                size="small"
                startIcon={<DownloadIcon />}
                onClick={handleExportBorrows}
                disabled={displayBorrows.length === 0}
                sx={{ ml: "auto" }}
              >
                Export CSV
              </Button>
            </Box>
          )}
          {displayBorrows.length > 0 && (
            <p className="mt-4 poppins">
              Showing {borrowsPaging.rangeStart}–{borrowsPaging.rangeEnd} of{" "}
              {displayBorrows.length} active borrows
              {displayBorrows.length !== borrows.length &&
                ` (${borrows.length} total)`}
            </p>
          )}
      <Card elevation={4} className="mt-4 mb-6">
        <CardContent
          sx={{
            p: { xs: 2, sm: 4 },
            "&:last-child": { pb: { xs: 2, sm: 4 } },
          }}
        >
          {borrows.length === 0 ? (
            <p className="text-center my-8 opacity-70">
              No books are currently borrowed.
            </p>
          ) : displayBorrows.length === 0 ? (
            <Box className="text-center my-8">
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                No active borrows match your search
              </Typography>
              <Typography sx={{ mt: 1 }}>
                Try a different book, author, borrower or status.
              </Typography>
              <Button
                variant="contained"
                size="small"
                sx={{ mt: 2 }}
                onClick={() => {
                  setBorrowSearch("");
                  setBorrowStatusFilter("all");
                  setBorrowsPage(1);
                }}
              >
                Clear filters
              </Button>
            </Box>
          ) : (
            <>
              {/* Mobile: stacked cards (a 6-column table does not fit). */}
              <div className="md:hidden space-y-3">
                {borrowsPaging.pageItems.map((record) => {
                  const status = getDueStatus(record);
                  const borderColor =
                    status === "overdue"
                      ? "error.main"
                      : status === "due-soon"
                      ? "warning.main"
                      : "divider";
                  return (
                    <Box
                      key={record._id}
                      sx={{
                        borderRadius: 2,
                        border: 1,
                        borderLeft: 4,
                        borderColor,
                        p: 1.5,
                      }}
                    >
                      <div className="flex justify-between items-start gap-2">
                        <div className="font-medium">{record.bookName}</div>
                        <DueBadge record={record} />
                      </div>
                      <div className="text-sm opacity-70">
                        by {record.author}
                      </div>
                      <div className="text-sm mt-2 space-y-0.5">
                        <p className="break-all">
                          Borrower: {record.email || "—"}
                        </p>
                        <p>Borrowed: {record.borrowedDate || "—"}</p>
                        <p>Due: {record.retunDate || "—"}</p>
                      </div>
                      <div className="flex flex-wrap gap-2 mt-3">
                        <Button
                          variant="outlined"
                          size="small"
                          startIcon={<EditIcon />}
                          onClick={() =>
                            setEditReturnDialog({ open: true, record })
                          }
                        >
                          Edit date
                        </Button>
                        <Button
                          variant="outlined"
                          color="success"
                          size="small"
                          startIcon={<CheckIcon />}
                          onClick={() => setPendingMarkReturned(record)}
                          disabled={returningId === record._id}
                        >
                          {returningId === record._id
                            ? "Returning..."
                            : "Mark returned"}
                        </Button>
                        {(status === "overdue" || status === "due-soon") && (
                          <Button
                            variant="outlined"
                            color="warning"
                            size="small"
                            onClick={() => handleSendReminder(record)}
                            disabled={remindingId === record._id}
                          >
                            {remindingId === record._id
                              ? "Sending..."
                              : "Send reminder"}
                          </Button>
                        )}
                      </div>
                    </Box>
                  );
                })}
              </div>
              {/* Desktop: the full table. Overdue rows are red,
                  due-soon rows are amber. */}
              <TableContainer className="hidden md:block">
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Book</TableCell>
                      <TableCell>Borrower</TableCell>
                      <TableCell>Borrowed</TableCell>
                      <TableCell>Due</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell>Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {borrowsPaging.pageItems.map((record) => {
                      const status = getDueStatus(record);
                      // Theme-aware row tint: a soft red/amber wash that
                      // reads in both light and dark mode.
                      const rowBg =
                        status === "overdue"
                          ? (theme) =>
                              theme.palette.mode === "dark"
                                ? "rgba(244, 67, 54, 0.25)"
                                : "rgba(244, 67, 54, 0.06)"
                          : status === "due-soon"
                          ? (theme) =>
                              theme.palette.mode === "dark"
                                ? "rgba(255, 152, 0, 0.25)"
                                : "rgba(255, 152, 0, 0.08)"
                          : undefined;
                      return (
                        <TableRow
                          key={record._id}
                          sx={{ backgroundColor: rowBg }}
                        >
                          <TableCell>
                            <div className="font-medium">
                              {record.bookName}
                            </div>
                            <div className="text-sm opacity-70">
                              by {record.author}
                            </div>
                          </TableCell>
                          <TableCell className="break-all">
                            {record.email}
                          </TableCell>
                          <TableCell>{record.borrowedDate || "—"}</TableCell>
                          <TableCell>{record.retunDate || "—"}</TableCell>
                          <TableCell>
                            <DueBadge record={record} />
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-2">
                              <Button
                                variant="outlined"
                                size="small"
                                startIcon={<EditIcon />}
                                onClick={() =>
                                  setEditReturnDialog({
                                    open: true,
                                    record,
                                  })
                                }
                              >
                                Edit date
                              </Button>
                              <Button
                                variant="outlined"
                                color="success"
                                size="small"
                                startIcon={<CheckIcon />}
                                onClick={() => setPendingMarkReturned(record)}
                                disabled={returningId === record._id}
                              >
                                {returningId === record._id
                                  ? "Returning..."
                                  : "Mark returned"}
                              </Button>
                              {(getDueStatus(record) === "overdue" ||
                                getDueStatus(record) === "due-soon") && (
                                <Button
                                  variant="outlined"
                                  color="warning"
                                  size="small"
                                  onClick={() => handleSendReminder(record)}
                                  disabled={remindingId === record._id}
                                >
                                  {remindingId === record._id
                                    ? "Sending..."
                                    : "Send reminder"}
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </>
          )}
        </CardContent>
      </Card>
      {borrowsPaging.totalPages > 1 && (
        <Box sx={{ display: "flex", justifyContent: "center", my: 3 }}>
          <Pagination
            count={borrowsPaging.totalPages}
            page={borrowsPaging.currentPage}
            onChange={(_event, page) => setBorrowsPage(page)}
            color="primary"
            aria-label="Borrows pages"
          />
        </Box>
      )}
        </>
      )}

      {section === "requests" && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 mt-6">
            <h2 className="text-2xl font-bold playfair">
              Book Requests
              <span className="text-base font-normal opacity-70 ml-2">
                ({bookRequests.length}
                {pendingRequestsCount > 0 &&
                  `, ${pendingRequestsCount} pending`}
                )
              </span>
            </h2>
            <FormControl size="small" sx={{ minWidth: "10rem" }}>
              <InputLabel id="requests-filter-label">Status</InputLabel>
              <Select
                labelId="requests-filter-label"
                value={requestsFilter}
                label="Status"
                onChange={(event) => {
                  setRequestsFilter(event.target.value);
                  setRequestsPage(1);
                }}
              >
                <MenuItem value="all">All</MenuItem>
                <MenuItem value="pending">Pending</MenuItem>
                <MenuItem value="fulfilled">Fulfilled</MenuItem>
                <MenuItem value="rejected">Rejected</MenuItem>
              </Select>
            </FormControl>
          </div>
          {bookRequests.length > 0 && (
            <p className="mt-4 poppins">
              Showing {requestsPaging.rangeStart}–{requestsPaging.rangeEnd}{" "}
              of {displayRequests.length} requests
            </p>
          )}
          <Card elevation={4} className="mt-4 mb-6">
            <CardContent
              sx={{
                p: { xs: 2, sm: 4 },
                "&:last-child": { pb: { xs: 2, sm: 4 } },
              }}
            >
              {bookRequestsLoading ? (
                <div className="flex justify-center my-8">
                  <CircularProgress size={48} />
                </div>
              ) : bookRequestsError ? (
                <div className="text-center my-8">
                  <p className="font-bold">
                    Could not load the book requests
                  </p>
                  <Button
                    variant="contained"
                    size="small"
                    onClick={() => refetchBookRequests()}
                    sx={{ mt: 2 }}
                  >
                    Try again
                  </Button>
                </div>
              ) : displayRequests.length === 0 ? (
                <p className="text-center my-8 opacity-70">
                  {requestsFilter === "all"
                    ? "No book requests yet. When a member asks for a book the library doesn't own, it shows up here."
                    : `No ${requestsFilter} requests.`}
                </p>
              ) : (
                <>
                  {/* Mobile: stacked cards (a 5-column table does not fit). */}
                  <div className="md:hidden space-y-3">
                    {requestsPaging.pageItems.map((request) => (
                      <Box
                        key={request._id}
                        sx={{
                          borderRadius: 2,
                          border: 1,
                          borderColor: "divider",
                          p: 1.5,
                        }}
                      >
                        <div className="flex justify-between items-start gap-2">
                          <div className="font-medium">{request.title}</div>
                          <RequestStatusChip status={request.status} />
                        </div>
                        <div className="text-sm opacity-70">
                          by {request.author}
                        </div>
                        {request.notes && (
                          <div className="text-sm mt-1">{request.notes}</div>
                        )}
                        <div className="text-sm mt-2 space-y-0.5">
                          <p className="break-all">
                            Requested by:{" "}
                            {request.requesterName || request.email}
                          </p>
                          <p>
                            Requested:{" "}
                            {request.createdAt
                              ? new Date(
                                  request.createdAt
                                ).toLocaleDateString()
                              : "—"}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2 mt-3">
                          {request.status === "pending" ? (
                            <>
                              <Button
                                variant="outlined"
                                color="success"
                                size="small"
                                startIcon={<CheckIcon />}
                                onClick={() =>
                                  handleRequestStatus(request, "fulfilled")
                                }
                                disabled={
                                  updatingRequestId === request._id
                                }
                              >
                                Mark fulfilled
                              </Button>
                              <Button
                                variant="outlined"
                                color="error"
                                size="small"
                                startIcon={<CloseIcon />}
                                onClick={() =>
                                  handleRequestStatus(request, "rejected")
                                }
                                disabled={
                                  updatingRequestId === request._id
                                }
                              >
                                Reject
                              </Button>
                            </>
                          ) : (
                            <Button
                              variant="outlined"
                              size="small"
                              onClick={() =>
                                handleRequestStatus(request, "pending")
                              }
                              disabled={
                                updatingRequestId === request._id
                              }
                            >
                              Reopen
                            </Button>
                          )}
                          <Button
                            variant="outlined"
                            color="error"
                            size="small"
                            startIcon={<DeleteIcon />}
                            onClick={() => setPendingDeleteRequest(request)}
                            disabled={deletingRequestId === request._id}
                          >
                            Delete
                          </Button>
                        </div>
                      </Box>
                    ))}
                  </div>
                  {/* Desktop: the full table. */}
                  <TableContainer className="hidden md:block">
                    <Table>
                      <TableHead>
                        <TableRow>
                          <TableCell>Book</TableCell>
                          <TableCell>Requested by</TableCell>
                          <TableCell>Requested</TableCell>
                          <TableCell>Status</TableCell>
                          <TableCell>Actions</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {requestsPaging.pageItems.map((request) => (
                          <TableRow key={request._id}>
                            <TableCell>
                              <div className="font-medium">
                                {request.title}
                              </div>
                              <div className="text-sm opacity-70">
                                by {request.author}
                              </div>
                              {request.notes && (
                                <div className="text-sm mt-1">
                                  {request.notes}
                                </div>
                              )}
                            </TableCell>
                            <TableCell className="break-all">
                              {request.requesterName || request.email}
                              {request.requesterName &&
                                request.requesterName !== request.email && (
                                  <div className="text-sm opacity-70">
                                    {request.email}
                                  </div>
                                )}
                            </TableCell>
                            <TableCell>
                              {request.createdAt
                                ? new Date(
                                    request.createdAt
                                  ).toLocaleDateString()
                                : "—"}
                            </TableCell>
                            <TableCell>
                              <RequestStatusChip status={request.status} />
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-2">
                                {request.status === "pending" ? (
                                  <>
                                    <Button
                                      variant="outlined"
                                      color="success"
                                      size="small"
                                      startIcon={<CheckIcon />}
                                      onClick={() =>
                                        handleRequestStatus(
                                          request,
                                          "fulfilled"
                                        )
                                      }
                                      disabled={
                                        updatingRequestId === request._id
                                      }
                                    >
                                      Mark fulfilled
                                    </Button>
                                    <Button
                                      variant="outlined"
                                      color="error"
                                      size="small"
                                      startIcon={<CloseIcon />}
                                      onClick={() =>
                                        handleRequestStatus(
                                          request,
                                          "rejected"
                                        )
                                      }
                                      disabled={
                                        updatingRequestId === request._id
                                      }
                                    >
                                      Reject
                                    </Button>
                                  </>
                                ) : (
                                  <Button
                                    variant="outlined"
                                    size="small"
                                    onClick={() =>
                                      handleRequestStatus(request, "pending")
                                    }
                                    disabled={
                                      updatingRequestId === request._id
                                    }
                                  >
                                    Reopen
                                  </Button>
                                )}
                                <Button
                                  variant="outlined"
                                  color="error"
                                  size="small"
                                  startIcon={<DeleteIcon />}
                                  onClick={() =>
                                    setPendingDeleteRequest(request)
                                  }
                                  disabled={
                                    deletingRequestId === request._id
                                  }
                                >
                                  Delete
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </>
              )}
            </CardContent>
          </Card>
          {requestsPaging.totalPages > 1 && (
            <Box sx={{ display: "flex", justifyContent: "center", my: 3 }}>
              <Pagination
                count={requestsPaging.totalPages}
                page={requestsPaging.currentPage}
                onChange={(_event, page) => setRequestsPage(page)}
                color="primary"
                aria-label="Book requests pages"
              />
            </Box>
          )}
        </>
      )}

      {/* Dialogs shared by the sections above. */}
      <CategoryFormDialog
        open={categoryDialog.open}
        onClose={() => setCategoryDialog({ open: false, category: null })}
        category={categoryDialog.category}
        onSaved={() => {
          refetchCategories();
          refetchBooks();
          refetchStats();
        }}
      />
      <LendBookDialog
        open={lendDialogOpen}
        onClose={() => setLendDialogOpen(false)}
        users={adminUsers}
        books={books}
        onSaved={() => {
          refetchBorrows();
          refetchBooks();
          refetchStats();
        }}
      />
      <EditReturnDateDialog
        open={editReturnDialog.open}
        onClose={() => setEditReturnDialog({ open: false, record: null })}
        record={editReturnDialog.record}
        onSaved={() => {
          refetchBorrows();
          refetchStats();
        }}
      />
      <ConfirmDialog
        open={Boolean(pendingDeleteBook)}
        onClose={() => setPendingDeleteBook(null)}
        onConfirm={() => handleDeleteBook(pendingDeleteBook)}
        title={`Delete "${pendingDeleteBook?.name}"?`}
        message="This permanently removes the book from the library. Books that are currently borrowed cannot be deleted."
        confirmLabel="Delete"
        confirmColor="error"
      />
      <ConfirmDialog
        open={Boolean(pendingDeleteCategory)}
        onClose={() => setPendingDeleteCategory(null)}
        onConfirm={() => handleDeleteCategory(pendingDeleteCategory)}
        title={`Delete "${pendingDeleteCategory?.name}"?`}
        message={
          (booksPerCategory[pendingDeleteCategory?.name] || 0) > 0
            ? `This category has ${booksPerCategory[pendingDeleteCategory.name]} book(s) — it cannot be deleted until they move to another category.`
            : "This permanently removes the category."
        }
        confirmLabel="Delete"
        confirmColor="error"
      />
      <ConfirmDialog
        open={Boolean(pendingMarkReturned)}
        onClose={() => setPendingMarkReturned(null)}
        onConfirm={() => handleMarkReturned(pendingMarkReturned)}
        title={`Mark "${pendingMarkReturned?.bookName}" returned?`}
        message={`Borrowed by ${pendingMarkReturned?.email}. The book quantity will be restored by 1.`}
        confirmLabel="Mark returned"
        confirmColor="success"
      />
      <ConfirmDialog
        open={Boolean(pendingDeleteRequest)}
        onClose={() => setPendingDeleteRequest(null)}
        onConfirm={() => handleDeleteRequest(pendingDeleteRequest)}
        title={`Delete the request for "${pendingDeleteRequest?.title}"?`}
        message="This permanently removes the book request."
        confirmLabel="Delete"
        confirmColor="error"
      />
    </DashboardLayout>
  );
};

export default Dashboard;
