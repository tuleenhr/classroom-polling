# Developer's Manual

## Overview

This project is an interactive polling system with:

- a Django backend in `backend/`
- a React + Vite frontend in `frontend/`
- a PostgreSQL database managed locally for development and assessment

The submission is intended to be assessed on the canonical Nix marking platform:

- system: `x86_64-linux`
- package manager: `Nix` with flakes enabled
- dependency set pinned through `flake.lock`

The authoritative workflow for installation, configuration, execution, and testing is the Nix workflow documented below.

## Repository Layout

- `backend/`: Django project, API apps, backend tests
- `frontend/`: React application, Vitest tests
- `flake.nix`: Nix flake entrypoints for init, run, tests, and seed
- `flake.lock`: pinned Nix dependencies for reproducible builds
- `docker-compose.yml`: optional legacy local workflow, not the primary assessment route

## Required Nix Entry Points

Markers should run the following commands from the repository root:

```bash
nix run .#init
nix run .#tests
nix run .#run
```

### 1. Initialisation

```bash
nix run .#init
```

This command:

- installs frontend dependencies
- creates and starts a local PostgreSQL instance under `.nix-state/`
- configures the application database and user
- applies Django migrations
- seeds realistic demo data for assessment

Seed credentials created by this step:

- `marker_teacher / markerpass123`
- `seed_host_1` to `seed_host_5` with password `seedpass123`

### 2. Run the Application

```bash
nix run .#run
```

This command starts both services and prints the access URLs.

Expected access points:

- frontend: `http://127.0.0.1:5173`
- backend: `http://127.0.0.1:8000`

Use `Ctrl + C` to stop the application.

### 3. Run Tests and Coverage

```bash
nix run .#tests
```

This command runs all automated tests non-interactively and writes coverage reports to:

- backend XML: `./coverage/backend/coverage.xml`
- backend HTML: `./coverage/backend/html/index.html`
- frontend HTML: `./coverage/frontend/index.html`
- frontend LCOV: `./coverage/frontend/lcov.info`

## Optional Nix Entry Points

### Development Shell

```bash
nix develop
```

This prints the available Nix entrypoints and drops the user into a shell with the required development tools.

### Seed Refresh

```bash
nix run .#seed
```

This re-runs the deterministic seed step and refreshes the demo accounts and public activities.

### Unseed

```bash
nix run .#unseed
```

This removes:

- the deterministic demo users
- seeded public activities
- live session data
- participant records
- response records

After this command completes, reseeding can be performed immediately with:

```bash
nix run .#seed
```

## Configuration Notes

The Nix workflow configures the following local runtime values automatically:

- PostgreSQL host: `127.0.0.1`
- PostgreSQL port: `55432`
- database name: `polling_db_fresh`
- database user: `polling_user`
- database password: `polling_password`
- frontend API base URL: `http://127.0.0.1:8000`

No additional manual environment configuration should be required when the Nix entrypoints are used from the repository root.

## Troubleshooting

If any of the required commands fail, check the following:

### 1. Run from the repository root

All Nix commands assume they are executed from the repository root containing `flake.nix`.

### 2. Remove stale local Nix state

If a previous PostgreSQL state is corrupted or partially initialised, remove the local state and rerun initialisation:

```bash
rm -rf .nix-state coverage
nix run .#init
```

### 3. Port conflicts

The project uses:

- backend: `8000`
- frontend: `5173`
- local PostgreSQL: `55432`

If these ports are already in use, stop the conflicting processes and rerun the Nix command.

### 4. Frontend dependencies changed

If the frontend lock state changed and there are local inconsistencies, remove the local dependency directory and rerun:

```bash
rm -rf frontend/node_modules
nix run .#init
```

### 5. Lock file integrity

The repository must include a committed `flake.lock`. Markers should assess exactly the pinned dependency versions in that file.

## Legacy Docker Workflow

Docker is available only as a convenience workflow for local development and is not the primary submission interface.

```bash
docker compose up --build
```

Expected access points for Docker:

- frontend: `http://localhost:5173`
- backend: `http://localhost:8000`

## Final Notes for Markers

- the Nix workflow is the authoritative workflow for assessment
- no manual database seeding is required beyond `nix run .#init`
- no extra services are expected to be installed outside Nix
- if `nix run .#tests` succeeds, all automated backend and frontend tests have completed non-interactively and coverage artifacts should exist under `./coverage/`
