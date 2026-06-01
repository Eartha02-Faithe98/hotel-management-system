# 大型連鎖飯店中央庫存管理系統 (CRS) 軟體設計文件 (SDD)

## 文件資訊
| 項目 | 內容 |
|------|------|
| 文件版本 | 1.0 |
| 建立日期 | 2026年5月31日 |
| 對應 PRD 版本 | 1.0 |
| 文件狀態 | 已核准 (開發就緒) |

---

## 1. 簡介

### 1.1 文件目的
本文件旨在為「大型連鎖飯店中央庫存管理系統 (CRS)」提供詳細的技術設計規格。本文件特別針對 **AI Coding Agent (如 Cursor, Claude Code)** 優化，提供清晰的模組切分、資料結構定義與實作步驟，確保開發過程中的準確性。

### 1.2 專案概述
- **專案目標**：建立一個中央管理平台，彙整各分館 PMS (Property Management System) 的庫存數據，並能從總部端統一調控房價。
- **核心功能摘要**：
    - 多分館異質資料聚合 (Data Aggregation)。
    - 房型映射管理 (Room Type Mapping)。
    - 全國庫存熱力圖儀表板。
    - 批量價格下發與同步日誌追蹤。
- **預期使用者**：連鎖飯店總部營運經理、定價分析師。

### 1.3 系統範圍
- **包含的功能**：後端 API 服務、SQLite 資料庫管理、React 管理後台、Mock PMS 測試模組。
- **不包含的功能**：會員系統、訂單支付流程、容器化部署、外部雲端儲存空間。

### 1.4 術語與縮寫
| 術語 | 定義 |
|------|------|
| PMS | Property Management System，分館使用的飯店管理系統 |
| CRS | Central Reservation System，本系統，中央庫存管理系統 |
| Mapping | 映射，將分館自定義房型名稱對應至總部標準代碼 |
| Aggregator | 聚合器，負責向各分館抓取資料並整合的邏輯模組 |

---

## 2. 技術架構

### 2.1 技術選型總覽
| 層級 | 技術選擇 | 版本 | 選用理由 |
|------|----------|------|----------|
| 程式語言 | Python / TypeScript | 3.10+ / 5.0+ | FastAPI 的強型別與 React 的組件化 |
| 前端框架 | React (Vite) | 18.x | 效能優異，AI 對 Vite 結構掌握度高 |
| 後端框架 | FastAPI | 0.100+ | 非同步支援高，自動生成 OpenAPI 文件 |
| 資料庫 | SQLite | 3.x | 無需複雜配置，適合內部工具與快速原型 |
| ORM | SQLAlchemy / SQLModel | 2.x | 提供 Python 型別提示，減少開發錯誤 |
| UI 組件庫 | Shadcn UI + Tailwind | - | 現代化、易於客製化，AI 生成代碼穩定 |
| 狀態管理 | TanStack Query | 5.x | 自動處理 API 緩存與 5 分鐘自動刷新 |

### 2.2 系統架構圖

```
┌─────────────────────────────────────────────────────────────┐
│                      用戶端 (Browser)                        │
│         (React 18 + Shadcn UI + TanStack Query)             │
└─────────────────────────────────────────────────────────────┘
                              │ HTTPS (JSON)
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    後端服務 (FastAPI)                       │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │ Sync Manager │  │ Pricing Core │  │ Mapping Eng. │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└─────────────────────────────────────────────────────────────┘
          │                   │                   │
          ▼                   ▼                   ▼
┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐
│  SQLite Database │  │   Mock PMS API   │  │ External PMS API │
│  (Data Storage)  │  │   (Testing)      │  │ (Production)     │
└──────────────────┘  └──────────────────┘  └──────────────────┘
```

### 2.3 目錄結構
```
hotel-crs-mvp/
├── backend/                # FastAPI 專案
│   ├── app/
│   │   ├── main.py         # 應用進入點
│   │   ├── database.py     # SQLite 配置
│   │   ├── models.py       # SQLAlchemy 實體
│   │   ├── schemas.py      # Pydantic 驗證模型
│   │   ├── routers/        # API 端點 (branches, inventory, pricing)
│   │   ├── services/       # 業務邏輯 (aggregator, pms_client)
│   │   └── utils/          # 共用工具 (logger, retry)
│   ├── mock_pms/           # 模擬分館 API (獨立腳本)
│   └── requirements.txt
├── frontend/               # React 專案
│   ├── src/
│   │   ├── components/     # UI 元件 (Shadcn)
│   │   ├── hooks/          # API Hooks (React Query)
│   │   ├── pages/          # 頁面 (Dashboard, Mapping, Pricing)
│   │   └── lib/            # 工具函式 (axios, utils)
│   ├── package.json
│   └── tailwind.config.js
└── README.md
```

