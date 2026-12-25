import os
from pathlib import Path

import psycopg
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent

# Retained for compatibility with legacy setup scripts.
ADMIN = ROOT / ".pg-admin.bin"
APP = ROOT / ".pg-app.bin"

# Always load backend/.env, independent of the working directory.
load_dotenv(ROOT / ".env", override=False)


def database_url():
    url = os.getenv("DATABASE_URL")
    if not url:
        raise RuntimeError(
            "DATABASE_URL is missing. Check backend/.env."
        )
    return url


def protect(password):
    raise RuntimeError(
        "Local PostgreSQL credential storage is disabled. "
        "Configure Neon credentials in backend/.env."
    )


def connect(path=None, **kwargs):
    if path is not None:
        raise RuntimeError(
            "Legacy local PostgreSQL connections are disabled. "
            "Use Neon DATABASE_URL instead."
        )

    kwargs.setdefault("connect_timeout", 15)
    return psycopg.connect(database_url(), **kwargs)
