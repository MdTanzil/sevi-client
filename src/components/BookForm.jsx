import { useMemo, useRef, useState } from "react";
import { PropTypes } from "prop-types";
import { Link } from "react-router-dom";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CircularProgress from "@mui/material/CircularProgress";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import SafeImage from "./SafeImage";
import ConfirmDialog from "./ConfirmDialog";
import findDuplicateBook from "../utils/findDuplicateBook";
import { fetchBookByIsbn } from "../utils/openLibraryBook";

const currentYear = new Date().getFullYear();

// An ISBN is 10 or 13 digits; hyphens and spaces are ignored.
const extractIsbnDigits = (value) => value.replace(/[\s-]/g, "");
const isIsbn = (digits) => /^\d{10}$/.test(digits) || /^\d{13}$/.test(digits);
const openLibraryCoverUrl = (digits) =>
  `https://covers.openlibrary.org/b/isbn/${digits}-L.jpg`;

const commonLanguages = [
  "English",
  "Bengali",
  "Hindi",
  "Spanish",
  "French",
  "German",
  "Arabic",
  "Chinese",
  "Portuguese",
  "Russian",
];

/**
 * Shared add / update book form. Used by AddBook and UpdateBook so both
 * pages stay visually identical. The five metadata fields (ISBN,
 * publisher, published year, language, pages) are optional; empty ones
 * are left out of the submitted book object.
 *
 * When existingBooks is passed (the Add Book page), the form warns
 * live if the ISBN or the title + author already exists in the
 * catalogue, and asks for confirmation before submitting a likely
 * duplicate — adding it anyway stays possible.
 *
 * A valid ISBN also auto-fills the cover and, from Open Library, any
 * still-empty title/author/publisher/year/pages fields. Typed values
 * are never overwritten.
 */