---

## 3. 資料設計

### 3.1 資料庫選型
- **選用資料庫**：SQLite
- **選用理由**：單一檔案儲存，便於內部人員移動與備份，且 MVP 階段不需要高併發寫入。
- **連線方式**：使用 SQLAlchemy 非同步引擎 `sqlite+aiosqlite`。

### 3.2 實體關係圖 (ER Diagram)

```
[branches] 1 ──── * [room_type_mappings]
    │
    ├── 1 ──── * [inventories]
    │
    └── 1 ──── * [pricing_commands]
```

### 3.3 資料表設計

**Table: branches (分館資訊)**
| 欄位名稱 | 資料型態 | 允許 NULL | 預設值 | 說明 | 約束 |
|----------|----------|-----------|--------|------|------|
| id | INTEGER | NO | AUTO | 主鍵 | PRIMARY KEY |
| name | TEXT | NO | - | 分館名稱 | UNIQUE |
| api_endpoint | TEXT | NO | - | PMS API 地址 | - |
| api_key | TEXT | NO | - | 認證 Token | - |
| status | TEXT | NO | 'active' | 狀態 (active/inactive) | - |

**Table: room_type_mappings (房型映射)**
| 欄位名稱 | 資料型態 | 允許 NULL | 預設值 | 說明 | 約束 |
|----------|----------|-----------|--------|------|------|
| id | INTEGER | NO | AUTO | 主鍵 | PRIMARY KEY |
| branch_id | INTEGER | NO | - | 分館 ID | FOREIGN KEY |
| hq_room_type | TEXT | NO | - | 總部代碼 (STD, DLX) | - |
| branch_room_type | TEXT | NO | - | 分館原始名稱 | - |

**Table: inventories (庫存快照)**
| 欄位名稱 | 資料型態 | 允許 NULL | 預設值 | 說明 | 約束 |
|----------|----------|-----------|--------|------|------|
| id | INTEGER | NO | AUTO | 主鍵 | PRIMARY KEY |
| branch_id | INTEGER | NO | - | 分館 ID | FOREIGN KEY |
| hq_room_type | TEXT | NO | - | 總部房型代碼 | - |
| stay_date | DATE | NO | - | 住房日期 | - |
| available_rooms | INTEGER | NO | 0 | 剩餘房量 | - |
| updated_at | DATETIME | NO | CURRENT | 最後同步時間 | - |

**Table: pricing_commands (價格下發記錄)**
| 欄位名稱 | 資料型態 | 允許 NULL | 預設值 | 說明 | 約束 |
|----------|----------|-----------|--------|------|------|
| id | INTEGER | NO | AUTO | 主鍵 | PRIMARY KEY |
| branch_id | INTEGER | NO | - | 分館 ID | FOREIGN KEY |
| target_date | DATE | NO | - | 目標日期 | - |
| hq_room_type | TEXT | NO | - | 房型代碼 | - |
| new_price | FLOAT | NO | - | 設定價格 | - |
| status | TEXT | NO | 'pending' | status (pending/success/failed) | - |
| error_msg | TEXT | YES | NULL | 失敗原因 | - |

---

## 4. 模組設計

### 4.1 模組總覽
| 模組名稱 | 檔案路徑 | 職責 | 依賴模組 |
|----------|----------|------|----------|
| API Entry | `main.py` | 路由分發與全域錯誤處理 | Router 模組 |
| Aggregator | `services/sync.py` | 遍歷分館、呼叫外部 API 並儲存庫存 | Database, PMSClient |
| PMS Client | `services/pms_client.py` | 處理異質 API 請求與 Mapping 轉換 | - |
| Pricing Eng | `services/pricing.py` | 批量下發調價指令 | Database, PMSClient |

### 4.2 Aggregator 模組 (`sync.py`)

**職責：** 執行背景任務，同步全台分館房量。

**核心函數：**
| 函數名稱 | 輸入參數 | 回傳值 | 說明 |
|----------|----------|--------|------|
| `sync_all_branches` | None | Dict (Summary) | 啟動所有 active 分館的同步任務 |
| `fetch_and_store` | branch_id: int | bool | 執行單一分館的 API 抓取與 Mapping 寫入 |

