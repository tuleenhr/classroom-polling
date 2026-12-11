> **About this copy.** This classroom polling system was built by Team Allocated 2, eight students at King's College London, as a software engineering group project in 2026. This is a clean copy of the team's private repository: the final code in one commit, without the commit history or the generated test-coverage reports. It's published as a portfolio copy by Tuleen Rowaihy, one of the authors listed below.

# Interactive Polling System - Team Allocated 2

An interactive classroom polling platform for creating question-based activities,
running live sessions, and collecting student responses in real time.

https://a1n2d3r4e5w.co.uk

## Authors

Claire Yindom Sussussi
Milli Ruseva
Tuleen Rowaihy
Oscar Lin
Kaun-Hung Lin
Damla Kose
Joshua Hodes
Mackenzie Cusk    

## Features

Teachers can:
- create, edit, delete, and organise activities
- group activities into categories
- share activities with collaborators or publish them publicly
- copy public activities into their own workspace
- build activities from multiple question types
- host live polling sessions from eligible activities

Students can:
- join a live session with a room code or QR code
- answer questions as they are broadcast
- view response-driven screens such as statistics and leaderboards during a session
- review their own past session summaries

Supported question types:
- true/false
- multiple choice
- text response
- ordering

Additional features:
- optional code snippets on questions
- optional time limits per question

## Tech Stack

- Backend: Django + Django Channels (ASGI only)
- Frontend: React (Vite)
- Database: PostgreSQL
- Real-time: WebSockets via Channels
- Auth: Django authentication + JWT for refresh, guest participation for students

## Project Structure

```
backend/   Django project, API, websocket handling, backend tests
frontend/  React application, component/page tests, styling
```

## System Architecture

The following UML Component Diagram outlines the structural relationship between the core modules of the Interactive Polling System.

<img width="714" height="1600" alt="WhatsApp Image 2026-03-30 at 13 43 02 (1)" src="https://github.com/user-attachments/assets/edd28843-43f4-45a9-98f1-19e6f04b5810" />


## Reused Libraries and Sources

This project reuses the following third-party frameworks and libraries. Exact
package versions are recorded in `frontend/package-lock.json`,
`backend/requirements.txt`, and `flake.lock`.

### Reused Code

No reused code

### Libraries

