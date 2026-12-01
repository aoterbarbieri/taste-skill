"""Persistencia local con SQLite (biblioteca estándar, sin ORM).

Tablas:
  subjects     asignaturas (Historia, Física, TOK...)
  folders      carpetas dentro de una asignatura (anidables)
  documents    archivos subidos (el original nunca se borra automáticamente)
  outputs      resultados generados (resúmenes, esquemas, exámenes...)
  chats/messages  conversaciones con el profesor particular
  flashcards   tarjetas con estado de repaso espaciado (SM-2)
  attempts     intentos de exámenes / preguntas, para el seguimiento de progreso
  history      registro de actividad
"""
from __future__ import annotations

import json
import sqlite3
import threading
import time
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator

SCHEMA = """
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS subjects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  program TEXT NOT NULL DEFAULT 'IB',          -- IB | Bachillerato | Otro
  ib_group INTEGER,                             -- 1..6 o NULL
  level TEXT,                                   -- HL | SL | NULL
  color TEXT NOT NULL DEFAULT '#6366f1',
  created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS folders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  parent_id INTEGER REFERENCES folders(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  folder_id INTEGER REFERENCES folders(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  original_name TEXT NOT NULL,
  stored_name TEXT NOT NULL,
  mime TEXT NOT NULL,
  kind TEXT NOT NULL,
  size INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  text TEXT NOT NULL DEFAULT '',
  structure TEXT NOT NULL DEFAULT '{}',
  analysis TEXT NOT NULL DEFAULT '{}',
  ocr_used INTEGER NOT NULL DEFAULT 0,
  warnings TEXT NOT NULL DEFAULT '[]',
  created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS outputs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  folder_id INTEGER REFERENCES folders(id) ON DELETE SET NULL,
  kind TEXT NOT NULL,             -- summary | outline | presentation | document | exam | flashcards | ib | research | chat
  title TEXT NOT NULL,
  content TEXT NOT NULL,          -- JSON
  source_ids TEXT NOT NULL DEFAULT '[]',
  file_name TEXT,                 -- archivo exportado (si existe)
  quality TEXT NOT NULL DEFAULT '{}',
  provider TEXT NOT NULL DEFAULT 'offline',
  created_at REAL NOT NULL,
  updated_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS chats (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'intermedio',
  document_ids TEXT NOT NULL DEFAULT '[]',
  created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id INTEGER NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  citations TEXT NOT NULL DEFAULT '[]',
  created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS flashcards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  deck TEXT NOT NULL,
  subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  topic TEXT NOT NULL DEFAULT '',
  front TEXT NOT NULL,
  back TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT '',
  ease REAL NOT NULL DEFAULT 2.5,
  interval_days REAL NOT NULL DEFAULT 0,
  repetitions INTEGER NOT NULL DEFAULT 0,
  due_at REAL NOT NULL,
  lapses INTEGER NOT NULL DEFAULT 0,
  created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
  topic TEXT NOT NULL,
  question TEXT NOT NULL,
  correct INTEGER NOT NULL,
  score REAL NOT NULL,
  created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  action TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  ref_kind TEXT,
  ref_id INTEGER,
  created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS refs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project TEXT NOT NULL DEFAULT 'General',
  data TEXT NOT NULL,              -- JSON estilo CSL (title, author, issued, DOI, URL...)
  verified INTEGER NOT NULL DEFAULT 0,
  verification TEXT NOT NULL DEFAULT '',
  source_kind TEXT NOT NULL DEFAULT 'desconocido',   -- primaria | secundaria | desconocido
  notes TEXT NOT NULL DEFAULT '',
  created_at REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_docs_subject ON documents(subject_id);
CREATE INDEX IF NOT EXISTS idx_outputs_subject ON outputs(subject_id);
CREATE INDEX IF NOT EXISTS idx_cards_due ON flashcards(due_at);
"""

TABLES = {"subjects", "folders", "documents", "outputs", "chats", "messages", "flashcards", "attempts", "history", "refs"}
_IDENT = __import__("re").compile(r"^[a-z_][a-z0-9_]*$")


def _check_ident(table: str, cols=()) -> None:
    """Los nombres de tabla y columna no pueden parametrizarse en SQL: se validan con lista blanca."""
    if table not in TABLES or not all(_IDENT.match(c) for c in cols):
        raise ValueError("Identificador SQL no permitido.")


JSON_FIELDS = {"data", "structure", "analysis", "warnings", "content", "source_ids", "quality",
               "document_ids", "citations"}


class Database:
    def __init__(self, path: Path):
        self.path = path
        self._lock = threading.RLock()
        self._conn = sqlite3.connect(str(path), check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        self._conn.executescript(SCHEMA)
        self._conn.commit()

    @contextmanager
    def tx(self) -> Iterator[sqlite3.Connection]:
        with self._lock:
            try:
                yield self._conn
                self._conn.commit()
            except Exception:
                self._conn.rollback()
                raise

    @staticmethod
    def _row(row: sqlite3.Row | None) -> dict[str, Any] | None:
        if row is None:
            return None
        d = dict(row)
        for k in JSON_FIELDS & d.keys():
            try:
                d[k] = json.loads(d[k]) if isinstance(d[k], str) else d[k]
            except json.JSONDecodeError:
                pass
        return d

    def query(self, sql: str, params: tuple | list = ()) -> list[dict[str, Any]]:
        with self._lock:
            return [self._row(r) for r in self._conn.execute(sql, params).fetchall()]  # type: ignore[misc]

    def one(self, sql: str, params: tuple | list = ()) -> dict[str, Any] | None:
        with self._lock:
            return self._row(self._conn.execute(sql, params).fetchone())

    def insert(self, table: str, values: dict[str, Any]) -> int:
        vals = {k: (json.dumps(v, ensure_ascii=False) if k in JSON_FIELDS and not isinstance(v, str) else v)
                for k, v in values.items()}
        _check_ident(table, vals)
        cols = ", ".join(vals)
        qs = ", ".join("?" for _ in vals)
        with self.tx() as c:
            cur = c.execute(f"INSERT INTO {table} ({cols}) VALUES ({qs})", tuple(vals.values()))  # nosec B608 - identificadores validados
            return int(cur.lastrowid)

    def update(self, table: str, row_id: int, values: dict[str, Any]) -> None:
        if not values:
            return
        vals = {k: (json.dumps(v, ensure_ascii=False) if k in JSON_FIELDS and not isinstance(v, str) else v)
                for k, v in values.items()}
        _check_ident(table, vals)
        sets = ", ".join(f"{k} = ?" for k in vals)
        with self.tx() as c:
            c.execute(f"UPDATE {table} SET {sets} WHERE id = ?", (*vals.values(), row_id))  # nosec B608 - identificadores validados

    def delete(self, table: str, row_id: int) -> None:
        _check_ident(table)
        with self.tx() as c:
            c.execute(f"DELETE FROM {table} WHERE id = ?", (row_id,))  # nosec B608 - tabla validada

    def log(self, action: str, detail: str = "", ref_kind: str | None = None, ref_id: int | None = None) -> None:
        self.insert("history", {"action": action, "detail": detail[:500], "ref_kind": ref_kind,
                                "ref_id": ref_id, "created_at": time.time()})


_db: Database | None = None


def get_db() -> Database:
    global _db
    if _db is None:
        from .config import get_settings
        _db = Database(get_settings().db_path)
    return _db


def reset_db() -> None:
    global _db
    _db = None
