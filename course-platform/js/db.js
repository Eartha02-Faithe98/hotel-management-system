/* ============================================================
   db.js — IndexedDB 封裝層
   提供 courses / notes / files 三個 object store 的 CRUD。
   檔案以 Blob 直接存入 IndexedDB（不佔用 localStorage 配額）。
   ============================================================ */

const DB_NAME = "coursedeck";
const DB_VERSION = 2;

let _db = null;

/** 開啟（並在需要時建立）資料庫 */
function open() {
  if (_db) return Promise.resolve(_db);
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains("courses")) {
        db.createObjectStore("courses", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("notes")) {
        const s = db.createObjectStore("notes", { keyPath: "id" });
        s.createIndex("courseId", "courseId", { unique: false });
      }
      if (!db.objectStoreNames.contains("files")) {
        const s = db.createObjectStore("files", { keyPath: "id" });
        s.createIndex("courseId", "courseId", { unique: false });
      }
      // v2: 作業 / 行事曆事件
      if (!db.objectStoreNames.contains("assignments")) {
        const s = db.createObjectStore("assignments", { keyPath: "id" });
        s.createIndex("courseId", "courseId", { unique: false });
        s.createIndex("dueAt", "dueAt", { unique: false });
      }
    };
    req.onsuccess = () => { _db = req.result; resolve(_db); };
    req.onerror = () => reject(req.error);
  });
}

function tx(store, mode) {
  return open().then((db) => db.transaction(store, mode).objectStore(store));
}

function reqToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** 取得某個 store 全部資料 */
async function getAll(store) {
  const os = await tx(store, "readonly");
  return reqToPromise(os.getAll());
}

/** 依 id 取得單筆 */
async function get(store, id) {
  const os = await tx(store, "readonly");
  return reqToPromise(os.get(id));
}

/** 依索引欄位取得多筆（例如 courseId） */
async function getByIndex(store, indexName, value) {
  const os = await tx(store, "readonly");
  return reqToPromise(os.index(indexName).getAll(value));
}

/** 新增 / 覆寫 */
async function put(store, record) {
  const os = await tx(store, "readwrite");
  await reqToPromise(os.put(record));
  return record;
}

/** 刪除單筆 */
async function del(store, id) {
  const os = await tx(store, "readwrite");
  return reqToPromise(os.delete(id));
}

/** 批次刪除符合索引值的資料（刪課程時連動清除筆記/檔案） */
async function delByIndex(store, indexName, value) {
  const os = await tx(store, "readwrite");
  const keys = await reqToPromise(os.index(indexName).getAllKeys(value));
  await Promise.all(keys.map((k) => reqToPromise(os.delete(k))));
  return keys.length;
}

/** 產生唯一 ID */
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export const db = { open, getAll, get, getByIndex, put, del, delByIndex, uid };
