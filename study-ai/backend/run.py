"""Arranque de STUDY AI: python run.py  (escucha solo en tu ordenador: 127.0.0.1)."""
import os

import uvicorn

if __name__ == "__main__":
    uvicorn.run("studyai.api.app:app", host=os.environ.get("STUDYAI_HOST", "127.0.0.1"),
                port=int(os.environ.get("STUDYAI_PORT", "8000")), reload=False)
