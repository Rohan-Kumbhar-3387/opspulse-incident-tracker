# OpsPulse — Cloud Service Health & Incident Management Platform

**OpsPulse** is a full-stack **MERN** (MongoDB, Express.js, React.js, Node.js) web application built for cloud engineering and on-call teams to track monitored services, manage incident lifecycles, maintain an audit timeline, and monitor real-time service health and Mean Time to Resolution (MTTR).

---

## Problem Statement

Growing engineering teams often struggle with fragmented incident tracking across chat messages and ad-hoc spreadsheets. When an alert fires, engineers need one place to:
1. Know **which services and environments** (`production`, `staging`, `development`) are healthy, degraded, or experiencing an outage.
2. Track **who owns an incident**, its severity (`P1`–`P4`), and its current response stage (`open` → `investigating` → `mitigated` → `resolved`).
3. Maintain an **immutable audit trail** of investigation notes and root-cause findings for post-mortems.

OpsPulse solves this by coupling an incident workflow engine with **automatic service health synchronization** backed by MongoDB.

---

## Features & User Workflows

### 1. Operational Dashboard & Analytics
- Live KPI cards showing **Active Incidents**, **Critical P1s**, **Operational Services**, and **Average Resolution Time (MTTR)** computed via MongoDB aggregation pipelines.
- Live API and MongoDB health status indicator (`/api/health`).

### 2. Incident Management & Lifecycle Engine
- **Report Incident**: Create incidents linked to a registered service with severity (`P1`–`P4`), assignee, reporter, and initial triage note. Auto-generates sequential human-readable codes (`INC-1001`, `INC-1002`, ...) using an atomic MongoDB counter.
- **Validated State Transitions**: Enforces valid lifecycle transitions (`open` → `investigating` → `mitigated` → `resolved`, or `resolved` → `investigating` to reopen) and rejects invalid transitions with `400 INVALID_STATUS_TRANSITION`.
- **Audit Timeline & Investigation Notes**: Every status change and manual note is recorded with timestamp, status snapshot, and acting engineer.
- **Root Cause Documentation**: Capture root-cause analysis directly in the incident drawer before or upon resolution.
- **Search, Filter & Pagination**: Filter incidents by keyword (`incidentCode`, `title`, `assignee`), severity, status, and environment.

### 3. Monitored Service Registry & Automatic Health Sync
- Register, edit, filter, and remove services across `production`, `staging`, and `development` environments with SLO targets and healthcheck URLs.
- **Derived Health Synchronization**: Creating or updating an active `P1` incident automatically escalates the affected service to `outage`; active `P2`/`P3` incidents mark it `degraded`; resolving active incidents restores `operational`.
- **Maintenance Mode Override**: Toggle scheduled maintenance mode on any service without losing incident history.
- **Referential Safety**: Prevents accidental deletion of services that still have linked incidents unless `?cascade=true` is explicitly requested.

---

## Technologies Used

| Layer | Stack |
| --- | --- |
| **Database** | MongoDB 8.0 + Mongoose ODM (schemas, indexes, aggregations) |
| **Backend** | Node.js (ESM), Express.js, Zod (request validation), Helmet, CORS, Morgan |
| **Frontend** | React 18, Vite, Lucide Icons, Custom CSS Design System |
| **Testing** | Node.js built-in test runner (`node:test`) + Supertest against MongoDB |

---

## Application Architecture

```mermaid
flowchart LR
  User["Engineer Browser (React + Vite :5173)"] -->|"/api/* (Vite Proxy / Fetch)"| API["Express.js REST API (:5000)"]
  API -->|"Zod Validation & Error Middleware"| Controllers["Controllers & Service Health Engine"]
  Controllers -->|"Mongoose ODM & Aggregations"| DB[("MongoDB :27017")]
```

### Project Structure

```text
frigga-mern-task/
├── backend/
│   ├── src/
│   │   ├── config/          # Environment variables and MongoDB connection lifecycle
│   │   ├── controllers/     # Route handlers (services, incidents, analytics)
│   │   ├── middleware/      # Zod validator, ObjectId guard, 404 & central error handler
│   │   ├── models/          # Mongoose schemas (Service, Incident, atomic Counter)
│   │   ├── routes/          # Express routers (/api/health, /api/services, /api/incidents, /api/analytics)
│   │   ├── services/        # Business logic (automatic serviceHealth synchronization)
│   │   ├── utils/           # AppError, asyncHandler, constants, slugify, escapeRegex
│   │   ├── validators/      # Zod schemas for request bodies & query filters
│   │   ├── app.js           # Express app factory (isolated for Supertest)
│   │   ├── server.js        # Server bootstrap & graceful shutdown
│   │   └── seed.js          # Idempotent sample data seeder
│   ├── tests/
│   │   └── api.test.js      # End-to-end REST API + MongoDB integration tests
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/             # Fetch wrapper, ApiError normalization, OpsPulse endpoints
│   │   ├── components/      # SummaryCards, IncidentList, IncidentDrawer, ServiceRegistry, Modals
│   │   ├── styles/          # CSS variables & responsive layout styles
│   │   ├── utils/           # Status labels, transition maps, relative/local date formatters
│   │   ├── App.jsx          # Main application state & view coordination
│   │   └── main.jsx
│   ├── .env.example
│   ├── vite.config.js
│   └── package.json
├── .gitignore
└── README.md
```

