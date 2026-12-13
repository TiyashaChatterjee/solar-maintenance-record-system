# SolarOps — Solar Panel Maintenance Record System

A full-stack MERN + Tailwind CSS web application for managing solar panel inventories, recurring maintenance schedules, site-level vs. panel-level work orders, technician inspections, electrical measurements, Admin verification, and audit reports.

## Tech Stack
- **Frontend:** React.js (Vite), React Router, Tailwind CSS, Axios, Lucide Icons
- **Backend:** Node.js, Express.js, Zod validation, JWT (in-memory Access Token + `HttpOnly` Refresh cookie + CSRF header/origin guard)
- **Database:** MongoDB + Mongoose across 7 collections (`users`, `sites`, `solarPanels`, `maintenanceSchedules`, `maintenanceTasks`, `maintenanceRecords`, `auditLogs`), with automatic `mongodb-memory-server` fallback in development if local `mongod` is not running

## Key Architectural Features
- **One-Time Admin Bootstrap & Privilege Integrity:** Initial Admin creation is restricted to `npm run seed` or `POST /api/v1/auth/bootstrap-admin` (guarded by `BOOTSTRAP_SECRET`, disabled once an Admin exists). Normal `/users` endpoints manage Technician accounts only.
- **Site-Level vs. Panel-Level Targeting:** Site-wide inspections (`targetScope: "site"`) never alter individual panel statuses/maintenance dates. Individual panel tasks are created via panel-level tasks, `per_panel_tasks` recurring schedules, or Admin follow-up spawning (`POST /api/v1/tasks/from-record`).
- **Idempotent Schedule Generation:** Recurring schedules generate due tasks via unique-indexed upserts keyed by `(scheduleId, panelId, scheduledOccurrenceDate)` and advance `nextRunDate` only after batch completion.
- **Admin Verification Gate & Record Attribution:** Records track `performedBy`, `submittedBy`, and `verifiedBy`, capture 6 electrical readings (`voltageBefore`, `voltageAfter`, `currentBefore`, `currentAfter`, `powerBefore`, `powerAfter`), enforce `assignedSiteIds` for Technician ad-hoc inspections, and move Technician-submitted tasks to `awaiting_verification` until Admin approval or rejection (`needs_follow_up`).

## Project Structure
```text
solar-maintenance-record-system/
├── client/          # React + Vite + Tailwind CSS SPA
├── server/          # Express REST API, 7 Mongoose models, services, seeds, Jest tests
└── package.json     # Workspace convenience scripts
```

## Quick Start

1. **Install dependencies:**
   ```bash
   npm run install:all
   ```
2. **Configure environment (`server/.env`):**
   - Copy `server/.env.example` to `server/.env` (already included for local dev).
   - Configure `MONGO_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `BOOTSTRAP_SECRET`.
   - When `ALLOW_MEMORY_DB_FALLBACK=true` and no local `mongod` is running, the server automatically starts an in-memory MongoDB instance and seeds demo data.
3. **Seed persistent MongoDB (optional when using local/Atlas MongoDB):**
   ```bash
   npm run seed
   ```
4. **Run Backend & Frontend (in two terminals):**
   ```bash
   npm run dev:server
   npm run dev:client
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:5000/api/v1`

## Demo Credentials
- **Admin:** `admin@solarops.edu` / `Admin@123`
- **Technician 1 (Both Sites):** `rohan.tech@solarops.edu` / `Tech@123`
- **Technician 2 (North Site Only):** `priya.tech@solarops.edu` / `Tech@123`

## Verification Commands
```bash
npm run test:server
npm run test:client
npm run build:client
```
