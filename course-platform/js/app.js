/* ============================================================
   app.js — CourseDeck 主程式
   負責路由 (hash router)、各視圖渲染、與全域事件綁定。
   ============================================================ */

import * as store from "./store.js";
import { renderMarkdown } from "./markdown.js";
import { el, escapeHtml, openModal, closeModal, confirmDialog, toast, emptyState } from "./ui.js";
import * as sync from "./sync.js";

const viewEl = document.getElementById("view");

/* ============================================================
   路由
   #/dashboard | #/courses | #/notes | #/files
   #/course/:id | #/note/:id | #/file/:id
   ============================================================ */
const routes = {
  dashboard: renderDashboard,
  courses: renderCourses,
  notes: () => renderNotesList(null),
  files: () => renderFilesList(null),
  calendar: renderCalendar,
  course: renderCourseDetail,
  note: renderNoteEditor,
};

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, "") || "dashboard";
  const [name, param] = raw.split("/");
  return { name, param };
}

async function router() {
  const { name, param } = parseHash();
  const fn = routes[name] || renderDashboard;
  highlightNav(name);
  viewEl.innerHTML = "";
  try {
    await fn(param);
  } catch (err) {
    console.error(err);
    viewEl.appendChild(emptyState("⚠️", "發生錯誤", err.message));
  }
  viewEl.scrollTop = 0;
}

function go(hash) { location.hash = hash; }

function highlightNav(name) {
  document.querySelectorAll(".nav-item").forEach((b) => {
    b.classList.toggle("active", b.dataset.view === name);
  });
}

/* ============================================================
   側欄課程清單
   ============================================================ */
async function refreshSidebar() {
  const [courses, counts] = await Promise.all([store.listCourses(), store.courseCounts()]);
  const list = document.getElementById("course-list");
  list.innerHTML = "";
  const { param } = parseHash();
  if (!courses.length) {
    list.appendChild(el("div", { style: "padding:8px 12px;color:var(--text-mute);font-size:12.5px" }, "尚無課程"));
    return;
  }
  courses.forEach((c) => {
    const cnt = counts[c.id] || { notes: 0, files: 0 };
    list.appendChild(el("button", {
      class: "course-pill" + (param === c.id ? " active" : ""),
      onclick: () => go(`#/course/${c.id}`),
    }, [
      el("span", { class: "course-dot", style: `background:${c.color}` }),
      el("span", { class: "name" }, c.name),
      el("span", { class: "count" }, String(cnt.notes + cnt.files)),
    ]));
  });
}

/* ============================================================
   視圖：總覽 Dashboard
   ============================================================ */
async function renderDashboard() {
  const [s, courses, counts, recentNotes, upcoming] = await Promise.all([
    store.stats(), store.listCourses(), store.courseCounts(), store.listNotes(null),
    store.upcomingAssignments(14),
  ]);
  const courseMap = Object.fromEntries(courses.map((c) => [c.id, c]));

  viewEl.appendChild(el("div", { class: "page-head" }, [
    el("div", {}, [
      el("h1", {}, "總覽"),
      el("p", {}, "你的課程、筆記、檔案與待辦一覽"),
    ]),
  ]));

  // 統計卡
  const statDefs = [
    { icon: "📚", value: s.courses, label: "課程" },
    { icon: "📝", value: s.notes, label: "筆記" },
    { icon: "📁", value: s.files, label: "檔案" },
    { icon: "✅", value: s.pending, label: "待完成作業" },
  ];
  viewEl.appendChild(el("div", { class: "grid grid-stats", style: "margin-bottom:28px" },
    statDefs.map((d) => el("div", { class: "card stat-card" }, [
      el("span", { class: "stat-icon" }, d.icon),
      el("div", { class: "stat-value" }, String(d.value)),
      el("div", { class: "stat-label" }, d.label),
    ]))));

  // 即將到期作業
  if (upcoming.length) {
    viewEl.appendChild(sectionTitle("即將到期 / 待辦作業", "查看行事曆", () => go("#/calendar")));
    viewEl.appendChild(el("div", { class: "list", style: "margin-bottom:30px" },
      upcoming.slice(0, 5).map((a) => assignmentRow(a, courseMap[a.courseId], () => router()))));
  }

  // 課程區
  viewEl.appendChild(sectionTitle("我的課程", "查看全部", () => go("#/courses")));
  if (!courses.length) {
    viewEl.appendChild(emptyState("📚", "還沒有任何課程", "點右上角「＋ 新課程」開始建立"));
  } else {
    viewEl.appendChild(el("div", { class: "grid grid-cards", style: "margin-bottom:30px" },
      courses.slice(0, 6).map((c) => courseCard(c, counts[c.id] || { notes: 0, files: 0 }))));
  }

  // 最近筆記
  viewEl.appendChild(sectionTitle("最近筆記", "查看全部", () => go("#/notes")));
  if (!recentNotes.length) {
    viewEl.appendChild(emptyState("📝", "還沒有任何筆記", "點右上角「＋ 新筆記」開始記錄"));
  } else {
    const courseMap = Object.fromEntries(courses.map((c) => [c.id, c]));
    viewEl.appendChild(el("div", { class: "list" },
      recentNotes.slice(0, 6).map((n) => noteRow(n, courseMap[n.courseId]))));
  }
}

function sectionTitle(title, actionText, onAction) {
  return el("div", { class: "page-head", style: "margin-bottom:14px" }, [
    el("h1", { style: "font-size:18px" }, title),
    actionText ? el("a", { class: "breadcrumb", style: "margin:0", onclick: onAction }, actionText + " →") : null,
  ]);
}

/* ============================================================
   視圖：課程列表
   ============================================================ */