### REST API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | API & MongoDB connection health check |
| `GET` | `/api/analytics/summary` | KPI totals, severity counts, and MTTR |
| `GET` | `/api/services` | List services with incident counts (`?environment=&status=&search=`) |
| `GET` | `/api/services/:id` | Get service details and recent incidents |
| `POST` | `/api/services` | Register a new monitored service |
| `PATCH` | `/api/services/:id` | Update service details or toggle `manualMaintenance` |
| `DELETE` | `/api/services/:id` | Delete service (`?cascade=true` removes linked incidents) |
| `GET` | `/api/incidents` | Paginated incidents (`?search=&severity=&status=&environment=&page=&limit=`) |
| `GET` | `/api/incidents/:id` | Get single incident with service & full timeline |
| `POST` | `/api/incidents` | Create incident and synchronize service health |
| `PATCH` | `/api/incidents/:id` | Update incident metadata (`title`, `severity`, `assignee`, `rootCause`) |
| `PATCH` | `/api/incidents/:id/status` | Transition incident lifecycle status & append audit entry |
| `POST` | `/api/incidents/:id/notes` | Append investigation note to incident timeline |
| `DELETE` | `/api/incidents/:id` | Delete incident and re-sync service health |

---

## Setup & Installation

### Prerequisites
- **Node.js** v20+ (tested on v24.18.0)
- **npm** v10+
- **MongoDB** running locally on `mongodb://127.0.0.1:27017` (or a MongoDB Atlas connection string)

### 1. Clone & Configure Environment

```bash
git clone https://github.com/Rohan-Kumbhar-3387/opspulse-incident-tracker.git
cd opspulse-incident-tracker
```

Configure backend environment variables:

```bash
cd backend
cp .env.example .env
# Edit backend/.env if using MongoDB Atlas instead of local mongodb://127.0.0.1:27017/opspulse
```

### 2. Install Dependencies

```bash
# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 3. Seed Sample Data (Optional)

```bash
cd backend
npm run seed
```

---

## Running the Application & Tests

### Run Backend & Frontend Locally

Open two terminals:

**Terminal 1 — Backend API (`http://localhost:5000`)**
```bash
cd backend
npm run dev
```

**Terminal 2 — React Frontend (`http://localhost:5173`)**
```bash
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api/*` requests directly to `http://localhost:5000`.

### Run Automated Tests & Build Verification

```bash
# Run Express + MongoDB integration tests (uses opspulse_test database)
cd backend
npm test

# Build frontend production bundle
cd ../frontend
npm run build
```

---

## Known Limitations

- **Single-tenant / No Authentication**: Currently focuses on core operational workflows without user login/JWT RBAC; acting engineer names are entered per action.
- **Polling vs. Real-Time Push**: Dashboard refreshes on user actions or manual refresh rather than WebSockets / Server-Sent Events.
- **Test Database Requirement**: Integration tests connect to a running local MongoDB instance (`mongodb://127.0.0.1:27017/opspulse_test`) rather than an in-memory binary.

---

## Screenshots & Demonstration

### Operational Dashboard & Incident Queue
![OpsPulse Dashboard & Incident Queue](docs/screenshots/dashboard.png)

### Incident Detail Drawer & Audit Timeline
![Incident Detail Drawer & Audit Timeline](docs/screenshots/incident-drawer.jpg)

### Report New Incident Modal
![Report New Incident Modal](docs/screenshots/report-incident-modal.jpg)

---

## AI Development Experience (Code0 VS Code Extension)

During development in VS Code, I used **CodeZero / Code0** (`frigga.code0`) for code understanding, React UX enhancements, and backend integration testing, and independently verified each output:

### Activity 1: Architecture & Business-Logic Walkthrough (`serviceHealth.js` & `incidentController.js`)
- **How Code0 helped**: Used Code0 in VS Code to trace how `createIncident`, `updateIncident`, `transitionIncidentStatus`, and `deleteIncident` in `backend/src/controllers/incidentController.js` invoke `syncServiceHealth()` in `backend/src/services/serviceHealth.js`.
- **What I independently verified**: Read both files directly to verify the derived health rules (`P1` active incident → `outage`, `P2`/`P3` active incident → `degraded`, no active `P1`–`P3` → `operational`, and `manualMaintenance: true` → preserved `maintenance`).
- **Outcome**: Confirmed how incident state changes stay synchronized with service health status without manual updates.

### Activity 2: React Keyboard Accessibility (`Escape` Key Support)
- **How Code0 helped**: Prompted Code0 to add `keydown` `Escape` listeners with proper `useEffect` cleanup to both `frontend/src/components/IncidentDrawer.jsx` and `frontend/src/components/IncidentFormModal.jsx` (respecting `event.defaultPrevented`).
- **What I independently verified**: Inspected the added `useEffect` hooks in both components, verified the production bundle compiles cleanly with `npm run build` in `frontend/`, and tested opening and closing the drawer/modal with the `Escape` key in the running browser app.
- **Outcome**: Improved modal and drawer keyboard usability across the incident workflow.

### Activity 3: Backend Integration Test Expansion (`api.test.js`)
- **How Code0 helped**: Asked Code0 to add an integration test in `backend/tests/api.test.js` covering incident reassignment across services (`PATCH /api/incidents/:id` updating `serviceId`).
- **What I independently verified**: Reviewed the new test (`reassigns an open P1 incident and updates health on both services`), ran `npm test` in `backend/` against local MongoDB (`opspulse_test`), and confirmed all 5 integration tests passed (`0 failed`).
- **Outcome**: Verified that moving a `P1` incident from `API Gateway` to `Auth Service` escalates the target service to `outage` while restoring the original service to `operational`.
