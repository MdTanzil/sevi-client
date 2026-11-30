import { useState } from "react";
import PropTypes from "prop-types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  TextField,
  Typography,
} from "@mui/material";
import useAxios from "../hooks/useAxios";
import useAuth from "../hooks/useAuth";
import ConfirmDialog from "../components/ConfirmDialog";
import toast from "react-hot-toast";

const MAX_NOTES_LENGTH = 1000;

// Status chip for a book request: pending is amber, fulfilled is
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

const formatDate = (value) => {
  if (!value) return "—";
  return new Date(value).toLocaleDateString();
};

// Request a book the library does not own yet. The form is at the top;
// the caller's own requests (newest first) are listed below, with a
// Cancel button on the ones still pending.
const RequestBook = () => {
  const axios = useAxios();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const {
    data: myRequests = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["my-book-requests"],
    queryFn: async () => {
      const res = await axios.get("/book-requests");
      return res.data;
    },
  });

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await axios.post("/book-requests", {
        title: title.trim(),
        author: author.trim(),
        notes: notes.trim(),
        requesterName: user?.displayName || "",
      });
      toast.success("Your book request was sent to the librarians");
      setTitle("");
      setAuthor("");
      setNotes("");
      queryClient.invalidateQueries({ queryKey: ["my-book-requests"] });
    } catch (error) {
      toast.error(
        error?.response?.data?.error ||
          "Could not send your book request. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelRequest = async () => {
    if (!cancelTarget) return;
    setIsCancelling(true);
    try {
      await axios.delete(`/book-requests/${cancelTarget._id}`);
      toast.success("Your book request was cancelled");
      refetch();
      setCancelTarget(null);
    } catch (error) {
      toast.error(
        error?.response?.data?.error ||
          "Could not cancel your book request. Please try again."
      );
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-2">
      <Typography
        component="h1"
        className="playfair"
        sx={{
          fontSize: { xs: "1.875rem", sm: "2.25rem" },
          fontWeight: 700,
          textAlign: "center",
          mt: 2.5,
        }}
      >
        <Box component="span" sx={{ color: "secondary.main" }}>
          Request
        </Box>{" "}
        a Book
      </Typography>
      <Typography
        sx={{ textAlign: "center", mt: 1, color: "text.secondary" }}
      >
        Can&apos;t find the book you&apos;re looking for? Tell the
        librarians which book to get — they review every request.
      </Typography>

      <Card elevation={4} sx={{ mt: 3 }}>
        <CardContent sx={{ p: { xs: 2, sm: 4 } }}>
          <Box
            component="form"
            onSubmit={handleSubmit}
            sx={{ display: "flex", flexDirection: "column", gap: 2 }}
          >
            <TextField
              label="Book title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
              fullWidth
            />
            <TextField
              label="Author"
              value={author}
              onChange={(event) => setAuthor(event.target.value)}
              required
              fullWidth
            />
            <TextField
              label="Notes (optional)"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              multiline
              rows={3}
              fullWidth
              inputProps={{ maxLength: MAX_NOTES_LENGTH }}
              helperText={`${
                notes.length
              }/${MAX_NOTES_LENGTH} characters — edition, why you need it, or anything else that helps`}
            />
            <Button
              type="submit"
              variant="contained"
              disabled={isSubmitting || !title.trim() || !author.trim()}
              sx={{ alignSelf: "flex-start" }}
            >
              {isSubmitting ? "Sending..." : "Send request"}
            </Button>
          </Box>
        </CardContent>
      </Card>

      <Card elevation={4} sx={{ mt: 3, mb: 6 }}>
        <CardContent sx={{ p: { xs: 2, sm: 4 } }}>
          <Typography variant="h6" component="h2" gutterBottom>
            My requests
          </Typography>
          {isLoading ? (
            <div className="flex justify-center my-8">
              <CircularProgress size={48} />
            </div>
          ) : isError ? (
            <div className="text-center my-8">
              <p className="font-bold">Could not load your requests</p>
              <Button
                variant="contained"
                size="small"
                onClick={() => refetch()}
                sx={{ mt: 2 }}
              >
                Try again
              </Button>
            </div>
          ) : myRequests.length === 0 ? (
            <p className="text-center my-8 opacity-70">
              You have no book requests yet. Use the form above to ask for
              a book the library doesn&apos;t own.
            </p>
          ) : (
            <div className="space-y-3">
              {myRequests.map((request) => (
                <Box
                  key={request._id}
                  sx={{
                    border: 1,
                    borderColor: "divider",
                    borderRadius: 2,
                    p: 2,
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: 1.5,
                    justifyContent: "space-between",
                  }}
                >
                  <Box>
                    <div className="font-medium">{request.title}</div>
                    <div className="text-sm opacity-70">
                      by {request.author}
                    </div>
                    {request.notes && (
                      <div className="text-sm mt-1">{request.notes}</div>
                    )}
                    <div className="text-sm mt-1 opacity-70">
                      Requested {formatDate(request.createdAt)}
                    </div>
                  </Box>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <RequestStatusChip status={request.status} />
                    {request.status === "pending" && (
                      <Button
                        variant="outlined"
                        size="small"
                        color="error"
                        onClick={() => setCancelTarget(request)}
                      >
                        Cancel
                      </Button>
                    )}
                  </Box>
                </Box>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancelRequest}
        title="Cancel your book request?"
        message={
          cancelTarget
            ? `Your request for "${cancelTarget.title}" will be removed.`
            : ""
        }
        confirmLabel="Cancel request"
        confirmColor="error"
        busy={isCancelling}
        busyLabel="Cancelling..."
      />
    </div>
  );
};

export default RequestBook;
