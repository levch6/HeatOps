# HeatOps — Project Overview

## What is HeatOps?

HeatOps is a web-based SCADA-like monitoring dashboard for city heating infrastructure. It was built as an **investor demo** for a Ukrainian market product — the kind of system a municipal heating company would use to watch over its boiler houses and residential buildings in real time.

The core idea is simple: a city has several boiler houses that pump hot water to hundreds of apartment buildings. When a boiler fails, the buildings it serves lose heat. HeatOps makes that cascade visible — on a live map, with real-time alerts, telemetry charts, and a "killer demo" button that simulates an accident and shows the full failure cascade dramatically.

The UI language is Ukrainian throughout.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS v4 |
| Backend | NestJS 11, TypeScript |
| Database | PostgreSQL 16, Prisma 7 (with PrismaPg adapter) |
| Real-time | Socket.io (WebSockets) |
| Charts | Recharts |
| Map | React-Leaflet + CartoDB dark tiles |
| Auth | JWT (passport-jwt), bcryptjs |
| Infrastructure | Docker, Docker Compose, Makefile |

The project is an npm workspace monorepo:

```
HeatOps/
├── apps/api/        — NestJS backend
├── apps/web/        — Next.js frontend
└── packages/shared/ — shared types
```

---

## Running the Project

**One command (Docker):**
```bash
make up
```
Then open `http://localhost:3000`.

**Local development (hot reload):**
```bash
make dev          # starts only the database
cd apps/api && npm run start:dev
cd apps/web && npm run dev
```

**Useful make targets:**
```bash
make up           # build and start everything
make down         # stop
make logs         # tail all logs
make seed         # re-seed the database
make clean        # remove containers, volumes, images
```

---

## Demo Accounts

| Email | Password | Role | Access |
|---|---|---|---|
| admin@heatops.ua | admin123 | Administrator | Full access |
| engineer@heatops.ua | eng123 | Engineer | Admin panel, no user management |
| operator@heatops.ua | oper123 | Operator | Dashboard, resolve alerts |
| viewer@heatops.ua | view123 | Viewer | Read-only dashboard |

---

## Architecture

### Backend (NestJS)

The API runs on port `3001`. It is structured as independent NestJS modules:

- **AuthModule** — JWT login, register (admin only), `GET /api/auth/me`, change-password
- **NodesModule** — CRUD for boiler houses and buildings; role-guarded writes
- **ConnectionsModule** — pipe connections between nodes; duplicate prevention
- **TelemetryModule** — telemetry history per node; background simulator generates new readings every 5 seconds via `@nestjs/schedule`
- **AlertsModule** — alert list, resolve endpoint, automatic rule engine
- **SimulatorModule** — trigger accident, reset system
- **UsersModule** — user management (admin), self-profile update
- **ReportsModule** — aggregated 24h stats for the admin reports page

**Alert rules** (checked on every telemetry write):

| Condition | Status | Severity |
|---|---|---|
| Boiler temp < 40°C | CRITICAL | CRITICAL |
| Boiler temp < 55°C | RISK | WARNING |
| Any load > 95% | CRITICAL | CRITICAL |
| Any load > 90% | RISK | WARNING |
| Building temp < 16°C | CRITICAL | CRITICAL |
| Temp drop > 15°C in 5 min | CRITICAL | CRITICAL |

**WebSocket events emitted to clients:**

- `telemetry:update` — new sensor reading for a node
- `node:status` — status changed (NORMAL / RISK / CRITICAL)
- `alert:new` — new alert created
- `simulator:accident` — accident triggered
- `simulator:reset` — system reset

### Frontend (Next.js)

All pages are client-rendered except the node detail page (`/nodes/[id]`) which fetches data server-side and reads the auth cookie from `next/headers`.

The JWT token is stored in a browser cookie (`heatops_token`, 24h, SameSite=Strict). An in-memory module-level variable in `lib/api.ts` holds the active token and attaches it as a Bearer header to every request. On 401, the token is cleared and the user is redirected to `/login`.

**Pages:**

