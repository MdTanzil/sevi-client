# Sevi

A Library Management System — browse books by category, search the catalogue,
borrow books, and track borrowed books.

**Live site:** https://sevi-efc34.web.app/
**API:** [sevi-server](https://github.com/MdTanzil/sevi-server) — https://sevi-server.vercel.app

## Features

- Browse books by category (13 categories on the home page)
- Home page book shelves under the hero: "Recently viewed" (the last
  books opened in this browser, kept in localStorage, with a Clear
  button; hidden until a book has been viewed), "New arrivals" (the 8 newest
  books) and "Most borrowed" (the 8 most borrowed, with a "Borrowed N
  times" caption) — visible to signed-out visitors too; each shelf's
  "View all books" button opens the All Books list (New arrivals
  pre-sorted newest first via `?sort=newest`). Browsing the catalogue
  (All Books, category pages, book details) needs no account;
  borrowing, wishlisting and reading ask for sign-in first and return
  to the book afterwards. Inside in-app browsers (Facebook, Instagram…)
  a banner asks visitors to open Sevi in their real browser, where the
  session cookie works
- Search books by title, author, category, ISBN or publisher — on the All
  Books page and from the home page hero search box (ISBNs match with or
  without hyphens); the All Books page also has a category dropdown filter
  (the categories that currently have books) next to the search box. The
  list is paginated (12 books per page) with a "Showing X–Y of Z books"
  count, and can be sorted by title (A–Z / Z–A), author (A–Z / Z–A),
  newest first, highest rated, or available first. Category pages carry
  the same search box, available-only Filter toggle, sort dropdown,
  result count and no-results state (without the category dropdown)
- Book details with rating, description, and metadata (ISBN, publisher,
  published year, language, pages), plus a "Similar books" section with up
  to 4 other books from the same category
- Add and update books through a shared form (sections: Basic Information,
  Publication Details, Cover & Stock, Description) — librarians and admins
  only. Typing an ISBN auto-fills the cover image from Open Library when
  the image field is empty, and the form shows a cover preview; a valid
  ISBN also fills any still-empty title, author, publisher, published
  year and pages from Open Library (typed values are never overwritten,
  and a not-found ISBN shows a clear message). The Add
  Book form warns live when the ISBN or the title + author already exists
  in the catalogue (existing entry, stock, details/edit links) and asks
  for confirmation before adding a likely duplicate
- Dark mode: a sun/moon toggle in the navbar switches the whole app
  between light and dark themes; the choice is saved in the browser
  (localStorage)
- Borrow books with a return date, view borrowed books, and return them
  (max 3 books at a time); borrow history is kept on the profile page.
  Each loan can be extended once by 5 days from the borrowed-books page
  or the profile history (not for overdue books), its return date can be
  saved to a calendar via the card's "Add to calendar" button (downloads
  an .ics all-day event with a reminder), and a returned book
  can be borrowed again in one click from the history ("Borrow again" —
  books currently held show "Currently borrowed" and out-of-stock books
  "Out of stock" instead)
- Wishlist: save books to a personal wishlist from the book details page
  (including out-of-stock books, whose Borrow button is disabled) and view
  them on the Wishlist page, where in-stock books can be borrowed
  directly from the card (a book already held shows "Currently
  borrowed", and the button disables at the 3-book limit); when a
  wishlisted book is restocked, an
  in-app notification appears on the bell icon in the navbar (unread count,
  mark one/all read, delete one or clear all read, click to open the book)
- Reviews: signed-in members leave one star rating (1–5) plus an optional
  short review per book from the book details page, and edit or delete
  their own review; the page shows the average member rating and the
  review count, and anyone can read the reviews
- Reservations: when a book is out of stock, signed-in members reserve it
  from the book details page and join its hold queue (their place in the
  queue is shown); when copies come back, the first people in the queue
  get a notification in the navbar bell. Borrowing the book cancels the
  borrower's reservation automatically, and reservations can be cancelled
  from the book page or the profile page ("My reservations"). An
  out-of-stock book also shows its expected return date ("Expected back
  on ...") — the soonest return date among its active borrows
- Due-date reminders: borrowed books that are due tomorrow or today, or
  already overdue, show a notification in the navbar bell — one unread
  reminder per book, removed once the book is returned
- Book requests: signed-in members ask for a book the library doesn't
  own (title, author, optional notes) from the "Request a Book" page;
  their own requests are listed there with their status, and pending
  ones can be cancelled. Librarians and admins manage every request
  from the dashboard's Book Requests section (mark fulfilled, reject,
  reopen, delete), and get a notification in the bell for each new
  request — clicking it opens the Book Requests section. When a
  request is fulfilled or rejected, the member gets a bell
  notification too — clicking it opens their request list
- Books can be borrowed for up to 5 days; the profile history and the
  borrowed-books page warn about due-soon (amber) and overdue (red) books
- Fully responsive design for phones, tablets, and desktops; book cards
  are clickable through to the book details page
- Public pages: About, Contact, FAQ, Terms of use, Privacy policy, Cookie
  policy, and a forgot-password page (Firebase password reset email)
- Member profiles with roles (member, librarian, admin): a virtual
  membership card, a "Your reading at a glance" summary (books
  borrowed all-time, returns, on-time return percentage, books
  currently in hand, favourite category and most-read author — from
  the member's own borrow history), a yearly reading goal with a
  progress bar from books returned that year (saved on the profile,
  editable/removable), a Following list (followed authors/categories
  with unfollow — follow from any book page), editable name/phone/address,
  password and email change,
  and an admin page to manage users and their roles — with search,
  pagination, add/edit/delete users, and each user's borrow history
- Admin/librarian dashboard (`/dashboard`, linked from the navbar instead
  of Add Book): a left sidebar navigates between Overview (library stats:
  books, copies, active/overdue borrows, users, out-of-stock books — plus
  demand insights: the most borrowed books and borrows per category,
  with bars; titles link to the book, categories to their book list —
  and a "Low stock — restock needed" card listing books with 0 or 1 copy
  left, stock chip and Edit link each, plus a "Catalogue completeness"
  card listing books missing ISBN/publisher/year/language/pages/cover,
  worst first, with Edit links),
  Books (a searchable, paginated book list with read-only stock, links to
  edit/add books, delete with confirmation — blocked while a book is
  borrowed — and CSV export of the current search view), Borrowed Books (per-user tracking — who is holding how many
  books and their earliest due date — plus all active borrows across
  users with overdue highlighting, searchable by book, author or
  borrower, filterable by due status (overdue / due soon / on
  time), and exportable to CSV as filtered; librarians can lend a book on a user's
  behalf, change a return date up to 30 days out, mark borrows
  returned, and send overdue/due-soon borrowers a reminder nudge), Categories (a searchable, paginated table of thumbnails,
  names, and book counts, with add/edit/delete — renaming a category
  updates its books), and Users (admin only — manage users and their
  roles). The sidebar shows attention badges — pending book requests on
  Book Requests, overdue borrows on Borrowed Books (hidden at zero).
  The active section is kept in the URL (`?section=...`) so it
  survives refresh and can be shared. Book cards no longer carry an
  Update button — editing happens from the dashboard or the book
  details page
- Reading page for borrowed books
- Authentication with Firebase (email/password and Google sign-in); library
  pages are protected routes. Login obtains a JWT cookie from the API, and
  logout clears both the Firebase session and that cookie. If the JWT
  expires while the user is still signed in (it lasts 10 hours), the app
  silently mints a fresh one from the Firebase session and retries the
  failed request, so data pages keep working without a manual re-login.
  The login page offers two public demo accounts for visitors (Demo Admin
  and Demo Member, both with password `Demo1234!`) — one click signs in,
  no sign-up needed.

## Tech stack

<img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" /><img src="https://img.shields.io/badge/React_Router-CA4245?style=for-the-badge&logo=react-router&logoColor=white" /><img src="https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white" /><img src="https://img.shields.io/badge/MUI-007FFF?style=for-the-badge&logo=mui&logoColor=white" /><img src="https://img.shields.io/badge/firebase-ffca28?style=for-the-badge&logo=firebase&logoColor=black" /><img src="https://img.shields.io/badge/axios-671ddf?&style=for-the-badge&logo=axios&logoColor=white" /><img src="https://img.shields.io/badge/JavaScript-323330?style=for-the-badge&logo=javascript&logoColor=F7DF1E" />

React 18, React Router 6, Vite 4, Tailwind CSS 3 (layout utilities), Material
UI 9 (components), TanStack Query 5, Axios, Firebase 10, react-hot-toast.

## Design system

All UI components are Material UI, themed in `src/theme.js` with the Sevi
brand colors: primary purple `#723182`, secondary yellow `#fdc800`, Poppins
body font (Playfair Display for the hero heading). The theme is a factory
(`createSeviTheme(mode)`) with light and dark palettes — the brand colors
stay the same in both modes — and `src/provider/ThemeModeProvider.jsx` holds
the mode (saved in localStorage as `sevi-theme`, toggled from the navbar)
and wraps the app in MUI's `ThemeProvider` + `CssBaseline` in
`src/main.jsx`. Tailwind is kept only for layout utilities (spacing,
flex/grid, responsive classes).

## Getting started

Prerequisites: Node.js 20+ and npm.

```bash
npm install
npm run dev     # http://localhost:5173
npm run build   # production build in dist/
npm run lint
```

### Environment variables

No environment variables are required. The app talks to the production API
(`https://sevi-server.vercel.app/api/v1`) by default. To point it at a locally
running API server, copy `.env.example` to `.env` and set:

```env
VITE_API_URL=http://localhost:5000/api/v1
```

Firebase configuration is hardcoded in `src/config/firrebase.config.js`.

## Project structure

```
src/
├── components/   # Reusable UI: BookForm, BookReservations, BookReviews, SafeImage, Categories, Hero, NavBar, NotificationBell, WishlistCard, ...
├── pages/        # Route pages: Home, AllBooks, SingleBook, AddBook, UpdateBook, Profile, UsersAdmin, Dashboard, Wishlist, ...
├── hooks/        # useAuth, useAxios (API client), useProfile (server profile + role helpers)
├── provider/     # AuthProvider (Firebase auth context)
├── router/       # Router.jsx, PrivateRoute.jsx
├── layouts/      # MainLayout
├── config/       # Firebase config
└── utils/        # searchBooks.js (book search filter), sortBooks.js (All Books sorting), filterBorrows.js (dashboard borrows search/status filter), exportCsv.js (dashboard CSV export), borrowDates.js (due-date helpers)
```

## Deployment

Pushes to `main` auto-deploy to Firebase Hosting via GitHub Actions
(`.github/workflows/deploy.yml`).

## Authors

- [@MdTanzil](https://github.com/MdTanzil)