async function renderCourses() {
  const [courses, counts] = await Promise.all([store.listCourses(), store.courseCounts()]);
  viewEl.appendChild(el("div", { class: "page-head" }, [
    el("div", {}, [el("h1", {}, "我的課程"), el("p", {}, `共 ${courses.length} 門課程`)]),
    el("button", { class: "primary-btn", onclick: () => openCourseModal() }, "＋ 新課程"),
  ]));
  if (!courses.length) {
    viewEl.appendChild(emptyState("📚", "還沒有任何課程", "建立你的第一門課程,開始整理檔案與筆記"));
    return;
  }
  viewEl.appendChild(el("div", { class: "grid grid-cards" },
    courses.map((c) => courseCard(c, counts[c.id] || { notes: 0, files: 0 }))));
}

function courseCard(c, cnt) {
  return el("div", { class: "card course-card clickable", onclick: () => go(`#/course/${c.id}`) }, [
    el("div", { class: "course-card-head" }, [
      el("span", { class: "dot", style: `background:${c.color}` }),
      el("span", { class: "title" }, c.name),
    ]),
    el("div", { class: "meta" },
      [c.instructor && `👤 ${c.instructor}`, c.semester && `📅 ${c.semester}`].filter(Boolean).join("　") || "—"),
    el("div", { class: "stats-row" }, [
      el("span", { html: `📝 <b>${cnt.notes}</b> 筆記` }),
      el("span", { html: `📁 <b>${cnt.files}</b> 檔案` }),
    ]),
  ]);
}

/* ============================================================
   視圖：課程詳情（筆記 / 檔案 分頁）
   ============================================================ */
async function renderCourseDetail(id) {
  const course = await store.getCourse(id);
  if (!course) { viewEl.appendChild(emptyState("🔍", "找不到課程", "")); return; }

  viewEl.appendChild(el("a", { class: "breadcrumb", onclick: () => go("#/courses") }, "← 返回課程列表"));
  viewEl.appendChild(el("div", { class: "page-head" }, [
    el("div", {}, [
      el("div", { class: "detail-head" }, [
        el("span", { class: "big-dot", style: `background:${course.color}` }),
        el("h1", {}, course.name),
      ]),
      el("p", {}, [course.instructor && `👤 ${course.instructor}`, course.semester && `📅 ${course.semester}`]
        .filter(Boolean).join("　") || "—"),
      course.description ? el("p", { style: "margin-top:8px;color:var(--text-soft)" }, course.description) : null,
    ]),
    el("div", { style: "display:flex;gap:8px" }, [
      el("button", { class: "icon-btn", title: "編輯課程", onclick: () => openCourseModal(course) }, "✏️"),
      el("button", { class: "icon-btn danger", title: "刪除課程", onclick: () => removeCourse(course) }, "🗑"),
    ]),
  ]));

  // 分頁
  const tabBar = el("div", { class: "tabs" });
  const tabContent = el("div", {});
  const tabs = [
    { key: "notes", label: "📝 筆記", render: () => renderNotesList(course.id, tabContent, course) },
    { key: "files", label: "📁 檔案", render: () => renderFilesList(course.id, tabContent, course) },
    { key: "assignments", label: "✅ 作業", render: () => renderAssignmentsList(course.id, tabContent, course) },
  ];
  tabs.forEach((t, idx) => {
    const btn = el("button", { class: "tab" + (idx === 0 ? " active" : ""), onclick: () => {
      tabBar.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      t.render();
    } }, t.label);
    tabBar.appendChild(btn);
  });
  viewEl.appendChild(tabBar);
  viewEl.appendChild(tabContent);
  tabs[0].render();
}

/* ============================================================
   筆記列表（可用於課程內或全域）
   ============================================================ */
async function renderNotesList(courseId, container, course) {
  const target = container || viewEl;
  if (!container) {
    target.appendChild(el("div", { class: "page-head" }, [
      el("div", {}, [el("h1", {}, "全部筆記"), el("p", {}, "跨課程的所有筆記")]),
      el("button", { class: "primary-btn", onclick: () => openNoteModal({ courseId }) }, "＋ 新筆記"),
    ]));
  } else {
    target.innerHTML = "";
    target.appendChild(el("div", { style: "display:flex;justify-content:flex-end;margin-bottom:14px" }, [
      el("button", { class: "primary-btn", onclick: () => openNoteModal({ courseId }) }, "＋ 新筆記"),
    ]));
  }

  const [notes, courses] = await Promise.all([store.listNotes(courseId), store.listCourses()]);
  const courseMap = Object.fromEntries(courses.map((c) => [c.id, c]));
  if (!notes.length) {
    target.appendChild(emptyState("📝", "還沒有任何筆記", "建立第一則筆記,支援 Markdown 語法"));
    return;
  }
  target.appendChild(el("div", { class: "list" },
    notes.map((n) => noteRow(n, courseMap[n.courseId]))));
}

function noteRow(n, course) {
  const sub = [
    course ? `📚 ${course.name}` : "未分類",
    store.relativeDate(n.updatedAt),
    (n.tags || []).length ? n.tags.map((t) => `#${t}`).join(" ") : null,
  ].filter(Boolean).join("　·　");
  return el("div", { class: "list-row", onclick: () => go(`#/note/${n.id}`) }, [
    el("span", { class: "row-icon" }, "📝"),
    el("div", { class: "row-main" }, [
      el("div", { class: "row-title" }, n.title),
      el("div", { class: "row-sub" }, sub),
    ]),
    el("div", { class: "row-actions" }, [
      el("button", { class: "icon-btn danger", title: "刪除", onclick: (e) => { e.stopPropagation(); removeNote(n); } }, "🗑"),
    ]),
  ]);
}

