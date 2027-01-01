import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Typography from "@mui/material/Typography";
import toast from "react-hot-toast";
import useAxios from "../hooks/useAxios";

// Profile section listing followed authors/categories with unfollow.
// Followers are notified in the bell when a matching book is added.
const FollowingList = () => {
  const axios = useAxios();
  const queryClient = useQueryClient();

  const { data: follows = [], isLoading } = useQuery({
    queryKey: ["follows"],
    queryFn: async () => {
      const res = await axios.get("/follows");
      return Array.isArray(res.data) ? res.data : [];
    },
  });

  const unfollow = useMutation({
    mutationFn: async (follow) => {
      await axios.delete("/follows", {
        params: { type: follow.type, value: follow.value },
      });
    },
    onSuccess: (_data, follow) => {
      queryClient.invalidateQueries({ queryKey: ["follows"] });
      toast.success(`Unfollowed ${follow.value}`);
    },
    onError: (error) =>
      toast.error(
        error?.response?.data?.error || "Could not unfollow that."
      ),
  });

  return (
    <Card elevation={4} sx={{ mt: 4 }}>
      <CardContent sx={{ p: { xs: 2, sm: 4 } }}>
        <Typography variant="h6" component="h3" gutterBottom>
          Following
        </Typography>
        {isLoading ? (
          <p className="opacity-70">Loading your follows…</p>
        ) : follows.length === 0 ? (
          <p className="opacity-70">
            You are not following any author or category yet. Open a book
            and tap Follow — new books by that author or in that category
            will notify you.
          </p>
        ) : (
          <div className="space-y-3">
            {follows.map((follow) => (
              <Box key={follow._id}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{follow.value}</span>
                  <Chip
                    label={follow.type === "author" ? "Author" : "Category"}
                    size="small"
                    color="primary"
                    variant="outlined"
                  />
                  <Button
                    size="small"
                    variant="outlined"
                    color="error"
                    sx={{ ml: "auto" }}
                    disabled={unfollow.isPending}
                    onClick={() => unfollow.mutate(follow)}
                  >
                    Unfollow
                  </Button>
                </div>
              </Box>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default FollowingList;
