/* ============================================================
   sync.js — 雲端同步用戶端
   與 CourseDeck FastAPI 後端溝通,採「後寫優先」雙向同步:
     push  : 將本地完整快照上傳,後端逐筆 LWW upsert
     pull  : 取得後端快照,於本地逐筆 LWW 合併
     sync  : 先 push 再 pull,完成雙向同步
   後端網址與存取權杖儲存在 localStorage。
   ============================================================ */

import * as store from "./store.js";

const CFG_KEY = "coursedeck-sync";

export function getConfig() {
  try { return JSON.parse(localStorage.getItem(CFG_KEY)) || {}; }
  catch { return {}; }
}

export function setConfig(cfg) {
  localStorage.setItem(CFG_KEY, JSON.stringify(cfg || {}));
}

function headers(cfg) {
  const h = { "Content-Type": "application/json" };
  if (cfg.token) h["Authorization"] = "Bearer " + cfg.token;
  return h;
}

function baseUrl(cfg) {
  const url = (cfg.url || "").trim().replace(/\/+$/, "");
  if (!url) throw new Error("尚未設定後端網址");
  return url;
}

/** 測試連線,回傳後端回報的資料筆數 */
export async function testConnection(cfg = getConfig()) {
  const res = await fetch(baseUrl(cfg) + "/api/health", { headers: headers(cfg) });
  if (!res.ok) throw new Error(`連線失敗 (HTTP ${res.status})`);
  return res.json();
}

/** 上傳本地完整快照 */
export async function push(cfg = getConfig()) {
  const snapshot = await store.exportData();
  const res = await fetch(baseUrl(cfg) + "/api/push", {
    method: "POST", headers: headers(cfg), body: JSON.stringify(snapshot),
  });
  if (!res.ok) throw new Error(`上傳失敗 (HTTP ${res.status})`);
  return res.json(); // { upserted: {...} }
}

/** 下載後端快照並於本地 LWW 合併 */
export async function pull(cfg = getConfig()) {
  const res = await fetch(baseUrl(cfg) + "/api/pull", { headers: headers(cfg) });
  if (!res.ok) throw new Error(`下載失敗 (HTTP ${res.status})`);
  const payload = await res.json();
  const applied = await store.mergeImport(payload);
  return { applied };
}

/** 雙向同步:先推後拉 */
export async function syncNow(cfg = getConfig()) {
  const pushed = await push(cfg);
  const pulled = await pull(cfg);
  return { pushed, pulled };
}