/* ============================================================
   檔案列表
   ============================================================ */
async function renderFilesList(courseId, container, course) {
  const target = container || viewEl;
  target.innerHTML = container ? "" : target.innerHTML;
  if (!container) {
    target.appendChild(el("div", { class: "page-head" }, [
      el("div", {}, [el("h1", {}, "全部檔案"), el("p", {}, "跨課程的所有檔案")]),
    ]));
  }

  // 上傳區（僅課程內顯示，全域檔案視圖唯讀瀏覽）
  if (courseId) {
    const input = el("input", { type: "file", multiple: true, hidden: true,
      onchange: (e) => handleUpload(courseId, e.target.files, () => renderFilesList(courseId, container, course)) });
    const dz = el("div", { class: "dropzone", onclick: () => input.click() }, [
      el("span", { class: "dz-icon" }, "📤"),
      el("div", {}, "點此選擇檔案,或將檔案拖曳到這裡上傳"),
      input,
    ]);
    dz.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("drag"); });
    dz.addEventListener("dragleave", () => dz.classList.remove("drag"));
    dz.addEventListener("drop", (e) => {
      e.preventDefault(); dz.classList.remove("drag");
      handleUpload(courseId, e.dataTransfer.files, () => renderFilesList(courseId, container, course));
    });
    target.appendChild(dz);
  }

  const [files, courses] = await Promise.all([store.listFiles(courseId), store.listCourses()]);
  const courseMap = Object.fromEntries(courses.map((c) => [c.id, c]));
  if (!files.length) {
    target.appendChild(emptyState("📁", "還沒有任何檔案", courseId ? "上傳課程講義、作業或參考資料" : "請至各課程頁面上傳檔案"));
    return;
  }
  target.appendChild(el("div", { class: "list" }, files.map((f) => fileRow(f, courseMap[f.courseId]))));
}

function fileRow(f, course) {
  const sub = [
    course ? `📚 ${course.name}` : "未分類",
    store.formatSize(f.size),
    store.relativeDate(f.uploadedAt),
  ].filter(Boolean).join("　·　");
  return el("div", { class: "list-row", onclick: () => previewFile(f) }, [
    el("span", { class: "row-icon" }, store.fileIcon(f.type, f.name)),
    el("div", { class: "row-main" }, [
      el("div", { class: "row-title" }, f.name),
      el("div", { class: "row-sub" }, sub),
    ]),
    el("div", { class: "row-actions" }, [
      el("button", { class: "icon-btn", title: "下載", onclick: (e) => { e.stopPropagation(); downloadFile(f); } }, "⬇"),
      el("button", { class: "icon-btn danger", title: "刪除", onclick: (e) => { e.stopPropagation(); removeFile(f); } }, "🗑"),
    ]),
  ]);
}

async function handleUpload(courseId, fileList, after) {
  const files = Array.from(fileList || []);
  if (!files.length) return;
  const MAX = 50 * 1024 * 1024; // 單檔上限 50MB
  let ok = 0;
  for (const file of files) {
    if (file.size > MAX) { toast(`「${file.name}」超過 50MB,已略過`, "error"); continue; }
    await store.addFile(courseId, file);
    ok++;
  }
  if (ok) { toast(`已上傳 ${ok} 個檔案`, "success"); refreshSidebar(); }
  after && after();
}

async function previewFile(f) {
  const rec = await store.getFile(f.id);
  const url = URL.createObjectURL(rec.blob);
  let body;
  if (rec.type.startsWith("image/")) {
    body = el("img", { src: url, style: "max-width:100%;border-radius:8px;display:block;margin:0 auto" });
  } else if (rec.type === "application/pdf") {
    body = el("iframe", { src: url, style: "width:100%;height:64vh;border:none;border-radius:8px" });
  } else if (rec.type.startsWith("video/")) {
    body = el("video", { src: url, controls: "true", style: "max-width:100%;border-radius:8px" });
  } else if (rec.type.startsWith("audio/")) {
    body = el("audio", { src: url, controls: "true", style: "width:100%" });
  } else if (rec.type.startsWith("text/") || /\.(txt|md|csv|json|js|py|html|css)$/i.test(rec.name)) {
    const text = await rec.blob.text();
    body = el("pre", { style: "max-height:64vh;overflow:auto;background:var(--surface-2);padding:14px;border-radius:8px;white-space:pre-wrap" },
      text.slice(0, 50000));
  } else {
    body = el("div", { class: "empty" }, [
      el("span", { class: "emoji" }, store.fileIcon(rec.type, rec.name)),
      el("p", {}, "此檔案類型無法預覽,請下載後開啟"),
    ]);
  }
  openModal({
    title: rec.name, wide: true, body,
    footer: [
      el("button", { class: "btn", onclick: closeModal }, "關閉"),
      el("button", { class: "btn primary", onclick: () => downloadFile(rec) }, "⬇ 下載"),
    ],
    onClose: () => URL.revokeObjectURL(url),
  });
}

