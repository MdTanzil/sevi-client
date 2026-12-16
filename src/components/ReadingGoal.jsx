import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import LinearProgress from "@mui/material/LinearProgress";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import toast from "react-hot-toast";
import useAxios from "../hooks/useAxios";
import useProfile from "../hooks/useProfile";
import { goalProgress } from "../utils/readingGoal";

// Yearly reading goal on the profile: set a target number of books
// for the year and watch the progress from returned books. The goal
// is saved on the server profile, so it follows the account.
const ReadingGoal = () => {
  const axios = useAxios();
  const queryClient = useQueryClient();
  const { profile } = useProfile();
  const { data: history = [] } = useQuery({
    queryKey: ["borrow-history"],
    queryFn: async () => {
      const res = await axios.get("/borrows/history");
      return res.data;
    },
  });

  const currentYear = new Date().getFullYear();
  const goal = profile?.readingGoal || null;
  const progress = goalProgress(history, goal);
  const isCurrentGoal = progress && progress.year === currentYear;

  const [editing, setEditing] = useState(false);
  const [targetInput, setTargetInput] = useState("");
  const [inputError, setInputError] = useState("");
  const [saving, setSaving] = useState(false);

  const saveGoal = async (body, successMessage) => {
    setSaving(true);
    try {
      const res = await axios.put("/profile/reading-goal", body);
      queryClient.setQueryData(["profile", profile?.email], res.data);
      toast.success(successMessage);
      setEditing(false);
      setTargetInput("");
      setInputError("");
    } catch (error) {
      toast.error(
        error?.response?.data?.error || "Could not save the reading goal"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSetGoal = () => {
    const target = Number(targetInput);
    if (!Number.isInteger(target) || target < 1 || target > 1000) {
      setInputError("Enter a whole number of books between 1 and 1000.");
      return;
    }
    saveGoal(
      { year: currentYear, target },
      `Reading goal set: ${target} ${target === 1 ? "book" : "books"} in ${currentYear}`
    );
  };

  const goalForm = (submitLabel) => (
    <Box className="flex flex-wrap items-start gap-2 mt-3">
      <TextField
        type="number"
        size="small"
        label={`Books in ${currentYear}`}
        value={targetInput}
        onChange={(e) => {
          setTargetInput(e.target.value);
          setInputError("");
        }}
        error={Boolean(inputError)}
        helperText={inputError || " "}
        inputProps={{ min: 1, max: 1000 }}
        sx={{ width: "12rem" }}
      />
      <Button
        variant="contained"
        size="small"
        onClick={handleSetGoal}
        disabled={saving}
        sx={{ mt: 0.5 }}
      >
        {saving ? "Saving..." : submitLabel}
      </Button>
      {editing && (
        <Button
          variant="outlined"
          size="small"
          onClick={() => {
            setEditing(false);
            setTargetInput("");
            setInputError("");
          }}
          disabled={saving}
          sx={{ mt: 0.5 }}
        >
          Cancel
        </Button>
      )}
    </Box>
  );

  return (
    <Card elevation={4} className="max-w-4xl mx-auto mt-6">
      <CardContent
        sx={{
          p: { xs: 2, sm: 4 },
          "&:last-child": { pb: { xs: 2, sm: 4 } },
        }}
      >
        <div className="flex items-center gap-2">
          <Typography variant="h6" component="h2" sx={{ fontWeight: 700 }}>
            Reading goal
          </Typography>
          {isCurrentGoal && progress.reached && (
            <Chip label="Goal reached" color="success" size="small" />
          )}
        </div>

        {isCurrentGoal && !editing ? (
          <Box className="mt-3">
            <Typography
              variant="h4"
              component="p"
              sx={{ fontSize: "1.875rem", fontWeight: 700 }}
            >
              {progress.finished} of {progress.target}{" "}
              {progress.target === 1 ? "book" : "books"}
            </Typography>
            <LinearProgress
              variant="determinate"
              value={progress.percent}
              sx={{ mt: 1.5, height: 10, borderRadius: 5 }}
            />
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              {progress.reached
                ? `You reached your ${currentYear} reading goal — well done!`
                : `${progress.remaining} ${
                    progress.remaining === 1 ? "book" : "books"
                  } to go in ${currentYear} — keep reading!`}
            </Typography>
            <div className="flex flex-wrap gap-2 mt-3">
              <Button
                variant="outlined"
                size="small"
                onClick={() => {
                  setTargetInput(String(progress.target));
                  setEditing(true);
                }}
              >
                Edit goal
              </Button>
              <Button
                variant="outlined"
                color="error"
                size="small"
                onClick={() =>
                  saveGoal({ target: null }, "Reading goal removed")
                }
                disabled={saving}
              >
                Remove goal
              </Button>
            </div>
          </Box>
        ) : (
          <Box className="mt-2">
            {progress && !isCurrentGoal && (
              <Typography variant="body2" color="text.secondary">
                Your {progress.year} goal was {progress.target}{" "}
                {progress.target === 1 ? "book" : "books"} — you finished{" "}
                {progress.finished}.
              </Typography>
            )}
            <Typography variant="body2" color="text.secondary">
              {editing
                ? `Change your ${currentYear} reading goal.`
                : `Set a reading goal for ${currentYear} and track your progress as you return books.`}
            </Typography>
            {goalForm(editing ? "Save goal" : "Set goal")}
          </Box>
        )}
      </CardContent>
    </Card>
  );
};

export default ReadingGoal;
