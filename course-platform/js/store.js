/* ============================================================
   store.js — 業務資料層
   建立在 db.js 之上，封裝課程 / 筆記 / 檔案的高階操作，
   並提供匯出 / 匯入、統計、搜尋等功能。
   ============================================================ */

import { db } from "./db.js";

export const COURSE_COLORS = [
  "#5b6cff", "#18b487", "#f5a623", "#ef4f6b",
  "#9b59f6", "#13b3c7", "#ff7a59", "#8a93a8",
];

/* ---------------- Courses ---------------- */
export async function listCourses() {
  const all = await db.getAll("courses");
  return all.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export async function getCourse(id) {
  return db.get("courses", id);
}

export async function saveCourse(data) {
  const now = Date.now();
  const record = {
    id: data.id || db.uid(),
    name: (data.name || "未命名課程").trim(),
    instructor: (data.instructor || "").trim(),
    semester: (data.semester || "").trim(),
    color: data.color || COURSE_COLORS[0],
    description: (data.description || "").trim(),
    createdAt: data.createdAt || now,
    updatedAt: now,
  };
  return db.put("courses", record);
}

export async function deleteCourse(id) {
  await db.delByIndex("notes", "courseId", id);
  await db.delByIndex("files", "courseId", id);
  return db.del("courses", id);
}

/* ---------------- Notes ---------------- */
export async function listNotes(courseId) {
  const all = courseId
    ? await db.getByIndex("notes", "courseId", courseId)
    : await db.getAll("notes");
  return all.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export async function getNote(id) {
  return db.get("notes", id);
}

export async function saveNote(data) {
  const now = Date.now();
  const record = {
    id: data.id || db.uid(),
    courseId: data.courseId || null,
    title: (data.title || "未命名筆記").trim(),
    body: data.body || "",
    tags: Array.isArray(data.tags) ? data.tags : parseTags(data.tags),
    createdAt: data.createdAt || now,
    updatedAt: now,
  };
  return db.put("notes", record);
}

export async function deleteNote(id) {
  return db.del("notes", id);
}

/* ---------------- Files ---------------- */
export async function listFiles(courseId) {
  const all = courseId
    ? await db.getByIndex("files", "courseId", courseId)
    : await db.getAll("files");
  return all.sort((a, b) => (b.uploadedAt || 0) - (a.uploadedAt || 0));
}

export async function addFile(courseId, file) {
  const record = {
    id: db.uid(),
    courseId: courseId || null,
    name: file.name,
    type: file.type || "application/octet-stream",
    size: file.size,
    blob: file, // 直接存 File/Blob
    uploadedAt: Date.now(),
  };
  return db.put("files", record);
}

export async function getFile(id) {
  return db.get("files", id);
}

export async function deleteFile(id) {
  return db.del("files", id);
}

/* ---------------- 統計 ---------------- */
export async function stats() {
  const [courses, notes, files] = await Promise.all([
    db.getAll("courses"), db.getAll("notes"), db.getAll("files"),
  ]);
  const totalSize = files.reduce((s, f) => s + (f.size || 0), 0);
  return {
    courses: courses.length,
    notes: notes.length,
    files: files.length,
    totalSize,
  };
}

/** 每門課程的筆記與檔案數量，用於側欄與課程卡 */
export async function courseCounts() {
  const [notes, files] = await Promise.all([db.getAll("notes"), db.getAll("files")]);
  const map = {};
  const bump = (cid, key) => {
    if (!cid) return;
    map[cid] = map[cid] || { notes: 0, files: 0 };
    map[cid][key]++;
  };
  notes.forEach((n) => bump(n.courseId, "notes"));
  files.forEach((f) => bump(f.courseId, "files"));
  return map;
}

/* ---------------- 搜尋 ---------------- */
export async function search(query) {
  const q = query.trim().toLowerCase();
  if (!q) return { courses: [], notes: [], files: [] };
  const [courses, notes, files] = await Promise.all([
    db.getAll("courses"), db.getAll("notes"), db.getAll("files"),
  ]);
  return {
    courses: courses.filter((c) =>
      [c.name, c.instructor, c.semester, c.description].join(" ").toLowerCase().includes(q)),
    notes: notes.filter((n) =>
      [n.title, n.body, (n.tags || []).join(" ")].join(" ").toLowerCase().includes(q)),
    files: files.filter((f) => f.name.toLowerCase().includes(q)),
  };
}

/* ---------------- 匯出 / 匯入 ---------------- */
export async function exportData() {
  const [courses, notes, files] = await Promise.all([
    db.getAll("courses"), db.getAll("notes"), db.getAll("files"),
  ]);
  // 將檔案 blob 轉成 base64 以便序列化
  const fileRecords = await Promise.all(files.map(async (f) => ({
    ...f, blob: undefined, data: await blobToBase64(f.blob),
  })));
  return {
    app: "CourseDeck", version: 1, exportedAt: new Date().toISOString(),
    courses, notes, files: fileRecords,
  };
}

export async function importData(payload, { merge = true } = {}) {
  if (!payload || payload.app !== "CourseDeck") {
    throw new Error("檔案格式不符，請選擇 CourseDeck 匯出的 JSON。");
  }
  if (!merge) {
    await Promise.all([
      clearStore("courses"), clearStore("notes"), clearStore("files"),
    ]);
  }
  for (const c of payload.courses || []) await db.put("courses", c);
  for (const n of payload.notes || []) await db.put("notes", n);
  for (const f of payload.files || []) {
    const blob = f.data ? base64ToBlob(f.data, f.type) : f.blob;
    await db.put("files", { ...f, data: undefined, blob });
  }
  return {
    courses: (payload.courses || []).length,
    notes: (payload.notes || []).length,
    files: (payload.files || []).length,
  };
}

async function clearStore(name) {
  const all = await db.getAll(name);
  await Promise.all(all.map((r) => db.del(name, r.id)));
}

/* ---------------- 工具函式 ---------------- */
export function parseTags(str) {
  if (!str) return [];
  return String(str).split(/[,，\s]+/).map((t) => t.trim()).filter(Boolean);
}

export function formatSize(bytes) {
  if (!bytes) return "0 B";
  const u = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return (bytes / Math.pow(1024, i)).toFixed(i ? 1 : 0) + " " + u[i];
}

export function formatDate(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function relativeDate(ts) {
  if (!ts) return "";
  const diff = Date.now() - ts;
  const m = 60000, h = 3600000, d = 86400000;
  if (diff < m) return "剛剛";
  if (diff < h) return Math.floor(diff / m) + " 分鐘前";
  if (diff < d) return Math.floor(diff / h) + " 小時前";
  if (diff < d * 30) return Math.floor(diff / d) + " 天前";
  return formatDate(ts).split(" ")[0];
}

export function fileIcon(type = "", name = "") {
  const ext = name.split(".").pop().toLowerCase();
  if (type.startsWith("image/")) return "🖼️";
  if (type.startsWith("video/")) return "🎬";
  if (type.startsWith("audio/")) return "🎵";
  if (type === "application/pdf" || ext === "pdf") return "📕";
  if (["doc", "docx"].includes(ext)) return "📘";
  if (["xls", "xlsx", "csv"].includes(ext)) return "📗";
  if (["ppt", "pptx"].includes(ext)) return "📙";
  if (["zip", "rar", "7z", "tar", "gz"].includes(ext)) return "🗜️";
  if (["js", "ts", "py", "java", "c", "cpp", "html", "css", "json"].includes(ext)) return "💻";
  if (["txt", "md"].includes(ext)) return "📄";
  return "📎";
}

function blobToBase64(blob) {
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result.split(",")[1]);
    r.readAsDataURL(blob);
  });
}

function base64ToBlob(b64, type) {
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: type || "application/octet-stream" });
}