async function downloadFile(f) {
  const rec = f.blob ? f : await store.getFile(f.id);
  const url = URL.createObjectURL(rec.blob);
  const a = el("a", { href: url, download: rec.name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ============================================================
   作業 / 行事曆
   ============================================================ */
function dueBadge(dueAt, done) {
  if (!dueAt) return el("span", { class: "due-badge later" }, "無期限");
  const diff = dueAt - Date.now();
  const day = 86400000;
  let cls = "later", text;
  if (done) { cls = "later"; text = store.formatDate(dueAt).split(" ")[0]; }
  else if (diff < 0) { cls = "overdue"; text = "已逾期 · " + store.formatDate(dueAt).split(" ")[0]; }
  else if (diff < 3 * day) { cls = "soon"; text = relativeDue(dueAt); }
  else { cls = "later"; text = store.formatDate(dueAt).split(" ")[0]; }
  return el("span", { class: `due-badge ${cls}` }, text);
}

function relativeDue(dueAt) {
  const diff = dueAt - Date.now();
  const day = 86400000, hr = 3600000;
  if (diff < hr) return "即將到期";
  if (diff < day) return Math.ceil(diff / hr) + " 小時內";
  return Math.ceil(diff / day) + " 天後到期";
}

function assignmentRow(a, course, after) {
  const check = el("input", { type: "checkbox", class: "a-check", ...(a.done ? { checked: "true" } : {}),
    onclick: async (e) => { e.stopPropagation(); await store.toggleAssignment(a.id); refreshSidebar(); after && after(); } });
  const sub = [course ? `📚 ${course.name}` : "未分類", a.note].filter(Boolean).join("　·　");
  return el("div", { class: "assignment-row" + (a.done ? " done" : ""), onclick: () => openAssignmentModal(a, after) }, [
    check,
    el("div", { class: "a-main" }, [
      el("div", { class: "a-title" }, a.title),
      sub ? el("div", { class: "a-sub" }, sub) : null,
    ]),
    dueBadge(a.dueAt, a.done),
    el("button", { class: "icon-btn danger", title: "刪除", style: "flex-shrink:0",
      onclick: async (e) => { e.stopPropagation();
        if (await confirmDialog({ title: "刪除作業", danger: true, confirmText: "刪除", message: `確定刪除「${a.title}」?` })) {
          await store.deleteAssignment(a.id); toast("作業已刪除", "success"); refreshSidebar(); after && after();
        } } }, "🗑"),
  ]);
}

async function renderAssignmentsList(courseId, container, course) {
  const target = container || viewEl;
  target.innerHTML = "";
  target.appendChild(el("div", { style: "display:flex;justify-content:flex-end;margin-bottom:14px" }, [
    el("button", { class: "primary-btn", onclick: () => openAssignmentModal({ courseId }, () => renderAssignmentsList(courseId, container, course)) }, "＋ 新作業"),
  ]));
  const [assignments, courses] = await Promise.all([store.listAssignments(courseId), store.listCourses()]);
  const courseMap = Object.fromEntries(courses.map((c) => [c.id, c]));
  if (!assignments.length) {
    target.appendChild(emptyState("✅", "還沒有任何作業", "新增作業並設定截止日,系統會在總覽與行事曆提醒你"));
    return;
  }
  const after = () => renderAssignmentsList(courseId, container, course);
  const pending = assignments.filter((a) => !a.done);
  const done = assignments.filter((a) => a.done);
  if (pending.length) target.appendChild(el("div", { class: "list", style: "margin-bottom:18px" },
    pending.map((a) => assignmentRow(a, courseMap[a.courseId], after))));
  if (done.length) {
    target.appendChild(el("div", { class: "sidebar-section-title", style: "padding-left:2px" }, `已完成 (${done.length})`));
    target.appendChild(el("div", { class: "list" }, done.map((a) => assignmentRow(a, courseMap[a.courseId], after))));
  }
}

function openAssignmentModal(data = {}, after) {
  const editing = !!data.id;
  const titleI = el("input", { value: data.title || "", placeholder: "例如:第三章習題" });
  const noteI = el("input", { value: data.note || "", placeholder: "備註(選填)" });
  // datetime-local 需要 yyyy-MM-ddThh:mm
  const dueVal = data.dueAt ? toLocalInput(data.dueAt) : "";
  const dueI = el("input", { type: "datetime-local", value: dueVal });

  const courseSelect = el("select", {}, [el("option", { value: "" }, "未分類課程")]);
  store.listCourses().then((courses) => {
    courses.forEach((c) => courseSelect.appendChild(
      el("option", { value: c.id, ...(c.id === data.courseId ? { selected: "true" } : {}) }, c.name)));
  });

  const save = async () => {
    if (!titleI.value.trim()) { toast("請輸入作業名稱", "error"); titleI.focus(); return; }
    await store.saveAssignment({
      ...data, title: titleI.value, note: noteI.value,
      courseId: courseSelect.value || null,
      dueAt: dueI.value ? new Date(dueI.value).getTime() : null,
    });
    closeModal(); toast(editing ? "作業已更新" : "作業已新增", "success");
    refreshSidebar(); after && after();
  };

  openModal({
    title: editing ? "編輯作業" : "新增作業",
    body: [
      field("作業名稱 *", titleI),
      el("div", { class: "field-row" }, [field("所屬課程", courseSelect), field("截止時間", dueI)]),
      field("備註", noteI),
    ],
    footer: [
      el("button", { class: "btn", onclick: closeModal }, "取消"),
      el("button", { class: "btn primary", onclick: save }, "儲存"),
    ],
  });
}

function toLocalInput(ts) {
  const d = new Date(ts - new Date().getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
}

/* ---- 行事曆視圖（月曆 + 作業清單） ---- */
let calCursor = null; // { year, month }

async function renderCalendar() {
  const now = new Date();
  if (!calCursor) calCursor = { year: now.getFullYear(), month: now.getMonth() };
  const { year, month } = calCursor;

  const [assignments, courses] = await Promise.all([store.listAssignments(null), store.listCourses()]);
  const courseMap = Object.fromEntries(courses.map((c) => [c.id, c]));

  viewEl.appendChild(el("div", { class: "page-head" }, [
    el("div", {}, [el("h1", {}, "行事曆 / 作業"), el("p", {}, "掌握所有課程的作業與截止日")]),
    el("button", { class: "primary-btn", onclick: () => openAssignmentModal({}, () => router()) }, "＋ 新作業"),
  ]));

  // 月曆工具列
  const monthLabel = `${year} 年 ${month + 1} 月`;
  const shift = (delta) => {
    let m = month + delta, y = year;
    if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; }
    calCursor = { year: y, month: m }; router();
  };
  viewEl.appendChild(el("div", { class: "cal-head" }, [
    el("div", { style: "display:flex;align-items:center;gap:10px" }, [
      el("button", { class: "cal-toolbar-btn", onclick: () => shift(-1) }, "‹"),
      el("span", { class: "cal-title" }, monthLabel),
      el("button", { class: "cal-toolbar-btn", onclick: () => shift(1) }, "›"),
      el("button", { class: "ghost-btn", style: "flex:none;padding:7px 12px", onclick: () => { calCursor = { year: now.getFullYear(), month: now.getMonth() }; router(); } }, "今天"),
    ]),
  ]));

  // 依日期分組
  const byDay = {};
  assignments.forEach((a) => {
    if (!a.dueAt) return;
    const d = new Date(a.dueAt);
    if (d.getFullYear() === year && d.getMonth() === month) {
      const k = d.getDate();
      (byDay[k] = byDay[k] || []).push(a);
    }
  });

  const grid = el("div", { class: "cal-grid" });
  ["日", "一", "二", "三", "四", "五", "六"].forEach((d) => grid.appendChild(el("div", { class: "cal-dow" }, d)));
  const firstDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayStr = now.toDateString();

  for (let i = 0; i < firstDow; i++) grid.appendChild(el("div", { class: "cal-cell muted" }));
  for (let day = 1; day <= daysInMonth; day++) {
    const cellDate = new Date(year, month, day);
    const isToday = cellDate.toDateString() === todayStr;
    const events = (byDay[day] || []).map((a) => {
      const c = courseMap[a.courseId];
      return el("div", { class: "cal-event" + (a.done ? " done" : ""),
        style: `background:${c ? c.color : "var(--text-mute)"}`, title: a.title,
        onclick: () => openAssignmentModal(a, () => router()) }, a.title);
    });
    grid.appendChild(el("div", { class: "cal-cell" + (isToday ? " today" : "") }, [
      el("div", { class: "cal-date" }, String(day)),
      ...events,
    ]));
  }
  viewEl.appendChild(grid);

  // 該月作業清單
  const monthAssignments = assignments.filter((a) => {
    if (!a.dueAt) return false;
    const d = new Date(a.dueAt);
    return d.getFullYear() === year && d.getMonth() === month;
  });
  viewEl.appendChild(el("div", { style: "margin-top:26px" }));
  viewEl.appendChild(sectionTitle(`${month + 1} 月作業 (${monthAssignments.length})`));
  if (!monthAssignments.length) {
    viewEl.appendChild(emptyState("📅", "本月沒有作業", ""));
  } else {
    viewEl.appendChild(el("div", { class: "list" },
      monthAssignments.map((a) => assignmentRow(a, courseMap[a.courseId], () => router()))));
  }
}

/* ============================================================
   筆記編輯器（全頁）
   ============================================================ */
async function renderNoteEditor(id) {
  const [note, courses] = await Promise.all([store.getNote(id), store.listCourses()]);
  if (!note) { viewEl.appendChild(emptyState("🔍", "找不到筆記", "")); return; }
  const course = courses.find((c) => c.id === note.courseId);

  viewEl.appendChild(el("a", { class: "breadcrumb",
    onclick: () => go(course ? `#/course/${course.id}` : "#/notes") },
    `← 返回${course ? course.name : "筆記列表"}`));

  const titleInput = el("input", { value: note.title,
    style: "font-size:24px;font-weight:700;border:none;background:transparent;width:100%;padding:4px 0;color:var(--text);outline:none" });

  // 載入全部筆記標題,供 [[雙向連結]] 解析
  const allNotes = await store.listNotes(null);
  const titleSet = new Set(allNotes.map((n) => (n.title || "").trim().toLowerCase()));
  const resolveLink = (t) => ({ exists: titleSet.has(t.trim().toLowerCase()) });

  const textarea = el("textarea", { spellcheck: "false" }, note.body);
  const preview = el("div", { class: "editor-preview md" });
  const updatePreview = () => { preview.innerHTML = renderMarkdown(textarea.value, { resolveLink }); };
  textarea.addEventListener("input", updatePreview);
  updatePreview();

  // 點擊預覽中的雙向連結:存在則開啟,不存在則詢問是否建立
  preview.addEventListener("click", async (e) => {
    const link = e.target.closest(".wikilink");
    if (!link) return;
    e.preventDefault();
    const title = link.dataset.wikilink;
    const existing = await store.findNoteByTitle(title);
    if (existing) { go(`#/note/${existing.id}`); return; }
    const create = await confirmDialog({ title: "建立新筆記",
      message: `筆記「${title}」尚不存在,要建立並前往編輯嗎?`, confirmText: "建立" });
    if (create) {
      const created = await store.saveNote({ title, courseId: note.courseId, body: "" });
      refreshSidebar(); go(`#/note/${created.id}`);
    }
  });

  const tagsInput = el("input", { value: (note.tags || []).join(", "), placeholder: "標籤,以逗號分隔" });
  const courseSelect = el("select", {},
    [el("option", { value: "" }, "未分類課程"),
     ...courses.map((c) => el("option", { value: c.id, ...(c.id === note.courseId ? { selected: "true" } : {}) }, c.name))]);

  let dirty = false;
  const markDirty = () => { dirty = true; statusEl.textContent = "● 未儲存"; statusEl.style.color = "var(--warning)"; };
  [titleInput, textarea, tagsInput, courseSelect].forEach((i) => i.addEventListener("input", markDirty));

  const statusEl = el("span", { style: "font-size:12.5px;color:var(--text-mute)" }, store.relativeDate(note.updatedAt) ? `已儲存 · ${store.relativeDate(note.updatedAt)}` : "");

  const save = async () => {
    const saved = await store.saveNote({
      ...note, title: titleInput.value, body: textarea.value,
      tags: store.parseTags(tagsInput.value), courseId: courseSelect.value || null,
    });
    Object.assign(note, saved);
    dirty = false;
    statusEl.textContent = "✓ 已儲存"; statusEl.style.color = "var(--success)";
    toast("筆記已儲存", "success");
    refreshSidebar();
  };

  // Ctrl/Cmd + S 儲存(綁在編輯區元素上,隨視圖重建一起釋放,避免事件累積)
  const keyHandler = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); save(); }
  };
  [titleInput, textarea, tagsInput].forEach((node) => node.addEventListener("keydown", keyHandler));

  viewEl.appendChild(el("div", { class: "page-head", style: "margin-bottom:10px" }, [
    titleInput,
    el("div", { style: "display:flex;gap:8px;align-items:center" }, [
      statusEl,
      el("button", { class: "primary-btn", onclick: save }, "💾 儲存"),
      el("button", { class: "icon-btn", title: "匯出 Markdown",
        onclick: () => exportNoteMarkdown({ ...note, title: titleInput.value, body: textarea.value }) }, "⬇"),
      el("button", { class: "icon-btn", title: "匯出 / 列印 PDF",
        onclick: () => exportNotePDF({ ...note, title: titleInput.value, body: textarea.value }, course) }, "🖨"),
      el("button", { class: "icon-btn danger", title: "刪除", onclick: () => removeNote(note, true) }, "🗑"),
    ]),
  ]));

  viewEl.appendChild(el("div", { class: "field-row", style: "margin-bottom:14px" }, [
    el("div", { class: "field", style: "margin:0" }, [el("label", {}, "所屬課程"), courseSelect]),
    el("div", { class: "field", style: "margin:0" }, [el("label", {}, "標籤"), tagsInput]),
  ]));

  viewEl.appendChild(el("div", { class: "editor-grid" }, [textarea, preview]));
  viewEl.appendChild(el("p", { style: "color:var(--text-mute);font-size:12px;margin-top:10px" },
    "💡 支援 Markdown 與雙向連結 [[筆記標題]]。# 標題、**粗體**、清單、`程式碼`、表格、> 引用、- [ ] 待辦。按 Ctrl/⌘ + S 快速儲存。"));

  // 反向連結區
  const backlinksBox = el("div", { class: "backlinks" });
  viewEl.appendChild(backlinksBox);
  const renderBacklinks = async () => {
    const links = await store.backlinks(note.title, note.id);
    backlinksBox.innerHTML = "";
    backlinksBox.appendChild(el("h3", {}, `🔗 反向連結 (${links.length})`));
    if (!links.length) {
      backlinksBox.appendChild(el("p", { style: "color:var(--text-mute);font-size:13px" },
        "目前沒有其他筆記連結到這篇。在別的筆記中輸入 [[" + note.title + "]] 即可建立連結。"));
    } else {
      const courseMap = Object.fromEntries(courses.map((c) => [c.id, c]));
      backlinksBox.appendChild(el("div", { class: "list" }, links.map((n) => noteRow(n, courseMap[n.courseId]))));
    }
  };
  renderBacklinks();
}

