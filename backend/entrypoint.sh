#!/bin/sh
set -eu

python - <<'PY'
import os
import time

import psycopg

config = {
    "dbname": os.getenv("POSTGRES_DB", "polling_db_fresh"),
    "user": os.getenv("POSTGRES_USER", "polling_user"),
    "password": os.getenv("POSTGRES_PASSWORD", "polling_password"),
    "host": os.getenv("POSTGRES_HOST", "db"),
    "port": os.getenv("POSTGRES_PORT", "5432"),
}

for attempt in range(30):
    try:
        with psycopg.connect(**config):
            print("Database connection established.")
        break
    except Exception as exc:
        print(f"Waiting for database ({attempt + 1}/30): {exc}")
        time.sleep(2)
else:
    raise SystemExit("Database did not become available in time.")
PY

python manage.py migrate --noinput
python manage.py collectstatic --noinput

exec daphne -b 0.0.0.0 -p 8000 backend.asgi:application
