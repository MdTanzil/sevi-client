import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import useAxios from "../hooks/useAxios";
import { useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import BookCard from "./BookCard";
import { filterBooks } from "../utils/searchBooks";
import { SORT_OPTIONS, sortBooks } from "../utils/sortBooks";

const BooksAllCategory = () => {
  const { category } = useParams();
  const axios = useAxios();
  const getBooksByCategory = async () => {
    const res = await axios.get(`/books/${category}`);
    return res.data;
  };
  const { data, isLoading, isError, refetch } = useQuery({
    // The category belongs in the key: without it, moving from one
    // category page to another served the previous category's cache.
    queryKey: ["category-book", category],
    queryFn: getBooksByCategory,
  });

  // Same controls as the All Books page (search, available-only
  // filter, sort), minus the category dropdown — this page is already
  // one category. Reset them when the category changes.
  const [searchTerm, setSearchTerm] = useState("");
  const [filterActive, setFilterActive] = useState(false);
  const [sortBy, setSortBy] = useState("default");
  useEffect(() => {
    setSearchTerm("");
    setFilterActive(false);
    setSortBy("default");
  }, [category]);

  const displayData = useMemo(
    () =>
      sortBooks(filterBooks(data, searchTerm, filterActive, "all"), sortBy),
    [data, searchTerm, filterActive, sortBy]
  );

  const handleClearSearch = () => {
    setSearchTerm("");
    setFilterActive(false);
    setSortBy("default");
  };

  if (isLoading) {
    return (
      <Box className="flex justify-center my-48">
        <CircularProgress size={56} />
      </Box>
    );
  }

  if (isError) {
    return (
      <Box className="my-48 text-center">
        <Typography variant="h5" sx={{ fontWeight: 700 }}>
          Could not load the books
        </Typography>
        <Button
          variant="contained"
          size="small"
          sx={{ mt: 2 }}
          onClick={() => refetch()}
        >
          Try again
        </Button>
      </Box>
    );
  }
  return (
    <div>
      <div className="flex justify-center">
        <Typography
          component="h1"
          className="playfair"
          sx={{
            fontSize: { xs: "1.875rem", sm: "2.25rem" },
            fontWeight: 700,
            textAlign: "center",
            mt: 2.5,
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Box component="span" sx={{ color: "secondary.main" }}>
            {category}
          </Box>{" "}
          <Box component="span" sx={{ ml: 1 }}>
            Books
          </Box>{" "}
          <Button
            variant="contained"
            size="small"
            sx={{ ml: 1 }}
            onClick={() => setFilterActive(!filterActive)}
          >
            {filterActive ? "Show All" : "Filter"}
          </Button>
        </Typography>
      </div>
      <Box className="flex flex-wrap justify-center items-center mt-5 gap-2 px-2">
        <TextField
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search by title, author, ISBN or publisher"
          fullWidth
          sx={{
            maxWidth: "28rem",
            "& .MuiInputBase-input::placeholder": {
              color: "primary.main",
              opacity: 1,
            },
          }}
        />
        {searchTerm && (
          <Button
            variant="outlined"
            size="small"
            onClick={() => setSearchTerm("")}
          >
            Clear
          </Button>
        )}
        <FormControl size="small" sx={{ minWidth: "12rem" }}>
          <InputLabel id="category-sort-by-label">Sort by</InputLabel>
          <Select
            labelId="category-sort-by-label"
            value={sortBy}
            label="Sort by"
            onChange={(event) => setSortBy(event.target.value)}
          >
            {SORT_OPTIONS.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>
      {displayData.length > 0 && (
        <Typography sx={{ textAlign: "center", mt: 1.5 }}>
          Showing {displayData.length} of {data.length} books
        </Typography>
      )}
      {data.length <= 0 && (
        <Box className="my-48 text-center">
          <Typography variant="h5" sx={{ fontWeight: 700 }}>
            Do not have any Books{" "}
          </Typography>
        </Box>
      )}
      {data.length > 0 && displayData.length <= 0 && (
        <Box className="my-48 text-center">
          <Typography variant="h5" sx={{ fontWeight: 700 }}>
            No books match your search
          </Typography>
          <Typography sx={{ mt: 1 }}>
            Try a different title, author, ISBN or publisher.
          </Typography>
          <Button
            variant="contained"
            size="small"
            sx={{ mt: 2 }}
            onClick={handleClearSearch}
          >
            Clear Search
          </Button>
        </Box>
      )}
      <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {displayData?.map((d) => (
          <BookCard book={d} key={d._id}></BookCard>
        ))}
      </div>
    </div>
  );
};

export default BooksAllCategory;
