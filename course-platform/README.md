# 📚 CourseDeck — 課程筆記平台

> 一個用來整理課程檔案、撰寫 Markdown 筆記的網頁平台。
> **零建置、純前端、可離線使用** — 不需後端伺服器、不需安裝任何套件。

![tech](https://img.shields.io/badge/stack-Vanilla_JS-f7df1e) ![storage](https://img.shields.io/badge/storage-IndexedDB-4285f4) ![build](https://img.shields.io/badge/build-none-18b487)

---

## ✨ 功能特色

| 模組 | 說明 |
|------|------|
| 🏠 **總覽 Dashboard** | 課程 / 筆記 / 檔案 / 待辦統計、即將到期作業、最近筆記、課程卡片一覽 |
| 📚 **課程管理** | 新增 / 編輯 / 刪除課程,可設定授課教師、學期、簡介與代表色 |
| 📝 **Markdown 筆記** | 全頁編輯器、即時預覽、標籤分類、`Ctrl/⌘ + S` 快速儲存 |
| 🔗 **雙向連結** | 以 `[[筆記標題]]` 互相連結,自動顯示反向連結(哪些筆記連到我) |
| 📄 **筆記匯出** | 單篇筆記可匯出為 `.md` 或透過瀏覽器列印成 PDF |
| 📁 **檔案整理** | 拖曳上傳、線上預覽(圖片 / PDF / 影音 / 文字)、下載、依課程分類 |
| 📅 **行事曆 / 作業** | 作業設定截止日、月曆檢視、完成勾選、逾期/即將到期提醒 |
| 🔍 **全域搜尋** | 跨課程同時搜尋課程、筆記內容與檔案名稱 |
| ☁️ **雲端同步** | 選配 FastAPI 後端,跨裝置後寫優先 (last-write-wins) 雙向同步 |
| 🌗 **深色 / 淺色主題** | 一鍵切換,偏好自動記憶 |
| 💾 **匯出 / 匯入** | 將全部資料(含檔案)備份成單一 JSON,可跨裝置還原 |

---

## 🚀 如何使用

這是一個純靜態網頁,**不需要任何安裝步驟**。任選一種方式開啟:

### 方式一:直接開啟
直接用瀏覽器開啟 `index.html` 即可。

> ⚠️ 部分瀏覽器對 `file://` 下的 ES Module 有安全限制,若畫面空白請改用方式二。

### 方式二:啟動本機伺服器(建議)

```bash
cd course-platform

# 任選一種:
python3 -m http.server 5173
# 或
npx serve .
```

接著開啟瀏覽器前往 `http://localhost:5173`。

---

## 🗂️ 資料儲存說明

- 所有資料(課程、筆記、**檔案內容**)皆儲存在瀏覽器的 **IndexedDB**,完全保存在本機,不會上傳到任何伺服器。
- 因此資料與「瀏覽器 + 網域」綁定;換瀏覽器或清除瀏覽器資料會遺失。
- 請善用 **⬇ 匯出** 功能定期備份,並可透過 **⬆ 匯入** 在其他裝置還原。
- 單一檔案上傳上限為 **50 MB**(避免 IndexedDB 配額爆量)。

---

## ☁️ 雲端同步後端(選配)

前端預設完全離線。若想跨裝置同步,可另外啟動內附的 FastAPI 後端:

```bash
cd course-platform/server
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

接著在前端左下角點 **☁ 同步**,填入後端網址(例如 `http://127.0.0.1:8000`),即可:

- **⬆ 推送** — 把本機資料上傳到後端
- **⬇ 拉取** — 把後端資料合併回本機
- **⇅ 雙向同步** — 先推後拉,完成雙向同步

同步採**後寫優先 (last-write-wins)**:每筆記錄比較 `updatedAt` 時間戳,較新的版本勝出。

> 🔐 若要加上存取控制,啟動後端前設定環境變數 `COURSEDECK_TOKEN=你的權杖`,
> 並在前端同步設定填入相同權杖即可。後端資料存於 `server/coursedeck.db` (SQLite)。

---

## 📁 專案結構

```
course-platform/
├── index.html          # 應用程式進入點與版面骨架
├── css/
│   └── styles.css      # 全站樣式(含深色主題、響應式、行事曆、雙向連結)
├── js/
│   ├── app.js          # 主程式:hash 路由、各視圖渲染、事件綁定
│   ├── db.js           # IndexedDB 低階封裝(CRUD / 索引查詢)
│   ├── store.js        # 業務資料層:課程/筆記/檔案/作業、統計、搜尋、匯出匯入、LWW 合併
│   ├── markdown.js     # 輕量級 Markdown → HTML(含 [[雙向連結]],無外部相依,已防 XSS)
│   ├── sync.js         # 雲端同步用戶端(push / pull / 雙向)
│   └── ui.js           # 共用 UI:DOM 工具、Modal、Toast、確認對話框
└── server/             # 選配的 FastAPI 同步後端
    ├── main.py         # REST API:/api/health、/api/pull、/api/push
    └── requirements.txt
```

---

## 🎯 設計重點

- **無相依、無建置**:全部使用原生 ES Modules,沒有 npm、沒有打包工具,降低維護與部署成本。
- **離線優先**:IndexedDB 直接以 Blob 儲存檔案,不佔用 localStorage 配額,可完全離線運作。
- **安全的 Markdown**:自製渲染器在輸出前對所有純文字做 HTML escape,避免筆記內容造成 XSS。
- **漸進增強的 UX**:拖曳上傳、即時預覽、快捷鍵儲存、Toast 提示、空狀態引導。

---

## ⌨️ 快捷鍵

| 按鍵 | 功能 |
|------|------|
| `Ctrl` / `⌘` + `S` | 在筆記編輯器中快速儲存 |
| `Esc` | 關閉彈出視窗 |

---

## 🔮 後續可擴充方向

- 筆記全文搜尋的關鍵字高亮
- 作業到期的瀏覽器原生通知 (Notification API)
- 後端改用帳號登入與即時協作 (WebSocket)
- 連結關係圖 (graph view) 視覺化筆記網絡
