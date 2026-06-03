"""
CourseDeck 雲端同步後端
========================
提供 CourseDeck 前端跨裝置同步用的最小化 REST API。

- 採「後寫優先 (last-write-wins)」:每筆記錄附帶 updatedAt / uploadedAt 時間戳,
  push 時僅在傳入版本較新(或後端不存在)時覆寫。
- 資料以 SQLite 儲存,結構為通用的 (kind, id, updated_at, data) 表,
  其中 data 為該筆記錄的 JSON 字串(檔案內容以 base64 內嵌)。
- 認證採選用的 Bearer Token:設定環境變數 COURSEDECK_TOKEN 後即啟用。

啟動方式:
    cd course-platform/server
    pip install -r requirements.txt
    uvicorn main:app --host 0.0.0.0 --port 8000 --reload
"""

import json
import os
import sqlite3
import time
from contextlib import contextmanager

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware

DB_PATH = os.environ.get("COURSEDECK_DB", os.path.join(os.path.dirname(__file__), "coursedeck.db"))
AUTH_TOKEN = os.environ.get("COURSEDECK_TOKEN", "").strip()

KINDS = ("courses", "notes", "assignments", "files")

app = FastAPI(title="CourseDeck Sync API", version="1.0.0")

# 本地工具,放寬 CORS 讓任意前端來源皆可連線
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ----------------------------- 資料庫 -----------------------------
@contextmanager
def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db():
    with get_db() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS records (
                kind       TEXT NOT NULL,
                id         TEXT NOT NULL,
                updated_at INTEGER NOT NULL DEFAULT 0,
                data       TEXT NOT NULL,
                PRIMARY KEY (kind, id)
            )
            """
        )


init_db()


def _stamp(record: dict) -> int:
    """取得記錄的後設時間戳(毫秒)。"""
    return int(record.get("updatedAt") or record.get("uploadedAt") or record.get("createdAt") or 0)


# ----------------------------- 認證 -----------------------------
def require_auth(authorization: str | None):
    if not AUTH_TOKEN:
        return  # 未設定 token 即不啟用認證
    expected = f"Bearer {AUTH_TOKEN}"
    if authorization != expected:
        raise HTTPException(status_code=401, detail="未授權:存取權杖不正確")


# ----------------------------- 端點 -----------------------------
@app.get("/api/health")
def health(authorization: str | None = Header(default=None)):
    require_auth(authorization)
    counts = {}
    with get_db() as conn:
        for kind in KINDS:
            row = conn.execute("SELECT COUNT(*) AS c FROM records WHERE kind = ?", (kind,)).fetchone()
            counts[kind] = row["c"]
    return {"status": "ok", "counts": counts}


@app.get("/api/pull")
def pull(authorization: str | None = Header(default=None)):
    """回傳後端完整快照,格式與前端匯出檔一致。"""
    require_auth(authorization)
    payload = {"app": "CourseDeck", "version": 2, "exportedAt": int(time.time() * 1000)}
    with get_db() as conn:
        for kind in KINDS:
            rows = conn.execute("SELECT data FROM records WHERE kind = ?", (kind,)).fetchall()
            payload[kind] = [json.loads(r["data"]) for r in rows]
    return payload


@app.post("/api/push")
async def push(request: Request, authorization: str | None = Header(default=None)):
    """接收前端完整快照,逐筆以後寫優先 upsert。"""
    require_auth(authorization)
    payload = await request.json()
    if payload.get("app") != "CourseDeck":
        raise HTTPException(status_code=400, detail="資料格式不符")

    upserted = {k: 0 for k in KINDS}
    with get_db() as conn:
        for kind in KINDS:
            for record in payload.get(kind, []) or []:
                rid = record.get("id")
                if not rid:
                    continue
                incoming_stamp = _stamp(record)
                existing = conn.execute(
                    "SELECT updated_at FROM records WHERE kind = ? AND id = ?", (kind, rid)
                ).fetchone()
                if existing is None or incoming_stamp > existing["updated_at"]:
                    conn.execute(
                        "INSERT OR REPLACE INTO records (kind, id, updated_at, data) VALUES (?, ?, ?, ?)",
                        (kind, rid, incoming_stamp, json.dumps(record, ensure_ascii=False)),
                    )
                    upserted[kind] += 1
    return {"status": "ok", "upserted": upserted}


@app.delete("/api/records/{kind}/{record_id}")
def delete_record(kind: str, record_id: str, authorization: str | None = Header(default=None)):
    require_auth(authorization)
    if kind not in KINDS:
        raise HTTPException(status_code=404, detail="未知的資料類型")
    with get_db() as conn:
        conn.execute("DELETE FROM records WHERE kind = ? AND id = ?", (kind, record_id))
    return {"status": "ok"}


@app.get("/")
def root():
    return {"name": "CourseDeck Sync API", "endpoints": ["/api/health", "/api/pull", "/api/push"]}
