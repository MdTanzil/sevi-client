// "Add to calendar" for a borrowed book: builds an .ics file with an
// all-day event on the return date, so the member can drop it into
// Google/Apple/Outlook Calendar and get their usual calendar reminder.
// Client-only — the borrow record already carries everything needed.
const escapeIcsText = (value) =>
  String(value || "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");

const toIcsDate = (date) =>
  `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(
    2,
    "0"
  )}${String(date.getUTCDate()).padStart(2, "0")}`;

// Pure builder (unit-tested). `now` is injectable for the DTSTAMP.
export const buildDueDateIcs = (record, now = new Date()) => {
  const due = new Date(`${String(record?.retunDate || "").slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(due.getTime())) return null;
  const dayAfter = new Date(due.getTime() + 24 * 60 * 60 * 1000);
  const stamp = `${toIcsDate(now)}T${String(now.getUTCHours()).padStart(
    2,
    "0"
  )}${String(now.getUTCMinutes()).padStart(2, "0")}${String(
    now.getUTCSeconds()
  ).padStart(2, "0")}Z`;

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Sevi Library//Borrow due date//EN",
    "BEGIN:VEVENT",
    `UID:sevi-borrow-${record._id || record.bookId}@sevi-efc34.web.app`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${toIcsDate(due)}`,
    `DTEND;VALUE=DATE:${toIcsDate(dayAfter)}`,
    `SUMMARY:${escapeIcsText(`Return "${record.bookName}" to Sevi library`)}`,
    `DESCRIPTION:${escapeIcsText(
      `Return "${record.bookName}" by ${record.author || "unknown author"} to the Sevi library today to avoid it going overdue.`
    )}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT9H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeIcsText(`Return "${record.bookName}" to Sevi library today`)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
};

export const downloadDueDateIcs = (record) => {
  const ics = buildDueDateIcs(record);
  if (!ics) return false;
  const slug = String(record.bookName || "book")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `sevi-return-${slug || "book"}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return true;
};