**內部流程：**
1. 從 `branches` 表取得 active 清單。
2. 針對各分館呼叫 `PMSClient.get_inventory()`。
3. 使用 `room_type_mappings` 將原始房型轉為 HQ 代碼。
4. 清除 `inventories` 舊數據（或更新），寫入新快照。

---

## 5. 介面設計

### 5.1 使用者介面 (UI) 設計

**頁面清單：**
| 頁面名稱 | 路徑 | 功能說明 | 主要元件 |
|----------|------|----------|----------|
| 總覽儀表板 | `/` | 顯示各分館即時庫存熱力圖 | DataTable, SummaryCard |
| 房價調控台 | `/pricing` | 批量選取日期與房型下發價格 | MultiSelect, DateRangePicker |
| 映射設定 | `/settings` | 管理各館 API Key 與房型對應 | MappingTable, BranchForm |

### 5.2 API 設計

**`GET /api/v1/inventory/summary`**
- **功能**: 取得所有分館聚合後的庫存狀態。
- **回應格式**:
  ```json
  [
    {
      "branch_name": "台北信義館",
      "data": [
        {"date": "2026-06-01", "room_type": "STD", "available": 5},
        {"date": "2026-06-01", "room_type": "DLX", "available": 2}
      ]
    }
  ]
  ```

**`POST /api/v1/pricing/batch`**
- **功能**: 批量發送調價指令。
- **請求參數**:
  ```json
  {
    "branch_ids": [1, 2, 3],
    "hq_room_types": ["STD"],
    "date_range": {"start": "2026-06-01", "end": "2026-06-07"},
    "price": 4500
  }
  ```

---

## 6. 安全設計

### 6.1 認證機制
- **MVP 方案**: 基於簡單的固定 `X-API-KEY` Header 驗證（針對內部工具）。
- **實作**: FastAPI `Security` 依賴注入。

### 6.2 資料安全
- **SQL 注入防護**: 使用 SQLAlchemy ORM 自動參數化。
- **敏感資料**: `api_key` 在資料庫中加密儲存 (MVP 階段可先採 Base64 並標註補強)。

---

## 7. 實作路徑 (Implementation Roadmap)

### 階段 1: 基礎環境建置
- **步驟 1.1**: 初始化 Python 虛擬環境與 `requirements.txt`。
- **步驟 1.2**: 建立 `database.py` 與 `models.py` (定義四張核心表)。
- **步驟 1.3**: 建立 Mock PMS 腳本 (`mock_pms/main.py`) 模擬分館 API。

### 階段 2: 後端聚合引擎開發
- **步驟 2.1**: 實作 `services/pms_client.py` 處理與各館通訊。
- **步驟 2.2**: 實作 `services/sync.py` 處理 Mapping 邏輯與資料持久化。
- **步驟 2.3**: 完成 `GET /inventory/summary` 與 `POST /sync/{id}` API。

### 階段 3: 前端核心開發
- **步驟 3.1**: Vite + Tailwind + Shadcn UI 初始化。
- **步驟 3.2**: 實作「總覽儀表板」，使用 `react-query` 設定 5 分鐘自動 `refetch`。
- **步驟 3.3**: 實作「房型映射」管理介面。

### 階段 4: 調價與日誌模組
- **步驟 4.1**: 後端實作 `pricing_commands` 邏輯，包含異常重試 (Retry) 裝飾器。
- **步驟 4.2**: 前端實作「批量調價工作台」。
- **步驟 4.3**: 增加「操作日誌」查詢頁面，顯示下發成功/失敗訊息。

### 階段 5: 驗收與交付
- **步驟 5.1**: 執行 `pytest` 測試 Aggregator 邏輯。
- **步驟 5.2**: 撰寫 `README.md` 標註本地啟動指令 (Uvicorn & Vite)。

---

## 8. 啟動與環境變數

**環境變數 (.env):**
```bash
DATABASE_URL=sqlite:///./hotel_crs.db
APP_ENV=development
SECRET_TOKEN=crs_secret_2026
```

**啟動指令:**
```bash
# Backend
cd backend && uvicorn app.main:app --reload

# Frontend
cd frontend && npm run dev
```

---
**本文件由資深架構師核准，AI Agent 請依照「第 7 章：實作路徑」依序執行開發。**