const BookForm = ({
  initialBook = {},
  categories = [],
  existingBooks = [],
  excludeBookId,
  isSubmitting = false,
  submitLabel = "Save Book",
  submittingLabel = "Saving...",
  onSubmit,
}) => {
  // ISBN and cover URL are controlled so the ISBN can auto-fill the
  // cover. Name and author are controlled so the duplicate warning
  // can react while typing. The rest of the form stays uncontrolled,
  // as before.
  const [bookName, setBookName] = useState(initialBook.name || "");
  const [authorName, setAuthorName] = useState(initialBook.author || "");
  const [isbn, setIsbn] = useState(initialBook.isbn || "");
  const [imageUrl, setImageUrl] = useState(initialBook.imageUrl || "");
  // Publisher/year/pages are controlled so the ISBN metadata
  // auto-fill can write into them.
  const [publisher, setPublisher] = useState(initialBook.publisher || "");
  const [publishedYear, setPublishedYear] = useState(
    initialBook.publishedYear ?? ""
  );
  const [pages, setPages] = useState(initialBook.pages ?? "");
  // ISBN lookup feedback shown under the ISBN field.
  const [isbnStatus, setIsbnStatus] = useState("");
  // Book waiting on the duplicate confirmation dialog.
  const [pendingBook, setPendingBook] = useState(null);

  const duplicate = useMemo(
    () =>
      findDuplicateBook(
        existingBooks,
        { name: bookName, author: authorName, isbn },
        excludeBookId
      ),
    [existingBooks, bookName, authorName, isbn, excludeBookId]
  );
  // Refs mirror the cover URL and whether it was auto-filled, so the
  // autofill guard sees the latest value even between keystrokes.
  const imageUrlRef = useRef(initialBook.imageUrl || "");
  const autoFilledRef = useRef(false);

  // Fill the cover from Open Library — but ONLY when the image field is
  // empty or was itself auto-filled, so a URL the user typed (or one
  // already saved) is never overwritten. The auto-filled flag matters
  // because a 13-digit ISBN passes through a valid 10-digit state while
  // typing: without it, the 10-digit URL would block the 13-digit one.
  const maybeAutofillCover = (isbnValue) => {
    const digits = extractIsbnDigits(isbnValue);
    if (
      isIsbn(digits) &&
      (!imageUrlRef.current.trim() || autoFilledRef.current)
    ) {
      const url = openLibraryCoverUrl(digits);
      setImageUrl(url);
      imageUrlRef.current = url;
      autoFilledRef.current = true;
    }
  };

  const handleIsbnChange = (e) => {
    const value = e.target.value;
    setIsbn(value);
    maybeAutofillCover(value);
    // Fetch details once a full 13-digit ISBN is typed. A 10-digit
    // ISBN is fetched on blur instead, because typing a 13-digit ISBN
    // passes through a valid 10-digit state on the way.
    if (/^\d{13}$/.test(extractIsbnDigits(value))) {
      maybeAutofillDetails(value);
    }
  };

  const handleIsbnBlur = () => {
    maybeAutofillCover(isbn);
    maybeAutofillDetails(isbn);
  };

  // Last ISBN whose details were fetched, seeded with the saved ISBN
  // so opening the edit form never triggers a lookup on its own.
  const fetchedIsbnRef = useRef(extractIsbnDigits(initialBook.isbn || ""));

  // Fill still-empty fields from Open Library; anything already typed
  // (or saved) is left exactly as it is.
  const maybeAutofillDetails = async (isbnValue) => {
    const digits = extractIsbnDigits(isbnValue);
    if (!isIsbn(digits) || fetchedIsbnRef.current === digits) return;
    fetchedIsbnRef.current = digits;
    setIsbnStatus("Looking up book details…");
    try {
      const details = await fetchBookByIsbn(digits);
      if (!details) {
        setIsbnStatus("No details found for this ISBN — please type them in.");
        return;
      }
      setBookName((prev) => (prev.trim() ? prev : details.title || prev));
      setAuthorName((prev) => (prev.trim() ? prev : details.author || prev));
      setPublisher((prev) => (prev.trim() ? prev : details.publisher || prev));
      setPublishedYear((prev) =>
        prev === "" || prev === null ? details.year || prev : prev
      );
      setPages((prev) =>
        prev === "" || prev === null ? details.pages || prev : prev
      );
      setIsbnStatus("Book details filled from Open Library — check before saving.");
    } catch {
      setIsbnStatus("Could not look up this ISBN — please type the details in.");
    }
  };

  // A URL the user types by hand is theirs — mark it so the autofill
  // never overwrites it on a later ISBN change.
  const handleImageChange = (e) => {
    const value = e.target.value;
    setImageUrl(value);
    imageUrlRef.current = value;
    autoFilledRef.current = false;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const form = e.target;
    const book = {
      name: form.bookName.value || "",
      author: form.authorName.value || "",
      quantity: form.bookQuantity.value || "",
      imageUrl: form.bookImageUrl.value || "",
      category: form.bookCategory.value || "",
      rating: form.bookRating.value || "",
      shortDescription: form.bookShortDescription.value || "",
    };

    // Optional metadata: only send fields that have a value.
    const isbn = form.bookIsbn.value.trim();
    if (isbn) book.isbn = isbn;
    const publisher = form.bookPublisher.value.trim();
    if (publisher) book.publisher = publisher;
    const publishedYear = form.bookPublishedYear.value;
    if (publishedYear !== "") book.publishedYear = Number(publishedYear);
    const language = form.bookLanguage.value.trim();
    if (language) book.language = language;
    const pages = form.bookPages.value;
    if (pages !== "") book.pages = Number(pages);

    // A likely duplicate needs one explicit confirmation — the
    // warning above the submit button already showed the existing
    // entry, so this only guards against adding it by accident.
    if (duplicate) {
      setPendingBook(book);
      return;
    }
    onSubmit(book);
  };

  const handleConfirmDuplicate = () => {
    const book = pendingBook;
    setPendingBook(null);
    if (book) onSubmit(book);
  };

  return (
    <Card sx={{ maxWidth: "56rem", mx: "auto", borderRadius: 4 }} elevation={6}>
      <Box
        component="form"
        onSubmit={handleSubmit}
        sx={{
          display: "flex",
          flexDirection: "column",
          gap: 3,
          p: { xs: 2, sm: 4 },
        }}
      >
        <section>
          <Typography
            component="h3"
            className="playfair"
            sx={{
              fontSize: "1.125rem",
              fontWeight: 600,
              borderBottom: 1,
              borderColor: "divider",
              pb: 1,
              mb: 2,
            }}
          >
            Basic Information
          </Typography>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <TextField
              type="text"
              label="Book Name"
              placeholder="Book Name"
              value={bookName}
              onChange={(e) => setBookName(e.target.value)}
              name="bookName"
              required
              fullWidth
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              type="text"
              label="Author Name"
              name="authorName"
              placeholder="Author Name"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              required
              fullWidth
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              select
              SelectProps={{ native: true }}
              label="Select Book Category"
              name="bookCategory"
              defaultValue={initialBook.category || ""}
              required
              fullWidth
              InputLabelProps={{ shrink: true }}
            >
              <option disabled value="">
                Pick category
              </option>
              {categories?.map((d) => (
                <option value={d.name} key={d._id}>
                  {d.name}
                </option>
              ))}
            </TextField>
            <TextField
              type="number"
              label="Book Rating (0 - 10)"
              name="bookRating"
              inputProps={{ min: 0, max: 10 }}
              defaultValue={initialBook.rating ?? ""}
              placeholder="Book Rating"
              required
              fullWidth
              InputLabelProps={{ shrink: true }}
            />
          </div>
        </section>

        <section>
          <Typography
            component="h3"
            className="playfair"
            sx={{
              fontSize: "1.125rem",
              fontWeight: 600,
              borderBottom: 1,
              borderColor: "divider",
              pb: 1,
              mb: 2,
            }}
          >
            Publication Details
          </Typography>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <TextField
              type="text"
              label="ISBN (optional)"
              name="bookIsbn"
              placeholder="e.g. 9780547928227"
              value={isbn}
              onChange={handleIsbnChange}
              onBlur={handleIsbnBlur}
              helperText={
                isbnStatus ||
                "Cover and book details will be filled automatically from Open Library"
              }
              fullWidth
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              type="text"
              label="Publisher (optional)"
              name="bookPublisher"
              placeholder="e.g. Penguin Books"
              value={publisher}
              onChange={(e) => setPublisher(e.target.value)}
              fullWidth
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              type="number"
              label="Published Year (optional)"
              name="bookPublishedYear"
              inputProps={{ min: 1000, max: currentYear }}
              placeholder={`e.g. ${currentYear}`}
              value={publishedYear}
              onChange={(e) => setPublishedYear(e.target.value)}
              fullWidth
              InputLabelProps={{ shrink: true }}
            />
            <div>
              <TextField
                type="text"
                label="Language (optional)"
                name="bookLanguage"
                inputProps={{ list: "book-languages" }}
                placeholder="e.g. English"
                defaultValue={initialBook.language || ""}
                fullWidth
                InputLabelProps={{ shrink: true }}
              />
              <datalist id="book-languages">
                {commonLanguages.map((lang) => (
                  <option value={lang} key={lang} />
                ))}
              </datalist>
            </div>
            <TextField
              type="number"
              label="Pages (optional)"
              name="bookPages"
              inputProps={{ min: 1 }}
              placeholder="e.g. 366"
              value={pages}
              onChange={(e) => setPages(e.target.value)}
              fullWidth
              InputLabelProps={{ shrink: true }}
            />
          </div>
        </section>

        <section>
          <Typography
            component="h3"
            className="playfair"
            sx={{
              fontSize: "1.125rem",
              fontWeight: 600,
              borderBottom: 1,
              borderColor: "divider",
              pb: 1,
              mb: 2,
            }}
          >
            Cover &amp; Stock
          </Typography>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <TextField
                type="text"
                label="Book Image Url"
                name="bookImageUrl"
                placeholder="Book Image Url"
                value={imageUrl}
                onChange={handleImageChange}
                required
                fullWidth
                InputLabelProps={{ shrink: true }}
              />
              {imageUrl.trim() && (
                <Box
                  sx={{ mt: 1, display: "flex", alignItems: "center", gap: 1 }}
                >
                  <SafeImage
                    src={imageUrl.trim()}
                    alt="Cover preview"
                    className="h-20 w-14 object-cover rounded"
                  />
                  <Typography variant="caption" color="text.secondary">
                    Cover preview
                  </Typography>
                </Box>
              )}
            </div>
            <TextField
              type="number"
              label="Quantity of the book"
              placeholder="Quantity of the book"
              defaultValue={initialBook.quantity ?? ""}
              inputProps={{ min: 0 }}
              name="bookQuantity"
              required
              fullWidth
              InputLabelProps={{ shrink: true }}
            />
          </div>
        </section>

        <section>
          <Typography
            component="h3"
            className="playfair"
            sx={{
              fontSize: "1.125rem",
              fontWeight: 600,
              borderBottom: 1,
              borderColor: "divider",
              pb: 1,
              mb: 2,
            }}
          >
            Description
          </Typography>
          <TextField
            label="Book Short Description"
            placeholder="Book Short Description"
            name="bookShortDescription"
            defaultValue={initialBook.shortDescription || ""}
            multiline
            rows={4}
            fullWidth
            InputLabelProps={{ shrink: true }}
          />
        </section>

        {duplicate && (
          <Alert severity="warning">
            This book may already be in the library —{" "}
            {duplicate.matchedBy === "isbn"
              ? "the ISBN matches"
              : "the title and author match"}{" "}
            <strong>
              {duplicate.book.name}
            </strong>{" "}
            by {duplicate.book.author} (
            {Number(duplicate.book.quantity) || 0} in stock). Adding it
            again creates a separate entry and splits the stock.{" "}
            <Link to={`/books-details/${duplicate.book._id}`}>
              View details
            </Link>{" "}
            ·{" "}
            <Link to={`/books-update/${duplicate.book._id}`}>
              Edit existing book
            </Link>
          </Alert>
        )}

        <Button
          type="submit"
          variant="contained"
          fullWidth
          disabled={isSubmitting}
          startIcon={
            isSubmitting ? (
              <CircularProgress size={20} color="inherit" />
            ) : undefined
          }
        >
          {isSubmitting ? submittingLabel : submitLabel}
        </Button>
      </Box>
      <ConfirmDialog
        open={Boolean(pendingBook)}
        onClose={() => setPendingBook(null)}
        onConfirm={handleConfirmDuplicate}
        title="Add a possible duplicate?"
        message={
          duplicate
            ? `"${duplicate.book.name}" by ${duplicate.book.author} is already in the library with ${
                Number(duplicate.book.quantity) || 0
              } in stock. Add this as a separate entry anyway?`
            : ""
        }
        confirmLabel="Add anyway"
        confirmColor="warning"
      />
    </Card>
  );
};

BookForm.propTypes = {
  initialBook: PropTypes.object,
  categories: PropTypes.array,
  existingBooks: PropTypes.array,
  excludeBookId: PropTypes.string,
  isSubmitting: PropTypes.bool,
  submitLabel: PropTypes.string,
  submittingLabel: PropTypes.string,
  onSubmit: PropTypes.func.isRequired,
};

export default BookForm;