/* ---- 筆記匯出 ---- */
function exportNoteMarkdown(note) {
  const front = `# ${note.title}\n\n`;
  const blob = new Blob([front + (note.body || "")], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = el("a", { href: url, download: `${safeFileName(note.title)}.md` });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast("已匯出 Markdown", "success");
}

function exportNotePDF(note, course) {
  const html = renderMarkdown(note.body, { resolveLink: () => ({ exists: true }) });
  const win = window.open("", "_blank");
  if (!win) { toast("請允許彈出視窗以列印 PDF", "error"); return; }
  const meta = [course && course.name, store.formatDate(note.updatedAt)].filter(Boolean).join(" · ");
  win.document.write(`<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8"><title>${escapeHtml(note.title)}</title>
    <style>
      body{font-family:-apple-system,"PingFang TC","Microsoft JhengHei",sans-serif;max-width:760px;margin:40px auto;padding:0 24px;color:#1e2433;line-height:1.7}
      h1{font-size:26px;border-bottom:2px solid #eee;padding-bottom:10px}
      .meta{color:#888;font-size:13px;margin-bottom:24px}
      code{background:#f4f4f8;padding:1px 6px;border-radius:5px}
      pre{background:#f4f4f8;padding:13px;border-radius:8px;overflow:auto}
      blockquote{border-left:3px solid #5b6cff;padding-left:14px;color:#555;margin-left:0}
      table{border-collapse:collapse;width:100%}th,td{border:1px solid #ddd;padding:7px 11px}
      .wikilink{color:#5b6cff;text-decoration:none}
      img{max-width:100%}
    </style></head><body>
    <h1>${escapeHtml(note.title)}</h1>${meta ? `<div class="meta">${escapeHtml(meta)}</div>` : ""}
    <div class="md">${html}</div>
    <script>window.onload=function(){window.print()}<\/script>
    </body></html>`);
  win.document.close();
}

function safeFileName(name) {
  return (name || "note").replace(/[\\/:*?"<>|]/g, "_").slice(0, 80);
}

/* ============================================================
   Modal:課程表單
   ============================================================ */
function openCourseModal(course = null) {
  const data = course || { color: store.COURSE_COLORS[0] };
  const nameI = el("input", { value: data.name || "", placeholder: "例如:資料結構與演算法" });
  const instI = el("input", { value: data.instructor || "", placeholder: "例如:王老師" });
  const semI = el("input", { value: data.semester || "", placeholder: "例如:2026 春季" });
  const descI = el("textarea", { placeholder: "課程簡介(選填)" }, data.description || "");

  let selectedColor = data.color;
  const swatches = el("div", { class: "color-swatches" }, store.COURSE_COLORS.map((c) =>
    el("div", { class: "swatch" + (c === selectedColor ? " selected" : ""), style: `background:${c}`,
      onclick: (e) => {
        selectedColor = c;
        swatches.querySelectorAll(".swatch").forEach((s) => s.classList.remove("selected"));
        e.target.classList.add("selected");
      } })));

  const save = async () => {
    if (!nameI.value.trim()) { toast("請輸入課程名稱", "error"); nameI.focus(); return; }
    await store.saveCourse({ ...data, name: nameI.value, instructor: instI.value,
      semester: semI.value, description: descI.value, color: selectedColor });
    closeModal();
    toast(course ? "課程已更新" : "課程已建立", "success");
    refreshSidebar();
    router();
  };

  openModal({
    title: course ? "編輯課程" : "新增課程",
    body: [
      field("課程名稱 *", nameI),
      el("div", { class: "field-row" }, [field("授課教師", instI), field("學期", semI)]),
      field("課程簡介", descI),
      field("代表色", swatches),
    ],
    footer: [
      el("button", { class: "btn", onclick: closeModal }, "取消"),
      el("button", { class: "btn primary", onclick: save }, "儲存"),
    ],
  });
}

/* ============================================================
   Modal:新筆記
   ============================================================ */
async function openNoteModal({ courseId } = {}) {
  const courses = await store.listCourses();
  const titleI = el("input", { placeholder: "筆記標題" });
  const courseSelect = el("select", {},
    [el("option", { value: "" }, "未分類課程"),
     ...courses.map((c) => el("option", { value: c.id, ...(c.id === courseId ? { selected: "true" } : {}) }, c.name))]);

  const create = async () => {
    const note = await store.saveNote({ title: titleI.value || "未命名筆記", courseId: courseSelect.value || null, body: "" });
    closeModal();
    refreshSidebar();
    go(`#/note/${note.id}`);
  };

  openModal({
    title: "新增筆記",
    body: [field("標題", titleI), field("所屬課程", courseSelect)],
    footer: [
      el("button", { class: "btn", onclick: closeModal }, "取消"),
      el("button", { class: "btn primary", onclick: create }, "建立並編輯"),
    ],
  });
  titleI.addEventListener("keydown", (e) => { if (e.key === "Enter") create(); });
}

function field(label, input) {
  return el("div", { class: "field" }, [el("label", {}, label), input]);
}

/* ============================================================
   刪除動作
   ============================================================ */
async function removeCourse(course) {
  const ok = await confirmDialog({
    title: "刪除課程", danger: true, confirmText: "刪除",
    message: `確定要刪除「${course.name}」嗎?該課程下的所有筆記與檔案也會一併刪除,此動作無法復原。`,
  });
  if (!ok) return;
  await store.deleteCourse(course.id);
  toast("課程已刪除", "success");
  refreshSidebar();
  go("#/courses");
}

async function removeNote(note, redirect = false) {
  const ok = await confirmDialog({ title: "刪除筆記", danger: true, confirmText: "刪除",
    message: `確定要刪除筆記「${note.title}」嗎?` });
  if (!ok) return;
  await store.deleteNote(note.id);
  toast("筆記已刪除", "success");
  refreshSidebar();
  if (redirect) go(note.courseId ? `#/course/${note.courseId}` : "#/notes");
  else router();
}

async function removeFile(f) {
  const ok = await confirmDialog({ title: "刪除檔案", danger: true, confirmText: "刪除",
    message: `確定要刪除檔案「${f.name}」嗎?` });
  if (!ok) return;
  await store.deleteFile(f.id);
  toast("檔案已刪除", "success");
  refreshSidebar();
  router();
}

/* ============================================================
   全域搜尋
   ============================================================ */
let searchTimer;
function setupSearch() {
  const input = document.getElementById("global-search");
  input.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => runSearch(input.value), 200);
  });
}