| Route | Description |
|---|---|
| `/login` | Login form with dot-grid background |
| `/` | Main dashboard — map + sidebar |
| `/nodes/[id]` | Node detail with 24h telemetry charts |
| `/profile` | User profile, security, notification settings |
| `/admin` | Admin overview |
| `/admin/nodes` | Node management table with CRUD |
| `/admin/users` | User management (admin only) |
| `/admin/connections` | Pipe connection management |
| `/admin/reports` | Aggregated charts — alerts, temperature, load |
| `/admin/settings` | System threshold display |

**Route protection** is handled by Next.js middleware (`src/middleware.ts`) — checks for the auth cookie on every request and redirects to `/login` if absent.

### Database (PostgreSQL + Prisma)

Seed data: 4 boiler houses and 20 residential buildings, all placed at real Kyiv coordinates. Each boiler connects to 5 nearby buildings. 24 hours of historical telemetry (every 15 minutes) is generated on first seed.

Key models: `Node`, `Connection`, `Telemetry`, `Alert`, `User`.

### Docker

Three services in `docker-compose.yml`:

- **db** — PostgreSQL 16 with a health check
- **api** — NestJS; runs `prisma migrate deploy` then seeds on startup
- **web** — Next.js standalone build; receives `API_URL=http://api:3001` for server-side fetches and `NEXT_PUBLIC_API_URL=http://localhost:3001` for client-side

Build context for both app Dockerfiles is the project root (required for npm workspaces to resolve shared `node_modules`).

---

## Key Features

### Live Map

Full-height Leaflet map centered on Kyiv (CartoDB dark tiles). Boiler houses are shown as larger circles, buildings as smaller ones. Color reflects real-time status: green (normal), yellow (risk), red (critical). Pipe connections are drawn as polylines that inherit the source node's color and turn dashed when critical. All colors animate smoothly via CSS transitions.

### Killer Demo — Accident Simulation

The header contains a simulator panel. Select a boiler from the dropdown, press "Simulate accident." The backend:

1. Sets the boiler to CRITICAL (temp 15°C, load 0%)
2. Finds all buildings connected to it
3. Sets each building to CRITICAL (temp 12°C)
4. Creates alerts for each affected node
5. Emits WebSocket events to all connected clients

The frontend responds: the dashboard border pulses red (panic mode), toast notifications cascade in the top-right corner with staggered 300ms delays, the sidebar switches to the Alerts tab, and all affected markers turn red on the map simultaneously.

Pressing "Reset system" reverses everything — all nodes back to NORMAL, all alerts resolved, panic mode off.

### Admin Panel

Accessible to ADMIN and ENGINEER roles from the header dropdown. Full sidebar navigation. Engineers see everything except the Users section, which shows an access-denied screen for them.

Tables support column sorting, text search, and skeleton loading states. CRUD dialogs are inline (no separate pages). The overview page shows live counts of nodes, alerts, and users.

### User Profiles

Every authenticated user can edit their name, phone, and position, and change their password. Changes immediately refresh the header display. The profile page has its own navigation bar with a back link to the dashboard.

---

## What Was Built (Development Phases)

1. **Foundation** — monorepo structure, Prisma schema, seed data with Kyiv geography
2. **Backend API** — all REST endpoints, alert rule engine
3. **WebSockets + Simulator** — real-time telemetry background job, accident/reset logic
4. **Frontend shell** — dark theme, Leaflet map, sidebar layout
5. **Real-time UI** — socket hooks, live marker updates, alert toasts
6. **Killer demo** — panic mode, staggered toasts, simulator controls
7. **Charts** — node detail page with Recharts temperature and load history
8. **Docker** — multi-stage Dockerfiles, compose, Makefile, entrypoint with auto-migrate and seed
9. **Authentication** — JWT + bcrypt, cookie storage, protected routes, middleware
10. **Admin panel** — full CRUD for nodes, users, connections; reports with charts; settings
11. **User profiles** — profile edit, password change, notification toggles
12. **Polish** — login page visual design, admin sidebar collapse, table skeletons, empty states, sortable columns, role badges, toast close buttons
