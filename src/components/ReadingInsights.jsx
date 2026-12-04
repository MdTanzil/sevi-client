import { PropTypes } from "prop-types";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import LinearProgress from "@mui/material/LinearProgress";
import Typography from "@mui/material/Typography";
import useAxios from "../hooks/useAxios";
import { computeReadingInsights } from "../utils/readingInsights";

// One stat in the insights grid: label, big value, small caption.
const StatCard = ({ label, value, caption }) => (
  <Card variant="outlined">
    <CardContent sx={{ p: 2, "&:last-child": { pb: 2 } }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography
        variant="h4"
        component="p"
        sx={{ fontSize: "1.875rem", fontWeight: 700 }}
      >
        {value}
      </Typography>
      <Typography variant="caption" color="text.secondary">
        {caption}
      </Typography>
    </CardContent>
  </Card>
);

StatCard.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number])
    .isRequired,
  caption: PropTypes.string.isRequired,
};

// A favourite pick (category or author) with its share of all borrows.
const Highlight = ({ label, name, count, totalBorrows }) => (
  <Box>
    <div className="flex items-center gap-2">
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Chip
        label={`${count} ${count === 1 ? "borrow" : "borrows"}`}
        color="primary"
        size="small"
        sx={{ ml: "auto" }}
      />
    </div>
    <Typography variant="h6" component="p" sx={{ fontWeight: 600 }}>
      {name}
    </Typography>
    <LinearProgress
      variant="determinate"
      value={(count / totalBorrows) * 100}
      sx={{ height: 6, borderRadius: 3, mt: 1 }}
    />
    <Typography variant="caption" color="text.secondary">
      {count} of your {totalBorrows}{" "}
      {totalBorrows === 1 ? "borrow" : "borrows"}
    </Typography>
  </Box>
);

Highlight.propTypes = {
  label: PropTypes.string.isRequired,
  name: PropTypes.string.isRequired,
  count: PropTypes.number.isRequired,
  totalBorrows: PropTypes.number.isRequired,
};

// "Your reading at a glance" on the profile page: the member's own
// reading summary from their borrow history — totals, on-time return
// rate, books currently in hand, favourite category and most-read
// author. Shares the profile page's history query cache and the All
// Books page's books cache (for the category/author join).
const ReadingInsights = () => {
  const axios = useAxios();
  const {
    data: history = [],
    isLoading: isHistoryLoading,
    isError: isHistoryError,
    refetch: refetchHistory,
  } = useQuery({
    queryKey: ["borrow-history"],
    queryFn: async () => {
      const res = await axios.get("/borrows/history");
      return res.data;
    },
  });
  const { data: books = [], isLoading: isBooksLoading } = useQuery({
    queryKey: ["allBooks"],
    queryFn: async () => {
      const res = await axios.get("/books");
      return res.data;
    },
  });

  const insights = computeReadingInsights(history, books);

  return (
    <Card elevation={4} className="max-w-4xl mx-auto mt-6">
      <CardContent
        sx={{
          p: { xs: 2, sm: 4 },
          "&:last-child": { pb: { xs: 2, sm: 4 } },
        }}
      >
        <Typography variant="h6" component="h2" gutterBottom>
          Your reading at a glance
        </Typography>
        {isHistoryLoading || isBooksLoading ? (
          <div className="flex justify-center my-8">
            <CircularProgress size={48} />
          </div>
        ) : isHistoryError ? (
          <div className="text-center my-8">
            <p className="font-bold">Could not load your reading insights</p>
            <Button
              variant="contained"
              size="small"
              onClick={() => refetchHistory()}
              sx={{ mt: 2 }}
            >
              Try again
            </Button>
          </div>
        ) : insights.totalBorrows === 0 ? (
          <div className="text-center my-8">
            <p className="opacity-70">
              You have not borrowed any books yet. Your reading insights
              will appear here once you borrow your first book.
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
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <StatCard
                label="Books borrowed"
                value={insights.totalBorrows}
                caption="all time"
              />
              <StatCard
                label="Returned"
                value={insights.returnedCount}
                caption="books brought back"
              />
              <StatCard
                label="On-time returns"
                value={
                  insights.onTimePercent === null
                    ? "—"
                    : `${insights.onTimePercent}%`
                }
                caption={
                  insights.countableReturns > 0
                    ? `${insights.onTimeCount} of ${insights.countableReturns} returns`
                    : "no returns yet"
                }
              />
              <StatCard
                label="Currently borrowed"
                value={`${insights.activeCount} of ${insights.maxActiveBorrows}`}
                caption="books in hand"
              />
            </div>
            {(insights.favouriteCategory || insights.mostReadAuthor) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 mt-5">
                {insights.favouriteCategory && (
                  <Highlight
                    label="Favourite category"
                    name={insights.favouriteCategory.category}
                    count={insights.favouriteCategory.count}
                    totalBorrows={insights.totalBorrows}
                  />
                )}
                {insights.mostReadAuthor && (
                  <Highlight
                    label="Most-read author"
                    name={insights.mostReadAuthor.author}
                    count={insights.mostReadAuthor.count}
                    totalBorrows={insights.totalBorrows}
                  />
                )}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
};

export default ReadingInsights;