async function runSearch(q) {
  if (!q.trim()) { router(); return; }
  const res = await store.search(q);
  const courses = await store.listCourses();
  const courseMap = Object.fromEntries(courses.map((c) => [c.id, c]));
  highlightNav(null);
  viewEl.innerHTML = "";
  viewEl.appendChild(el("div", { class: "page-head" }, [
    el("div", {}, [el("h1", {}, "搜尋結果"),
      el("p", {}, `關鍵字「${q}」· 找到 ${res.courses.length + res.notes.length + res.files.length} 筆`)]),
  ]));

  const total = res.courses.length + res.notes.length + res.files.length;
  if (!total) { viewEl.appendChild(emptyState("🔍", "沒有符合的結果", "試試其他關鍵字")); return; }

  if (res.courses.length) {
    viewEl.appendChild(sectionTitle(`課程 (${res.courses.length})`));
    viewEl.appendChild(el("div", { class: "grid grid-cards", style: "margin-bottom:24px" },
      res.courses.map((c) => courseCard(c, { notes: 0, files: 0 }))));
  }
  if (res.notes.length) {
    viewEl.appendChild(sectionTitle(`筆記 (${res.notes.length})`));
    viewEl.appendChild(el("div", { class: "list", style: "margin-bottom:24px" },
      res.notes.map((n) => noteRow(n, courseMap[n.courseId]))));
  }
  if (res.files.length) {
    viewEl.appendChild(sectionTitle(`檔案 (${res.files.length})`));
    viewEl.appendChild(el("div", { class: "list" }, res.files.map((f) => fileRow(f, courseMap[f.courseId]))));
  }
}

