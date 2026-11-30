"""Validación segura de archivos subidos.

- Lista blanca de extensiones + comprobación de la firma real del archivo
  (no basta con la extensión).
- Límite de tamaño configurable.
- Nombres de archivo saneados y almacenamiento con nombre aleatorio para
  evitar path traversal y colisiones.
"""
from __future__ import annotations

import hashlib
import re
import secrets
import unicodedata
import zipfile
from dataclasses import dataclass
from io import BytesIO
from pathlib import Path

KINDS: dict[str, str] = {
    ".pdf": "pdf", ".docx": "docx", ".pptx": "pptx", ".xlsx": "xlsx",
    ".txt": "text", ".md": "markdown", ".markdown": "markdown",
    ".png": "image", ".jpg": "image", ".jpeg": "image", ".webp": "image",
    ".tif": "image", ".tiff": "image", ".bmp": "image",
}
MIMES = {
    "pdf": "application/pdf",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "text": "text/plain", "markdown": "text/markdown", "image": "image/*",
}
_OOXML_MARKER = {"docx": "word/", "pptx": "ppt/", "xlsx": "xl/"}
MAX_ZIP_UNCOMPRESSED = 400 * 1024 * 1024  # defensa contra "zip bombs"


class UploadRejected(ValueError):
    pass


@dataclass
class ValidatedUpload:
    kind: str
    mime: str
    safe_name: str
    stored_name: str
    sha256: str
    size: int


def safe_filename(name: str) -> str:
    name = unicodedata.normalize("NFKC", name or "archivo")
    name = Path(name.replace("\\", "/")).name  # elimina cualquier ruta
    name = re.sub(r"[^\w.\- ()áéíóúüñÁÉÍÓÚÜÑ]", "_", name).strip(" .")
    return (name or "archivo")[:150]


def _check_signature(kind: str, data: bytes) -> None:
    head = data[:16]
    if kind == "pdf":
        if b"%PDF" not in data[:1024]:
            raise UploadRejected("El archivo no es un PDF válido.")
    elif kind in _OOXML_MARKER:
        if not head.startswith(b"PK\x03\x04"):
            raise UploadRejected(f"El archivo no es un {kind.upper()} válido.")
        try:
            with zipfile.ZipFile(BytesIO(data)) as z:
                names = z.namelist()
                total = sum(i.file_size for i in z.infolist())
        except zipfile.BadZipFile as e:
            raise UploadRejected(f"Archivo {kind.upper()} dañado.") from e
        if total > MAX_ZIP_UNCOMPRESSED:
            raise UploadRejected("El archivo descomprimido es demasiado grande.")
        if not any(n.startswith(_OOXML_MARKER[kind]) for n in names):
            raise UploadRejected(f"El contenido no corresponde a un {kind.upper()}.")
        if any(n.lower().endswith((".bin", ".vba")) and "vbaproject" in n.lower() for n in names):
            raise UploadRejected("Se rechazan documentos con macros.")
    elif kind == "image":
        sigs = (b"\x89PNG", b"\xff\xd8\xff", b"RIFF", b"II*\x00", b"MM\x00*", b"BM")
        if not any(head.startswith(s) for s in sigs):
            raise UploadRejected("La imagen no tiene un formato reconocido.")
    elif kind in ("text", "markdown"):
        if b"\x00" in data[:8192]:
            raise UploadRejected("El archivo de texto contiene datos binarios.")


def validate_upload(filename: str, data: bytes, max_mb: int) -> ValidatedUpload:
    if not data:
        raise UploadRejected("El archivo está vacío.")
    if len(data) > max_mb * 1024 * 1024:
        raise UploadRejected(f"El archivo supera el límite de {max_mb} MB.")
    name = safe_filename(filename)
    ext = Path(name).suffix.lower()
    kind = KINDS.get(ext)
    if not kind:
        raise UploadRejected(
            f"Formato '{ext or 'desconocido'}' no admitido. Formatos válidos: "
            + ", ".join(sorted(KINDS)))
    _check_signature(kind, data)
    return ValidatedUpload(
        kind=kind, mime=MIMES[kind], safe_name=name,
        stored_name=f"{secrets.token_hex(12)}{ext}",
        sha256=hashlib.sha256(data).hexdigest(), size=len(data),
    )


def resolve_inside(base: Path, name: str) -> Path:
    """Devuelve base/name garantizando que no sale de `base`."""
    p = (base / Path(name).name).resolve()
    if base.resolve() not in p.parents:
        raise UploadRejected("Ruta no permitida.")
    return p
