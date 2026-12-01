def test_full_flow(client, md_bytes, pdf_bytes, docx_bytes):
    s = client.post("/api/subjects", json={"name": "Historia", "ib_group": 3, "level": "HL"}).json()
    folders = {f["name"]: f["id"] for f in client.get("/api/subjects").json()[0]["folders"]}
    assert {"Apuntes", "Esquemas", "Resúmenes", "Exámenes"} <= set(folders)
    up = client.post("/api/documents", files={"file": ("rev.pdf", pdf_bytes, "application/pdf")},
                     data={"subject_id": s["id"], "folder_id": folders["Apuntes"]}).json()
    assert up["analysis"]["definitions"] and len(up["suggested_actions"]) >= 9
    d2 = client.post("/api/documents", files={"file": ("rev.md", md_bytes, "text/markdown")}).json()
    # renombrar y mover
    r = client.patch(f"/api/documents/{d2['id']}", json={"title": "Apuntes de clase", "subject_id": s["id"], "folder_id": folders["Esquemas"]}).json()
    assert r["title"] == "Apuntes de clase" and r["folder_id"] == folders["Esquemas"]
    assert client.post("/api/documents/compare", json={"document_ids": [up["id"], d2["id"]]}).status_code == 200
    assert "Apuntes unificados" in client.post("/api/documents/merge", json={"document_ids": [up["id"], d2["id"]]}).json()["markdown"]
    out = client.post("/api/generate/summary", json={"document_ids": [up["id"]], "kind": "intermedio", "subject_id": s["id"]}).json()
    # edición antes de exportar
    edited = client.patch(f"/api/outputs/{out['id']}", json={"markdown": "# Editado\nTexto mío."}).json()
    assert edited["content"]["markdown"].startswith("# Editado")
    assert client.get(f"/api/outputs/{out['id']}/export?format=docx").status_code == 200
    assert client.get("/api/outputs?subject_id=%d" % s["id"]).json()
    assert client.get("/api/history").json()


def test_exports_all_formats(client, md_bytes):
    d = client.post("/api/documents", files={"file": ("rev.md", md_bytes, "text/markdown")}).json()["id"]
    o = client.post("/api/generate/outline", json={"document_ids": [d], "kind": "cronologia"}).json()["id"]
    for fmt, magic in (("pdf", b"%PDF"), ("png", b"\x89PNG"), ("svg", b"<svg"), ("mmd", b"timeline")):
        r = client.get(f"/api/outputs/{o}/export?format={fmt}")
        assert r.status_code == 200 and magic in r.content[:200], fmt
    p = client.post("/api/generate/presentation", json={"document_ids": [d], "n_slides": 6}).json()["id"]
    assert client.get(f"/api/outputs/{p}/export?format=pptx").content[:2] == b"PK"
    assert client.get(f"/api/outputs/{p}/export?format=pdf").content[:4] == b"%PDF"
    g = client.post("/api/generate/document", json={"document_ids": [d], "kind": "glosario"}).json()["id"]
    assert client.get(f"/api/outputs/{g}/export?format=xlsx").content[:2] == b"PK"
    assert client.get(f"/api/outputs/{g}/export?format=exe").status_code == 400


def test_exam_hides_answers_until_graded(client, md_bytes):
    d = client.post("/api/documents", files={"file": ("rev.md", md_bytes, "text/markdown")}).json()["id"]
    e = client.post("/api/exams", json={"document_ids": [d], "minutes": 15}).json()
    assert e["questions"] and all("answer" not in q for q in e["questions"])
    g = client.post(f"/api/exams/{e['id']}/grade", json={"answers": {}}).json()
    assert g["percent"] == 0 and "orientativa" in g["note"]


def test_tutor_cites_sources(client, md_bytes):
    d = client.post("/api/documents", files={"file": ("rev.md", md_bytes, "text/markdown")}).json()["id"]
    r = client.post("/api/tutor/ask", json={"question": "¿Qué es el absolutismo?", "document_ids": [d], "level": "basico"}).json()
    assert "Absolutismo" in r["answer"] and r["citations"] and r["citations"][0]["document"]
    chat = client.get(f"/api/tutor/chats/{r['chat_id']}").json()
    assert len(chat["messages"]) == 2


def test_flashcards_review_cycle(client, md_bytes):
    d = client.post("/api/documents", files={"file": ("rev.md", md_bytes, "text/markdown")}).json()["id"]
    g = client.post("/api/flashcards/generate", json={"document_ids": [d], "deck": "Rev"}).json()
    cards = client.get("/api/flashcards?deck=Rev&due_only=true").json()
    assert len(cards) == g["count"] > 0
    after = client.post(f"/api/flashcards/{cards[0]['id']}/review", json={"quality": 5}).json()
    assert after["repetitions"] == 1 and after["due_at"] > cards[0]["due_at"]
    assert client.get("/api/progress").json()["flashcards"]["total"] >= g["count"]


def test_ib_and_research_endpoints(client):
    assert client.get("/api/ib/reference").json()["components"]["tok_essay"]["word_limit"] == 1600
    r = client.post("/api/ib/review", json={"component": "tok_essay", "text": "El conocimiento es interesante. " * 20}).json()
    assert r["automatic_checks"]["observations"]
    assert client.post("/api/research/search", json={"query": "x y"}).status_code == 403
    ref = client.post("/api/research/references", json={"item": {"title": "Mi fuente", "author": [{"family": "Ruiz", "given": "Eva"}],
                                                                  "issued": {"date-parts": [[2010]]}}}).json()
    bib = client.get("/api/research/bibliography?style=apa").json()
    assert bib["unverified"] >= 1 and "(no verificada)" in bib["markdown"]
    client.delete(f"/api/research/references/{ref['id']}")


def test_status_and_skills(client):
    st = client.get("/api/status").json()
    assert st["ai"]["active"] == "offline"
    names = {s["name"] for s in client.get("/api/skills").json()}
    assert {"smart-summarizer", "ib-tutor", "presentation-designer"} <= names
