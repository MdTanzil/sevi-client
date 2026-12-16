// Yearly reading-goal progress from the borrow history. A book counts
// as finished in the year it was returned (returnedDate is
// YYYY-MM-DD); returned records without a return date cannot be
// attributed to a year and are skipped.
export const countFinishedInYear = (history, year) =>
  (Array.isArray(history) ? history : []).filter(
    (record) =>
      record?.status === "returned" &&
      typeof record.returnedDate === "string" &&
      record.returnedDate.startsWith(`${year}-`)
  ).length;

// Progress against a { year, target } goal, or null when there is no
// usable goal. Percent is capped at 100 for the progress bar.
export const goalProgress = (history, goal) => {
  if (
    !goal ||
    !Number.isInteger(goal.year) ||
    !Number.isInteger(goal.target) ||
    goal.target < 1
  ) {
    return null;
  }
  const finished = countFinishedInYear(history, goal.year);
  return {
    year: goal.year,
    target: goal.target,
    finished,
    remaining: Math.max(0, goal.target - finished),
    percent: Math.min(100, Math.round((finished / goal.target) * 100)),
    reached: finished >= goal.target,
  };
};
