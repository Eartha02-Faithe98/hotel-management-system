/* ============================================================
   ui.js — 共用 UI 工具：DOM 建立、Modal、Toast、escape
   ============================================================ */

/** 安全建立元素，children 可為字串或節點 */
export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "html") node.innerHTML = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else if (k === "dataset") Object.assign(node.dataset, v);
    else if (v != null) node.setAttribute(k, v);
  }
  (Array.isArray(children) ? children : [children]).forEach((c) => {
    if (c == null) return;
    node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  });
  return node;
}

export function escapeHtml(s = "") {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/* ---------------- Modal ---------------- */
let _modalKeyHandler = null;

export function openModal({ title, body, footer, wide = false, onClose }) {
  closeModal();
  const root = document.getElementById("modal-root");

  const close = () => { closeModal(); onClose && onClose(); };

  const backdrop = el("div", {
    class: "modal-backdrop",
    onclick: (e) => { if (e.target === backdrop) close(); },
  }, [
    el("div", { class: `modal${wide ? " wide" : ""}` }, [
      el("div", { class: "modal-head" }, [
        el("h2", {}, title),
        el("button", { class: "close-x", onclick: close }, "✕"),
      ]),
      el("div", { class: "modal-body" }, body),
      footer ? el("div", { class: "modal-foot" }, footer) : null,
    ]),
  ]);

  root.appendChild(backdrop);
  _modalKeyHandler = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", _modalKeyHandler);

  // 自動聚焦第一個輸入欄位
  const firstInput = backdrop.querySelector("input, textarea, select");
  if (firstInput) setTimeout(() => firstInput.focus(), 50);
  return { close };
}

export function closeModal() {
  document.getElementById("modal-root").innerHTML = "";
  if (_modalKeyHandler) { document.removeEventListener("keydown", _modalKeyHandler); _modalKeyHandler = null; }
}

/* ---------------- Confirm ---------------- */
export function confirmDialog({ title = "確認", message, confirmText = "確認", danger = false }) {
  return new Promise((resolve) => {
    openModal({
      title,
      body: el("p", { style: "color:var(--text-soft)" }, message),
      footer: [
        el("button", { class: "btn", onclick: () => { closeModal(); resolve(false); } }, "取消"),
        el("button", { class: `btn ${danger ? "danger" : "primary"}`, onclick: () => { closeModal(); resolve(true); } }, confirmText),
      ],
      onClose: () => resolve(false),
    });
  });
}

/* ---------------- Toast ---------------- */
export function toast(message, type = "") {
  const root = document.getElementById("toast-root");
  const t = el("div", { class: `toast ${type}` }, message);
  root.appendChild(t);
  setTimeout(() => {
    t.style.transition = "opacity .3s, transform .3s";
    t.style.opacity = "0";
    t.style.transform = "translateX(30px)";
    setTimeout(() => t.remove(), 300);
  }, 2600);
}

/** 渲染空狀態 */
export function emptyState(emoji, title, sub) {
  return el("div", { class: "empty" }, [
    el("span", { class: "emoji" }, emoji),
    el("h3", {}, title),
    sub ? el("p", {}, sub) : null,
  ]);
}