/* ============================================================
   匯出 / 匯入
   ============================================================ */
async function doExport() {
  const data = await store.exportData();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = el("a", { href: url, download: `coursedeck-backup-${new Date().toISOString().slice(0, 10)}.json` });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast("資料已匯出", "success");
}

function doImport(file) {
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const payload = JSON.parse(reader.result);
      const res = await store.importData(payload, { merge: true });
      toast(`已匯入 ${res.courses} 課程、${res.notes} 筆記、${res.files} 檔案`, "success");
      refreshSidebar();
      router();
    } catch (err) {
      toast(err.message || "匯入失敗", "error");
    }
  };
  reader.readAsText(file);
}

/* ============================================================
   雲端同步
   ============================================================ */
function openSyncModal() {
  const cfg = sync.getConfig();
  const urlI = el("input", { value: cfg.url || "", placeholder: "http://127.0.0.1:8000" });
  const tokenI = el("input", { type: "password", value: cfg.token || "", placeholder: "存取權杖(選填)" });
  const statusEl = el("div", { style: "font-size:13px;color:var(--text-mute);margin-top:6px;min-height:18px" });

  const saveCfg = () => sync.setConfig({ url: urlI.value.trim(), token: tokenI.value.trim() });
  const busy = (msg) => { statusEl.textContent = "⏳ " + msg; statusEl.style.color = "var(--text-mute)"; };
  const ok = (msg) => { statusEl.textContent = "✓ " + msg; statusEl.style.color = "var(--success)"; };
  const fail = (msg) => { statusEl.textContent = "✕ " + msg; statusEl.style.color = "var(--danger)"; };

  const wrap = (fn, busyMsg) => async () => {
    saveCfg();
    try { busy(busyMsg); await fn(); }
    catch (e) { fail(e.message); toast(e.message, "error"); }
  };

  const test = wrap(async () => {
    const info = await sync.testConnection();
    ok(`連線成功 · 後端現有 ${info.counts ? Object.values(info.counts).reduce((a, b) => a + b, 0) : "?"} 筆資料`);
  }, "測試連線中…");

  const doPush = wrap(async () => {
    const r = await sync.push();
    const total = r.upserted ? Object.values(r.upserted).reduce((a, b) => a + b, 0) : 0;
    ok(`已上傳,後端更新 ${total} 筆`); toast("已推送至雲端", "success");
  }, "上傳中…");

  const doPull = wrap(async () => {
    const r = await sync.pull();
    ok(`已下載,本地更新 ${r.applied} 筆`); toast("已從雲端拉取", "success");
    refreshSidebar(); router();
  }, "下載中…");

  const doSync = wrap(async () => {
    const r = await sync.syncNow();
    const up = r.pushed.upserted ? Object.values(r.pushed.upserted).reduce((a, b) => a + b, 0) : 0;
    ok(`同步完成 · 上傳 ${up} 筆、本地更新 ${r.pulled.applied} 筆`);
    toast("雙向同步完成", "success"); refreshSidebar(); router();
  }, "雙向同步中…");

  openModal({
    title: "☁ 雲端同步",
    body: [
      el("p", { style: "color:var(--text-soft);font-size:13px;margin-bottom:14px" },
        "設定 CourseDeck 後端網址即可跨裝置同步。採後寫優先 (last-write-wins),較新的版本會勝出。"),
      field("後端網址", urlI),
      field("存取權杖", tokenI),
      el("div", { style: "display:flex;gap:8px;flex-wrap:wrap;margin-top:4px" }, [
        el("button", { class: "btn", onclick: test }, "測試連線"),
        el("button", { class: "btn", onclick: doPush }, "⬆ 推送"),
        el("button", { class: "btn", onclick: doPull }, "⬇ 拉取"),
        el("button", { class: "btn primary", onclick: doSync }, "⇅ 雙向同步"),
      ]),
      statusEl,
    ],
    footer: [el("button", { class: "btn", onclick: () => { saveCfg(); closeModal(); } }, "完成")],
  });
}

