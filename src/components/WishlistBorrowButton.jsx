import { useState } from "react";
import { PropTypes } from "prop-types";
import { useQueryClient } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Typography from "@mui/material/Typography";
import useAxios from "../hooks/useAxios";
import useAuth from "../hooks/useAuth";
import BorrowDialog from "./BorrowDialog";
import toast from "react-hot-toast";

// "Borrow" straight from a wishlist card, so a wishlisted book that
// is back in stock can be borrowed without opening its details page.
// A book the member currently holds shows a "Currently borrowed"
// chip; an out-of-stock book shows no button (the card's stock chip
// already says so), so the button only appears when borrowing can
// actually go ahead (the server still enforces the 3-book limit and
// the stock check). Confirming runs the same borrow flow as the
// book details page: POST /borrow, then decrease the stock.
const WishlistBorrowButton = ({ book, isCurrentlyBorrowed, atBorrowLimit }) => {
  const axios = useAxios();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [isBorrowing, setIsBorrowing] = useState(false);

  if (!book) return null;
  if (isCurrentlyBorrowed) {
    return <Chip label="Currently borrowed" color="info" size="small" />;
  }
  if (!(Number(book.quantity) > 0)) return null;

  const handleBorrowConfirm = async (retunDate) => {
    setDialogOpen(false);
    setIsBorrowing(true);
    const borrowBook = {
      name: user?.displayName || "none",
      bookName: book.name || "",
      bookImage: book.imageUrl || "",
      bookCategorie: book.category || "",
      email: user?.email || "none",
      bookId: book._id,
      retunDate: retunDate,
      borrowedDate: new Date().toISOString().split("T")[0],
      author: book.author || "none",
      rating: book.rating || 0,
    };
    // Only decrease the quantity after the borrow actually succeeded —
    // a failed borrow (e.g. the 3-book limit) must not touch the stock.
    try {
      await axios.post("/borrow", borrowBook);
      await axios.patch(`/books-quantity-decrease/${book._id}`);
      toast.success(
        `Borrowed successfully — please return before ${retunDate}`
      );
      // Refresh everything the new loan touches: the active borrows
      // ("Currently borrowed" chips + limit), the history, the
      // catalogue stock, the wishlist card's stock, and the
      // reservations (borrowing cancels the borrower's reservation
      // on the server).
      queryClient.invalidateQueries({ queryKey: ["borrowbooks"] });
      queryClient.invalidateQueries({ queryKey: ["borrow-history"] });
      queryClient.invalidateQueries({ queryKey: ["allBooks"] });
      queryClient.invalidateQueries({ queryKey: ["wishlist"] });
      queryClient.invalidateQueries({ queryKey: ["my-reservations"] });
      queryClient.invalidateQueries({
        queryKey: ["book-reservations", book._id],
      });
    } catch (error) {
      toast.error(
        error?.response?.data?.error ||
          "Could not borrow the book. Please try again."
      );
    } finally {
      setIsBorrowing(false);
    }
  };

  return (
    <Box sx={{ textAlign: "center" }}>
      <Button
        variant="contained"
        size="small"
        onClick={() => setDialogOpen(true)}
        disabled={isBorrowing || atBorrowLimit}
        sx={{ textTransform: "none", whiteSpace: "nowrap", m: 0.5 }}
      >
        {isBorrowing ? "Borrowing..." : "Borrow"}
      </Button>
      {atBorrowLimit && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: "block" }}
        >
          3-book limit reached
        </Typography>
      )}
      <BorrowDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        bookName={book.name}
        onConfirm={handleBorrowConfirm}
      />
    </Box>
  );
};

WishlistBorrowButton.propTypes = {
  book: PropTypes.object,
  isCurrentlyBorrowed: PropTypes.bool,
  atBorrowLimit: PropTypes.bool,
};

export default WishlistBorrowButton;
