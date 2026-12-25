"""Serve the exported Expo site and API under one HTTPS origin."""
from pathlib import Path

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from main import app as api


class ExpoSite(StaticFiles):
    def lookup_path(self, path):
        result = super().lookup_path(path)
        if result[1] is None and not Path(path).suffix:
            return super().lookup_path(path + ".html")
        return result


app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.mount("/api", api)
app.mount("/", ExpoSite(directory=Path(__file__).resolve().parents[1] / "frontend" / "dist", html=True))
