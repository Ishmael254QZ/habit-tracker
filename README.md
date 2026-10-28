# Daymark

Daymark is a local-first habit tracker focused on small, sustainable routines. This repository currently runs in **browser demo mode**: there is no backend, account system, cloud synchronization, or production authentication. Your habit data is stored in this browser's local storage and can be exported as a JSON backup.

## Run locally

Requirements: Node.js 20+ and npm.

```powershell
npm install
npm run dev
```

Open the local URL printed by Vite. Choose **Open your space** to use the sample habits, or start with a new habit. The app persists changes between refreshes in the same browser.

## Commands

```powershell
npm test
npm run build
```

## What works in demo mode

- Add, edit, pause, resume, archive, restore, pin, and delete habits.
- Daily, selected-weekday, weekly-target, monthly-target, and repeat-interval schedules.
- One-tap completion and undo, plus editable quantity, notes, and skipped records.
- Calendar history, period progress, scheduled-day streaks, and completion insights.
- Search and category/status filters; light and dark themes; week-start preference.
- JSON data export/import and local data deletion.
- Browser notification permission UI. Browser notifications only work while the app is open; this mode does not deliver reminders while the browser is closed.

Week targets use the preference-selected week boundary. Weekly and monthly targets can be completed on any day within their period; set how many check-ins you want for each. Custom intervals are anchored to the habit's start date. Date-only records use local calendar dates to avoid shifting around UTC midnight.

## Production services not included

The project intentionally does not claim production authentication, password recovery, a PostgreSQL/Prisma backend, account deletion, remote data export, server-side ownership checks, or reliable closed-browser reminders. Those require a configured backend, database, secure session system, and notification delivery service. Do not use demo mode to store sensitive information on a shared device.

For a production deployment, add server-side validation and authorization for every private record, rate-limit authentication endpoints, hash passwords with a current password-hashing algorithm, store secrets outside source control, and test ownership isolation before exposing user data. Never treat this local-only browser app as a security boundary.
