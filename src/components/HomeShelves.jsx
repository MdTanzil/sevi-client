import { PropTypes } from "prop-types";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import useAxios from "../hooks/useAxios";
import BookCard from "../pages/BookCard";
import {
  clearRecentlyViewed,
  getRecentlyViewedIds,
} from "../utils/recentlyViewed";

// One discovery shelf on the home page: a heading, a grid of book
// cards and a "View all" link. `captionFor` optionally adds a small
// line under each card (the most-borrowed shelf shows borrow counts).
const Shelf = ({ title, accentWord, books, viewAllTo, captionFor, onClear }) => (
  <Box sx={{ mt: 5 }}>
    <Typography
      component="h2"
      className="playfair"
      sx={{
        fontSize: { xs: "1.875rem", sm: "2.25rem" },
        fontWeight: 700,
        textAlign: "center",
      }}
    >
      <Box component="span" sx={{ color: "secondary.main" }}>
        {accentWord}
      </Box>{" "}
      {title}
    </Typography>
    <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {books.map((book) => (
        <div key={book._id}>
          <BookCard book={book} />
          {captionFor && (
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ textAlign: "center", mt: 1 }}
            >
              {captionFor(book)}
            </Typography>
          )}
        </div>
      ))}
    </div>
    {(viewAllTo || onClear) && (
      <Box sx={{ display: "flex", justifyContent: "center", gap: 2, mt: 3 }}>
        {viewAllTo && (
          <Button component={Link} to={viewAllTo} variant="contained">
            View all books
          </Button>
        )}
        {onClear && (
          <Button variant="outlined" onClick={onClear}>
            Clear recently viewed
          </Button>
        )}
      </Box>
    )}
  </Box>
);

Shelf.propTypes = {
  title: PropTypes.string.isRequired,
  accentWord: PropTypes.string.isRequired,
  books: PropTypes.array.isRequired,
  viewAllTo: PropTypes.string,
  captionFor: PropTypes.func,
  onClear: PropTypes.func,
};

// "Recently viewed" shelf: book ids kept in localStorage by the book
// details page, resolved against the live catalogue (deleted books
// drop off, stock stays current). Hidden until the visitor has
// viewed at least one book; Clear empties the list.
const RecentlyViewedShelf = () => {
  const axios = useAxios();
  const [ids, setIds] = useState(() => getRecentlyViewedIds());
  const { data: allBooks = [] } = useQuery({
    queryKey: ["allBooks"],
    queryFn: async () => {
      const res = await axios.get("/books");
      return res.data;
    },
    enabled: ids.length > 0,
  });

  if (ids.length === 0) return null;
  const byId = new Map(
    (Array.isArray(allBooks) ? allBooks : []).map((book) => [
      String(book._id),
      book,
    ])
  );
  const books = ids.map((id) => byId.get(id)).filter(Boolean).slice(0, 8);
  if (books.length === 0) return null;

  return (
    <Shelf
      accentWord="Recently"
      title="viewed"
      books={books}
      onClear={() => {
        clearRecentlyViewed();
        setIds([]);
      }}
    />
  );
};

// Home page book shelves: "New arrivals" (the 8 newest books) and
// "Most borrowed" (the 8 most borrowed, with borrow counts), from the
// public GET /books/highlights endpoint — visible to signed-out
// visitors too. A shelf with no books is hidden; while loading, the
// shelves show skeleton cards in the same grid.
const HomeShelves = () => {
  const axios = useAxios();
  const getHighlights = async () => {
    const res = await axios.get("/books/highlights");
    return res.data;
  };
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["book-highlights"],
    queryFn: getHighlights,
  });

  if (isLoading) {
    return (
      <>
        <RecentlyViewedShelf />
        <Box sx={{ mt: 5 }}>
        <Typography
          component="h2"
          className="playfair"
          sx={{
            fontSize: { xs: "1.875rem", sm: "2.25rem" },
            fontWeight: 700,
            textAlign: "center",
          }}
        >
          <Box component="span" sx={{ color: "secondary.main" }}>
            New
          </Box>{" "}
          arrivals
        </Typography>
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <Box
              key={index}
              sx={{
                borderRadius: 3,
                overflow: "hidden",
                bgcolor: "background.paper",
                boxShadow: 4,
              }}
            >
              <Skeleton
                variant="rectangular"
                sx={{ height: { xs: 256, sm: 288 } }}
              />
              <Box sx={{ p: 2 }}>
                <Skeleton variant="text" sx={{ fontSize: "1.125rem" }} />
                <Skeleton variant="text" width="60%" />
                <Skeleton variant="text" width="40%" />
              </Box>
            </Box>
          ))}
        </div>
        </Box>
      </>
    );
  }

  if (isError) {
    return (
      <>
        <RecentlyViewedShelf />
        <Box sx={{ mt: 5, textAlign: "center" }}>
        <Typography
          component="h2"
          className="playfair"
          sx={{
            fontSize: { xs: "1.875rem", sm: "2.25rem" },
            fontWeight: 700,
            textAlign: "center",
          }}
        >
          <Box component="span" sx={{ color: "secondary.main" }}>
            New
          </Box>{" "}
          arrivals
        </Typography>
        <Typography sx={{ mt: 2 }}>Could not load the books.</Typography>
        <Button variant="contained" size="small" sx={{ mt: 2 }} onClick={() => refetch()}>
          Try again
        </Button>
        </Box>
      </>
    );
  }

  const newest = data?.newest || [];
  const mostBorrowed = data?.mostBorrowed || [];

  return (
    <>
      <RecentlyViewedShelf />
      {newest.length > 0 && (
        <Shelf
          accentWord="New"
          title="arrivals"
          books={newest}
          viewAllTo="/all-book?sort=newest"
        />
      )}
      {mostBorrowed.length > 0 && (
        <Shelf
          accentWord="Most"
          title="borrowed"
          books={mostBorrowed}
          viewAllTo="/all-book"
          captionFor={(book) =>
            book.borrowCount === 1
              ? "Borrowed once"
              : `Borrowed ${book.borrowCount} times`
          }
        />
      )}
    </>
  );
};

export default HomeShelves;
