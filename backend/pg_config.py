from getpass import getpass
import os
from pathlib import Path
import psycopg
import win32crypt

ROOT = Path(__file__).resolve().parent
ADMIN = ROOT / ".pg-admin.bin"
APP = ROOT / ".pg-app.bin"


def database_url():
    env = ROOT / ".env"
    settings = {}
    if env.exists():
        for line in env.read_text(encoding="utf-8-sig").splitlines():
            key, _, value = line.partition("=")
            settings[key.strip()] = value.strip().strip("'\"")
    if os.getenv("ROADNEXUS_USE_NEON", settings.get("ROADNEXUS_USE_NEON")) != "1":
        return None
    url = os.getenv("DATABASE_URL") or settings.get("DATABASE_URL")
    if not url:
        raise RuntimeError("Neon requires DATABASE_URL")
    return url


def protect(password):
    return win32crypt.CryptProtectData(password.encode(), "RoadNexus PostgreSQL", None, None, None, 1)


def connect(path=APP, **kwargs):
    if path == APP:
        url = database_url()
        if url:
            return psycopg.connect(url, connect_timeout=15, **kwargs)
    password = win32crypt.CryptUnprotectData(path.read_bytes(), None, None, None, 1)[1].decode()
    return psycopg.connect(host="localhost", port=5432, dbname="roadnexus",
                           user="postgres" if path == ADMIN else "roadnexus_api",
                           password=password, connect_timeout=5, **kwargs)


if __name__ == "__main__":
    while True:
        password = getpass("RoadNexus - local PostgreSQL 18 postgres password (hidden): ")
        try:
            with psycopg.connect(host="localhost", port=5432, dbname="roadnexus",
                                 user="postgres", password=password, connect_timeout=5):
                ADMIN.write_bytes(protect(password))
            break
        except psycopg.OperationalError:
            print("Connection failed. Check password and server or press Ctrl+C to cancel.")
