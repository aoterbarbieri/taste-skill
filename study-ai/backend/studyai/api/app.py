"""Aplicación FastAPI de STUDY AI."""
from __future__ import annotations

import shutil

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from .. import __version__
from ..ai.providers import AIError, provider_status
from ..config import PROJECT_DIR, get_settings
from ..documents.extract import ocr_available
from ..skills_runtime.loader import load_all
from . import routes_generate, routes_ib_research, routes_library, routes_study


def create_app() -> FastAPI:
    s = get_settings()
    app = FastAPI(title="STUDY AI", version=__version__, docs_url="/api/docs", openapi_url="/api/openapi.json")
    app.add_middleware(CORSMiddleware, allow_origins=s.cors_origins, allow_methods=["*"], allow_headers=["*"])

    @app.middleware("http")
    async def security_headers(request: Request, call_next):
        resp = await call_next(request)
        resp.headers["X-Content-Type-Options"] = "nosniff"
        resp.headers["X-Frame-Options"] = "DENY"
        resp.headers["Referrer-Policy"] = "no-referrer"
        return resp

    @app.exception_handler(AIError)
    async def ai_error(_: Request, exc: AIError):
        return JSONResponse({"detail": str(exc)}, status_code=503)

    for r in (routes_library.router, routes_generate.router, routes_study.router, routes_ib_research.router):
        app.include_router(r, prefix="/api")

    @app.get("/api/status")
    def status():
        st = provider_status()
        return {"version": __version__, "ai": st, "ocr": ocr_available(), "ocr_languages": s.ocr_languages,
                "libreoffice": bool(shutil.which("soffice") or shutil.which("libreoffice")),
                "external_research": s.allow_external_research, "max_upload_mb": s.max_upload_mb,
                "skills": len(load_all()), "data_dir": str(s.data_dir)}

    @app.get("/api/skills")
    def skills():
        return [{k: v for k, v in sk.items() if k != "body"} for sk in load_all().values()]

    @app.get("/api/skills/{name}")
    def skill(name: str):
        sk = load_all().get(name)
        return sk or JSONResponse({"detail": "Skill no encontrada."}, status_code=404)

    dist = PROJECT_DIR / "frontend" / "dist"
    if dist.is_dir():
        app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")

        @app.get("/{path:path}", include_in_schema=False)
        def spa(path: str):
            f = (dist / path).resolve()
            if path and dist.resolve() in f.parents and f.is_file():
                return FileResponse(f)
            return FileResponse(dist / "index.html")
    return app


app = create_app()
