import PropTypes from "prop-types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Button from "@mui/material/Button";
import toast from "react-hot-toast";
import useAuth from "../hooks/useAuth";
import useAxios from "../hooks/useAxios";

// Follow / unfollow an author or category. Followers get a bell
// notification when a matching book is added. Signed-out visitors are
// sent to login first (and back), like the other member actions.
const FollowButton = ({ type, value, onRequireLogin }) => {
  const { user } = useAuth();
  const axios = useAxios();
  const queryClient = useQueryClient();

  const { data: follows } = useQuery({
    queryKey: ["follows"],
    queryFn: async () => {
      const res = await axios.get("/follows");
      return Array.isArray(res.data) ? res.data : [];
    },
    enabled: !!user,
  });

  const isFollowing = (follows || []).some(
    (follow) =>
      follow.type === type &&
      String(follow.value).toLowerCase() === String(value).toLowerCase()
  );

  const mutation = useMutation({
    mutationFn: async () => {
      if (isFollowing) {
        await axios.delete("/follows", { params: { type, value } });
      } else {
        await axios.post("/follows", { type, value });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["follows"] });
      toast.success(
        isFollowing
          ? `Unfollowed ${value}`
          : `Following ${value} — new books will notify you`
      );
    },
    onError: (error) =>
      toast.error(
        error?.response?.data?.error || "Could not update your follows."
      ),
  });

  if (!value) return null;
  return (
    <Button
      variant={isFollowing ? "contained" : "outlined"}
      size="small"
      disabled={mutation.isPending}
      onClick={() => {
        if (!user) {
          onRequireLogin?.();
          return;
        }
        mutation.mutate();
      }}
    >
      {isFollowing ? `Following ${value}` : `Follow ${value}`}
    </Button>
  );
};

FollowButton.propTypes = {
  type: PropTypes.oneOf(["author", "category"]).isRequired,
  value: PropTypes.string,
  onRequireLogin: PropTypes.func,
};

export default FollowButton;