- [Django](https://www.djangoproject.com/) for the main backend framework, ORM,
  authentication, and admin functionality.
- [Django REST Framework](https://www.django-rest-framework.org/) for API views,
  serializers, and permission handling.
- [Channels](https://channels.readthedocs.io/) and
  [Daphne](https://github.com/django/daphne) for ASGI and WebSocket support
  during live polling sessions.
- [django-cors-headers](https://github.com/adamchainz/django-cors-headers) for
  CORS handling between the React frontend and Django backend.
- [djangorestframework-simplejwt](https://django-rest-framework-simplejwt.readthedocs.io/)
  and [PyJWT](https://pyjwt.readthedocs.io/) for JWT token generation and
  validation.
- [psycopg](https://www.psycopg.org/psycopg3/) as the PostgreSQL database
  driver.
- [python-dotenv](https://github.com/theskumar/python-dotenv) for loading local
  environment variables.
- [better-profanity](https://github.com/snguyenthanh/better_profanity) for
  filtering inappropriate participant nicknames.
- [React](https://react.dev/) and [React DOM](https://react.dev/) for the main
  frontend component model and rendering.
- [React Router](https://reactrouter.com/) for client-side routing.
- [Vite](https://vite.dev/) for frontend development and build tooling.
- [qrcode.react](https://github.com/zpao/qrcode.react) and
  [html5-qrcode](https://github.com/mebjas/html5-qrcode) for QR code generation
  and scanning.
- [dnd-kit](https://dndkit.com/) (`@dnd-kit/core`,
  `@dnd-kit/sortable`, `@dnd-kit/utilities`) for drag-and-drop ordering
  questions.
- [KaTeX](https://katex.org/) for mathematical notation rendering.
- [react-syntax-highlighter](https://github.com/react-syntax-highlighter/react-syntax-highlighter)
  for displaying code snippets in questions.
- [jwt-decode](https://github.com/auth0/jwt-decode) for decoding JWT payloads
  on the client.
- [jsPDF](https://github.com/parallax/jsPDF) and
  [jsPDF-AutoTable](https://github.com/simonbengtsson/jsPDF-AutoTable) for PDF
  export functionality.
- [Flaticon UIcons](https://www.npmjs.com/package/@flaticon/flaticon-uicons) as
  the icon set used in the interface.
- [Axios](https://axios-http.com/) in `frontend/src/activities.js` for a legacy
  authenticated API helper.
- [Vitest](https://vitest.dev/) and
  [`@vitest/coverage-v8`](https://vitest.dev/guide/coverage.html) for frontend
  unit testing and coverage reporting.
- [Testing Library](https://testing-library.com/)
  (`@testing-library/react`, `@testing-library/dom`,
  `@testing-library/user-event`, `@testing-library/jest-dom`) and
  [jsdom](https://github.com/jsdom/jsdom) for component and interaction tests.
- [ESLint](https://eslint.org/) and
  [`@vitejs/plugin-react`](https://github.com/vitejs/vite-plugin-react/tree/main/packages/plugin-react)
  for linting and React integration in the Vite toolchain.

### AI Use

- ChatGPT used to generate the lists of adjectives and nouns used for random names (helpers.py, 7:16).
- Claude and ChatGPT used to assist deployment with Nix.
- OpenAI Codex used to identify test cases to use in testing files. 
- OpenAI Codex used as an alternative to the React Refactor VSCode extension. In this case, AI wrote no new logic, rather identified areas that needed refactoring, which was then completed by us. 
- OpenAI Codex used to assist code compliance with ESLint rules.
- OpenAI Codex was provided with the git repository and handbook mark scheme as context, and asked to point out any dropped marks. All changes/fixes were made by us. 

## Nix Workflow

This repository is designed to be assessed from a pinned Nix flake on
`x86_64-linux`. The canonical examiner workflow is:

```bash
nix run .#init
nix run .#tests
nix run .#run
```
If flakes are not enabled globally prefix commands with: nix --extra-experimental-features "nix-command flakes"  
E.g: nix --extra-experimental-features "nix-command flakes" run .#init

### Required Repository Files

- `flake.nix`
- `flake.lock`
- all backend, frontend, test, and configuration files needed by the commands above

### Entry Points

#### Initialise
```bash
nix run .#init
```

What it does:
- installs frontend dependencies
- starts and configures a local PostgreSQL instance under `.nix-state/`
- applies Django migrations
- seeds realistic demo data

Seed credentials:
- `marker_teacher / markerpass123`
- `seed_host_1` to `seed_host_5` with password `seedpass123`

#### Run the application
```bash
nix run .#run
```

URLs:
- Frontend: `http://127.0.0.1:5173`
- Backend: `http://127.0.0.1:8000`

Use `Ctrl + C` to stop both processes.

#### Run tests and coverage
```bash
nix run .#tests
```

Coverage output:
- backend XML: `./coverage/backend/coverage.xml`
- backend HTML: `./coverage/backend/html/index.html`
- frontend HTML: `./coverage/frontend/index.html`
- frontend LCOV: `./coverage/frontend/lcov.info`

#### Development shell
```bash
nix develop
```

This prints a short list of available entrypoints.

#### Optional reseeding
```bash
nix run .#seed
```

This refreshes the seeded public activities and demo accounts.

#### Optional unseeding
```bash
nix run .#unseed
```

This removes the deterministic demo users, seeded public activities, and transient
session data so that reseeding can be performed immediately afterwards.

## Legacy Docker Workflow

Docker is still available for local convenience, but the submission contract is
validated through Nix rather than Docker Compose.

```bash
docker compose up --build
```

Services:
- Backend: `http://localhost:8000`
- Frontend: `http://localhost:5173`

### Common Docker Commands

- Stop services: `Ctrl + C`
- Remove containers and network:
  ```bash
  docker compose down
  ```
- Remove containers and all volumes, including DB data:
  ```bash
  docker compose down -v
  ```

### Troubleshooting

- If ports are in use, stop local services on `8000`, `5173`, `5432`, or `55432`.
- If Docker fails to build, run `docker compose build --no-cache`.
- If a previous Nix database state is corrupted, remove `.nix-state/` and rerun `nix run .#init`.
