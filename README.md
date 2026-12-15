# SkillSwap

**Roll No:** `[2601030113]`

SkillSwap is a client-side peer skill exchange web application powered by time credits. Built with React, TypeScript, Vite, and Tailwind CSS, all application state persists in `localStorage` with zero backend required, making it ready to deploy as a static site on Vercel or Netlify.

---

## Completed Features

- **Time-Credit Engine & Seed Data (`src/engine.ts`, `src/seed.ts`, `src/types.ts`)**
  - Derived member balances (`10 + sum of ledger entries`), never stored redundantly.
  - Enforced booking checks in order: own offer prevention, taken slot rejection, past slot rejection, 3-active-booking limit, session overlap check (allowing back-to-back sessions), and sufficient credit check.
  - Unique booking IDs (`BK-YYYYMMDD-XXXX`), immediate `Booking` ledger debits, 2-hour cancellation refund policy (full refund `>= 2h` before start; `Math.floor(cost / 2)` under `2h`), mentor credit earnings strictly on completion (`completeBooking`), one-time 1–5 star session ratings (`rateBooking`), and offer creation validation (`createOffer`).
  - Relative seed dataset with 5 members (`Aarav Sharma`, `Diya Patel`, `Kabir Singh`, `Meera Iyer`, `Rohan Das`), 15 offers across 6 categories, 55 time slots, a fully booked offer, 1h30m refund-window slots, overlapping slots, an in-progress session ready for completion, and seeded ratings.

- **App Shell & Navigation (`src/App.tsx`, `src/components/`, `src/context/SkillSwapContext.tsx`)**
  - Responsive top navbar with mobile hamburger menu, `localStorage`-persisted **Acting as** member switcher, live credit balance chip, **Dark Mode** toggle (`localStorage`-persisted), and **Reset Demo** confirmation dialog.
  - Hash-based client-side routing (`#/marketplace`, `#/wallet`, `#/sessions`, `#/mentor-desk`) compatible with static hosting.
  - Global `useSkillSwap()` store hook, accessible toast notifications, reusable confirmation modal, and Roll No `[2601030113]` displayed in the Marketplace hero and global footer.

- **Marketplace (`src/pages/MarketplacePage.tsx`)**
  - **Recommended for you** strip matching the active member's previously booked categories (excluding their own offers and fully booked offers).
  - Combined live **search** (title or mentor), **category** filter, **level** filter, **sort** (cost low-to-high, cost high-to-low, rating high-to-low), **Clear filters**, and empty state.
  - **Fully Booked** and **Your offer** safeguards, plus a slot-picker modal listing `Available`, `Taken`, and `Past` slots (allowing `Taken` slot selection to demonstrate engine errors) and a booking confirmation modal.
  - **Top mentors leaderboard** ranked by completed sessions, average rating, and credits earned.

- **Wallet (`src/pages/WalletPage.tsx`)**
  - Live current balance from `getBalance()`, live reconciliation formula (`Starting 10 + ledger total = balance` with `Reconciled ✓`), newest-first transaction ledger with running balance (table on desktop, stacked cards on mobile), **Export CSV**, and a **System credit check** summary box.

- **My Sessions (`src/pages/MySessionsPage.tsx`)**
  - Day-grouped **Upcoming agenda** section for active booked sessions.
  - Status filter tabs (`All`, `Booked`, `Completed`, `Cancelled`), cancel confirmation modal with live full/50% refund preview, and one-time 1–5 star rating controls for completed sessions.

- **Mentor Desk (`src/pages/MentorDeskPage.tsx`)**
  - Labelled **Create offer** form with dynamic `datetime-local` slot rows (`Add slot` / `Remove`) and inline + toast validation error reporting.
  - **My offers** summary list and start-time-sorted **Bookings on my offers** table with `Mark Completed` actions.

---

## AI Tools Used

- **Gemini AI Studio** (used to scaffold, design, implement, and verify the TypeScript engine, React components, Tailwind CSS styling, and self-check suite).

---

## How to Run

### Local Development

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (default `http://localhost:3000`).

### Run Engine Self-Check (13 Scenarios + Seed Reconciliation)

```bash
npx tsx src/selfCheck.ts
```

### Type-Check & Production Build (Static Site for Vercel / Netlify)

```bash
npm run lint
npm run build
```

Deploy the generated `dist/` directory to Vercel or Netlify as a static Vite site (`Build command: npm run build`, `Output directory: dist`).

---

## Known Issues

1. **Single-browser persistence only**: Because there is no backend, all offers, bookings, ledgers, ratings, active member selection, and theme preferences are stored in `localStorage` and do not sync across devices or browsers.
2. **System credit delta on late cancellations**: Cancelling a booking less than 2 hours before start refunds `Math.floor(cost / 2)` credits while releasing the slot; the forfeited remainder is not transferred to a separate fee wallet, so the Wallet's System Credit Check displays the forfeited difference as a delta.
3. **Seeded past slots are already booked**: In the initial seed dataset, past slots belong to seeded completed or in-progress bookings (`Taken`), so testing an unbooked `Past` slot requires creating a slot or letting an open slot pass its start time.
4. **Demo member switching without authentication**: Any user can switch among the 5 demo members via the navbar dropdown without a login flow, as intended for local evaluation.
