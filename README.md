# 大型連鎖飯店中央庫存管理系統 (CRS)

> MVP 版本 1.0.0 — 2026 年 5 月

## 📋 系統簡介

本系統 (Central Reservation System, CRS) 是一個集中化的連鎖飯店庫存與房價管理平台。
透過 **FastAPI 後端 + React 前端**，提供：

- 📊 **全集團庫存儀表板**：各分館剩餘房量熱力圖 (5 分鐘自動刷新)
- 💰 **批量房價調控台**：一次性同步多館多房型的價格設定
- 🔗 **房型映射管理**：彈性定義分館自定義房型與總部標準代碼的對照關係
- 📝 **操作審計日誌**：完整記錄每一次調價指令的執行狀態

---

## 🏗️ 技術架構

| 層級 | 技術 |
|------|------|
| 後端框架 | Python + FastAPI + SQLAlchemy (Async) |
| 資料庫 | SQLite (aiosqlite) |
| 前端框架 | React 18 + Vite + TanStack Query |
| 樣式 | Tailwind CSS v3 (Glassmorphism 設計) |
| 測試 | pytest + pytest-asyncio |

---

## 🚀 快速啟動指南

### 前置需求

- Python 3.11 或 3.13
- Node.js 18+

---

### Step 1：啟動 Mock PMS (模擬分館 API)

模擬服務提供一個假的分館 PMS API，用於本地測試對接。

```cmd
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
cd mock_pms
uvicorn main:app --host 127.0.0.1 --port 8001 --reload
```

Mock PMS 啟動後，API 文件位於：`http://127.0.0.1:8001/docs`

---

### Step 2：啟動後端 FastAPI 服務

**開啟新的命令提示字元 (CMD)**：

```cmd
cd backend
.venv\Scripts\activate
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

後端啟動後：
- API 服務：`http://127.0.0.1:8000`
- Swagger 文件：`http://127.0.0.1:8000/docs`

---

### Step 3：初始化資料庫範例資料

後端啟動後，可透過 Swagger 文件或 cURL 新增一間測試分館與房型對照：

**新增分館 (POST /api/v1/branches)**：
```json
{
  "name": "台北信義館",
  "api_endpoint": "http://127.0.0.1:8001",
  "api_key": "mock_pms_secret_token",
  "status": "active"
}
```

**新增房型對照 (POST /api/v1/mappings)**：
```json
{
  "branch_id": 1,
  "hq_room_type": "DLX",
  "branch_room_type": "豪華雙人房"
}
```
```json
{
  "branch_id": 1,
  "hq_room_type": "STD",
  "branch_room_type": "精緻客房"
}
```

---

### Step 4：啟動前端 React 應用

**開啟新的命令提示字元 (CMD)**：

```cmd
cd frontend
npm install
npm run dev
```

前端啟動後，打開瀏覽器訪問：`http://127.0.0.1:3000`

---

## 🧪 執行測試

```cmd
cd backend
.venv\Scripts\activate
pytest tests/ -v
```

測試套件包含：
- ✅ Mapping 正確應用測試
- ✅ 未映射房型過濾測試
- ✅ 停用分館跳過測試
- ✅ 不存在 ID 安全失敗測試
- ✅ 全館同步摘要統計測試

---

## 📁 專案目錄結構

```
Hotel Management System/
├── backend/
│   ├── app/
│   │   ├── main.py           # FastAPI 進入點
│   │   ├── database.py       # SQLite 連線設定
│   │   ├── models.py         # SQLAlchemy 資料表實體
│   │   ├── schemas.py        # Pydantic 驗證模型
│   │   ├── routers/
│   │   │   ├── branches.py   # 分館 & Mapping CRUD
│   │   │   ├── inventory.py  # 庫存同步 & 摘要
│   │   │   └── pricing.py    # 批量調價 & 日誌
│   │   └── services/
│   │       ├── pms_client.py # PMS HTTP Client
│   │       ├── sync.py       # 庫存聚合引擎
│   │       └── pricing.py    # 調價核心邏輯
│   ├── mock_pms/
│   │   └── main.py           # 模擬分館 PMS API
│   ├── tests/
│   │   └── test_sync.py      # pytest 測試套件
│   ├── requirements.txt
│   └── pytest.ini
└── frontend/
    ├── src/
    │   ├── App.jsx
    │   ├── components/
    │   │   ├── Sidebar.jsx
    │   │   ├── StatCard.jsx
    │   │   └── InventoryHeatmap.jsx
    │   ├── pages/
    │   │   ├── Dashboard.jsx  # 庫存總覽
    │   │   ├── Pricing.jsx    # 批量調價工作台
    │   │   ├── Settings.jsx   # 分館與映射設定
    │   │   └── Logs.jsx       # 操作審計日誌
    │   └── lib/
    │       └── api.js         # Axios API 封裝
    ├── package.json
    ├── vite.config.js
    └── tailwind.config.js
```

---

## 🔐 安全注意事項

- `.env` 檔案已加入 `.gitignore`，請勿將 `SECRET_TOKEN` 提交至版本控制
- MVP 階段使用固定 API Key 驗證機制，正式上線前應升級為 JWT 或 OAuth2
- `api_key` 欄位在 MVP 階段以明文儲存，後續建議加密 (如 Fernet)

---

## 📞 支援

如遇問題，請確認：
1. 後端服務 (port 8000) 已啟動
2. Mock PMS (port 8001) 已啟動
3. 已新增至少一間分館且其 status 為 `active`
4. 已為該分館設定至少一條 room_type_mapping