/* ============================================================
   主題切換
   ============================================================ */
function setupTheme() {
  const saved = localStorage.getItem("coursedeck-theme");
  if (saved) document.documentElement.dataset.theme = saved;
  document.getElementById("theme-toggle").addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("coursedeck-theme", next);
  });
}

/* ============================================================
   啟動
   ============================================================ */
function init() {
  setupTheme();
  setupSearch();

  document.querySelectorAll(".nav-item").forEach((b) =>
    b.addEventListener("click", () => go("#/" + b.dataset.view)));
  document.getElementById("quick-note").addEventListener("click", () => openNoteModal());
  document.getElementById("quick-course").addEventListener("click", () => openCourseModal());
  document.getElementById("sync-btn").addEventListener("click", openSyncModal);
  document.getElementById("export-btn").addEventListener("click", doExport);
  document.getElementById("import-btn").addEventListener("click", () => document.getElementById("import-file").click());
  document.getElementById("import-file").addEventListener("change", (e) => {
    if (e.target.files[0]) doImport(e.target.files[0]);
    e.target.value = "";
  });

  window.addEventListener("hashchange", () => {
    const input = document.getElementById("global-search");
    if (input.value) input.value = "";
    router();
    refreshSidebar();
  });

  refreshSidebar();
  router();
}

init();
