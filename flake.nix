{
  description = "Nix entrypoints for the Interactive Polling System";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-25.05";
  };

  outputs = { self, nixpkgs }:
    let
      system = "x86_64-linux";
      pkgs = import nixpkgs { inherit system; };
      betterProfanity = pkgs.python312Packages.buildPythonPackage rec {
        pname = "better-profanity";
        version = "0.7.0";
        format = "wheel";

        src = pkgs.fetchurl {
          url = "https://files.pythonhosted.org/packages/f3/dd/0b074d89e903cc771721cde2c4bf3d8c9d114b5bd791af5c62bcf5fb9459/better_profanity-0.7.0-py3-none-any.whl";
          hash = "sha256-vUxSnqaqLbGqpQUkvh7RTQ/lxmTx/YjIvDiMfp+fAOg=";
        };

        doCheck = false;
      };

      pythonEnv = pkgs.python312.withPackages (ps: [
        ps.coverage
        ps.django
        ps.channels
        ps.daphne
        ps.django-cors-headers
        ps.djangorestframework
        ps.psycopg
        ps.python-dotenv
        ps."djangorestframework-simplejwt"
        betterProfanity
      ]);

      commonEnv = ''
        if git rev-parse --show-toplevel >/dev/null 2>&1; then
          PROJECT_ROOT="$(git rev-parse --show-toplevel)"
        else
          PROJECT_ROOT="$PWD"
        fi
        export PROJECT_ROOT
        export BACKEND_DIR="$PROJECT_ROOT/backend"
        export FRONTEND_DIR="$PROJECT_ROOT/frontend"
        export STATE_DIR="$PROJECT_ROOT/.nix-state"
        export PGDATA_DIR="$STATE_DIR/postgres"
        export PGSOCKET_DIR="$STATE_DIR/postgres-socket"
        export PGLOG="$STATE_DIR/postgres.log"
        export COVERAGE_DIR="$PROJECT_ROOT/coverage"

        if [ ! -f "$PROJECT_ROOT/flake.nix" ]; then
          echo "Run this command from the repository root." >&2
          exit 1
        fi

        export PGHOST="127.0.0.1"
        export PGPORT="55432"
        export DB_NAME="polling_db_fresh"
        export DB_USER="polling_user"
        export DB_PASSWORD="polling_password"

        export POSTGRES_DB="$DB_NAME"
        export POSTGRES_USER="$DB_USER"
        export POSTGRES_PASSWORD="$DB_PASSWORD"
        export POSTGRES_HOST="$PGHOST"
        export POSTGRES_PORT="$PGPORT"
        export DJANGO_SETTINGS_MODULE="backend.settings"
        export CI="1"

        mkdir -p "$STATE_DIR" "$PGSOCKET_DIR" "$COVERAGE_DIR"
      '';

      postgresHelpers = ''
        ensure_postgres() {
          local role_exists
          local db_exists

          mkdir -p "$STATE_DIR"

          if [ ! -f "$PGDATA_DIR/PG_VERSION" ]; then
            initdb --auth=trust --username=postgres --pgdata "$PGDATA_DIR" >/dev/null
          fi

          POSTGRES_STARTED_BY_SCRIPT=0
          if ! pg_ctl -D "$PGDATA_DIR" status >/dev/null 2>&1; then
            POSTGRES_STARTED_BY_SCRIPT=1
            pg_ctl \
              -D "$PGDATA_DIR" \
              -l "$PGLOG" \
              -o "-F -h 127.0.0.1 -k $PGSOCKET_DIR -p $PGPORT" \
              start >/dev/null
          fi

          for _ in $(seq 1 30); do
            if pg_isready -h "$PGHOST" -p "$PGPORT" -U postgres >/dev/null 2>&1; then
              break
            fi
            sleep 1
          done

          if ! pg_isready -h "$PGHOST" -p "$PGPORT" -U postgres >/dev/null 2>&1; then
            echo "PostgreSQL failed to start. Check $PGLOG." >&2
            exit 1
          fi

          role_exists="$(
            psql -h "$PGHOST" -p "$PGPORT" -U postgres -d postgres -tAc \
              "SELECT 1 FROM pg_roles WHERE rolname = '$DB_USER';"
          )"
          if [ "$role_exists" != "1" ]; then
            createuser -h "$PGHOST" -p "$PGPORT" -U postgres "$DB_USER"
          fi

          psql -h "$PGHOST" -p "$PGPORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -c \
            "ALTER USER \"$DB_USER\" WITH LOGIN CREATEDB PASSWORD '$DB_PASSWORD';" >/dev/null

          db_exists="$(
            psql -h "$PGHOST" -p "$PGPORT" -U postgres -d postgres -tAc \
              "SELECT 1 FROM pg_database WHERE datname = '$DB_NAME';"
          )"
          if [ "$db_exists" != "1" ]; then
            createdb -h "$PGHOST" -p "$PGPORT" -U postgres -O "$DB_USER" "$DB_NAME"
          fi
        }

        stop_postgres_if_started() {
          if [ "''${POSTGRES_STARTED_BY_SCRIPT:-0}" -eq 1 ]; then
            pg_ctl -D "$PGDATA_DIR" -m fast stop >/dev/null
          fi
        }

        ensure_frontend_dependencies() {
          if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
            echo "Frontend dependencies are missing. Run 'nix run .#init' first." >&2
            exit 1
          fi
        }

        create_marker_account() {
          cd "$BACKEND_DIR"
          python manage.py shell -c "
from django.contrib.auth import get_user_model
User = get_user_model()
user, _ = User.objects.get_or_create(
    username='marker_teacher',
    defaults={'email': 'marker_teacher@example.com'},
)
user.set_password('markerpass123')
user.save()
print('marker_teacher / markerpass123')
"
        }
      '';

      initApp = pkgs.writeShellApplication {
        name = "init";
        runtimeInputs = [
          pkgs.bash
          pkgs.nodejs_22
          pkgs.postgresql_16
          pkgs.git
          pythonEnv
        ];
        text = ''
          set -euo pipefail
          ${commonEnv}
          ${postgresHelpers}

          ensure_postgres
          trap stop_postgres_if_started EXIT

          cd "$FRONTEND_DIR"
          npm ci --no-audit --no-fund

          cd "$BACKEND_DIR"
          python manage.py migrate
          create_marker_account
          python manage.py seed_public_activities --count 25 --questions-per-activity 4 --owner-count 5

          cat <<EOF
Initialization complete.

Application entrypoint:
  nix run .#run

Automated tests:
  nix run .#tests

Seed credentials:
  marker_teacher / markerpass123
  seed_host_1 .. seed_host_5 / seedpass123
EOF
        '';
      };

      runApp = pkgs.writeShellApplication {
        name = "run";
        runtimeInputs = [
          pkgs.bash
          pkgs.git
          pkgs.nodejs_22
          pkgs.postgresql_16
          pythonEnv
        ];
        text = ''
          set -euo pipefail
          ${commonEnv}
          ${postgresHelpers}

          ensure_postgres
          ensure_frontend_dependencies

          pids=()
          cleanup() {
            for pid in "''${pids[@]:-}"; do
              if kill -0 "$pid" >/dev/null 2>&1; then
                kill "$pid" >/dev/null 2>&1 || true
                wait "$pid" >/dev/null 2>&1 || true
              fi
            done
            stop_postgres_if_started
          }
          trap cleanup EXIT INT TERM

          cd "$BACKEND_DIR"
          python manage.py migrate
          python manage.py runserver 0.0.0.0:8000 --noreload &
          pids+=("$!")

          cd "$FRONTEND_DIR"
          npm run dev -- --host 0.0.0.0 --port 5173 --strictPort &
          pids+=("$!")

          cat <<EOF
Application started.

Frontend: http://127.0.0.1:5173
Backend:  http://127.0.0.1:8000

Open the frontend with either localhost or 127.0.0.1, but keep the hostname
consistent across frontend and backend in the browser.

Seed credentials:
  marker_teacher / markerpass123
  seed_host_1 .. seed_host_5 / seedpass123
EOF

          wait -n "''${pids[@]}"
        '';
      };

      testsApp = pkgs.writeShellApplication {
        name = "tests";
        runtimeInputs = [
          pkgs.bash
          pkgs.git
          pkgs.nodejs_22
          pkgs.postgresql_16
          pythonEnv
        ];
        text = ''
          set -euo pipefail
          ${commonEnv}
          ${postgresHelpers}

          ensure_postgres
          ensure_frontend_dependencies
          trap stop_postgres_if_started EXIT

          rm -rf "$COVERAGE_DIR"
          mkdir -p "$COVERAGE_DIR/backend" "$COVERAGE_DIR/frontend"

          cd "$BACKEND_DIR"
          coverage erase
          coverage run --source=. manage.py test
          coverage xml -o "$COVERAGE_DIR/backend/coverage.xml"
          coverage html -d "$COVERAGE_DIR/backend/html"
          echo
          echo "Backend coverage summary:"
          coverage report
          echo

          cd "$FRONTEND_DIR"
          npm run test:coverage -- \
            --coverage.reportsDirectory "$COVERAGE_DIR/frontend" \
            --coverage.reporter=html \
            --coverage.reporter=lcov \
            --coverage.reporter=text-summary

          cat <<EOF
Test run complete.

Coverage output:
  backend XML:  ./coverage/backend/coverage.xml
  backend HTML: ./coverage/backend/html/index.html
  frontend HTML: ./coverage/frontend/index.html
  frontend LCOV: ./coverage/frontend/lcov.info
EOF
        '';
      };

      seedApp = pkgs.writeShellApplication {
        name = "seed";
        runtimeInputs = [
          pkgs.bash
          pkgs.git
          pkgs.postgresql_16
          pythonEnv
        ];
        text = ''
          set -euo pipefail
          ${commonEnv}
          ${postgresHelpers}

          ensure_postgres
          trap stop_postgres_if_started EXIT

          cd "$BACKEND_DIR"
          python manage.py migrate
          create_marker_account
          python manage.py seed_public_activities --count 25 --questions-per-activity 4 --owner-count 5
        '';
      };

      unseedApp = pkgs.writeShellApplication {
        name = "unseed";
        runtimeInputs = [
          pkgs.bash
          pkgs.git
          pkgs.postgresql_16
          pythonEnv
        ];
        text = ''
          set -euo pipefail
          ${commonEnv}
          ${postgresHelpers}

          ensure_postgres
          trap stop_postgres_if_started EXIT

          cd "$BACKEND_DIR"
          python manage.py migrate
          python manage.py unseed_demo_data
        '';
      };
    in
    {
      formatter.${system} = pkgs.nixfmt-rfc-style;

      packages.${system} = {
        default = runApp;
        init = initApp;
        run = runApp;
        tests = testsApp;
        seed = seedApp;
        unseed = unseedApp;
      };

      apps.${system} = {
        default = {
          type = "app";
          program = "${runApp}/bin/run";
        };
        init = {
          type = "app";
          program = "${initApp}/bin/init";
        };
        run = {
          type = "app";
          program = "${runApp}/bin/run";
        };
        tests = {
          type = "app";
          program = "${testsApp}/bin/tests";
        };
        seed = {
          type = "app";
          program = "${seedApp}/bin/seed";
        };
        unseed = {
          type = "app";
          program = "${unseedApp}/bin/unseed";
        };
      };

      devShells.${system}.default = pkgs.mkShell {
        packages = [
          pkgs.git
          pkgs.nodejs_22
          pkgs.postgresql_16
          pythonEnv
        ];

        shellHook = ''
          cat <<EOF
Available entrypoints:
  nix run .#init   Prepare database, install frontend deps, migrate, and seed data
  nix run .#run    Start Django and Vite for local marking/demo
  nix run .#tests  Run backend and frontend tests with coverage output in ./coverage
  nix run .#seed   Re-run the deterministic seed step
  nix run .#unseed Remove demo users, seeded activities, and transient session data
EOF
        '';
      };
    };
}
