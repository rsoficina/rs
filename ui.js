// ============ utilidades e componentes de interface ============
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const num = v => {
  if (typeof v === "number") return isNaN(v) ? 0 : v;
  let s = String(v ?? "").trim();
  if (!s) return 0;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = parseFloat(s);
  return isNaN(n) ? 0 : n;
};
const brl = v => num(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const hoje = () => iso(new Date());
const fmtData = s => { if (!s) return ""; const [y, m, d] = String(s).slice(0, 10).split("-"); return d && m && y ? `${d}/${m}/${y}` : String(s); };
const addDias = (s, n) => { const d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + n); return iso(d); };
const diasEntre = (a, b) => Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 86400000);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const digitos = s => String(s || "").replace(/\D/g, "");
const iniciais = n => String(n || "?").trim().split(/\s+/).slice(0, 2).map(p => p[0]).join("").toUpperCase();
const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

// ---- ícones: usa o PNG da pasta assets/icones; se o arquivo não existir, mostra o texto reserva
const IMG = (arquivo, reserva = "") =>
  `<img class="ico" src="assets/icones/${arquivo}.png" alt="" onerror="this.style.display='none';var n=this.nextElementSibling;if(n&&n.classList.contains('fb'))n.style.display='inline'">` +
  (reserva ? `<span class="fb" style="display:none">${reserva}</span>` : "");

// ---- ícones vetoriais (menus principais)
const SVG = {
  home: '<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
  clientes: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle class="y" cx="17" cy="9" r="2.4"/><path class="y" d="M16 14.2c2.8 0 5 2 5 5.8"/>',
  agenda: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><circle class="y" cx="16" cy="16" r="2.6"/>',
  os: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5h6V7H9z"/><path class="y" d="M8.5 12l1.4 1.4L12.5 10.5M8.5 17h7"/>',
  orcamento: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/><path class="y" d="M9 13h6M9 17h4"/>',
  relatorio: '<path d="M4 8h3l2-3h6l2 3h3v12H4z"/><circle class="y" cx="12" cy="14" r="3.5"/>',
  servicos: '<circle class="y" cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  mais: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  config: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  carro: '<path d="M3 15l2-6h14l2 6M3 15v4h3v-2h12v2h3v-4M3 15h18"/>'
};
const svg = nome => `<svg class="svg" viewBox="0 0 24 24" aria-hidden="true">${SVG[nome] || ""}</svg>`;

// ---- toast / ocupado
function toast(msg, tipo = "") {
  const d = document.createElement("div");
  d.className = tipo; d.textContent = msg;
  $("#toast").appendChild(d);
  setTimeout(() => d.remove(), tipo === "err" ? 5000 : 2600);
}
function busy(on, msg = "Aguarde…") {
  const b = $("#busy");
  b.classList.toggle("hidden", !on);
  $("p", b).textContent = msg;
}

// ---- modal
function openModal({ title, body, buttons = [], onOpen }) {
  const back = document.createElement("div");
  back.className = "back";
  back.innerHTML = `<div class="box"><h3>${esc(title || "")}</h3><div class="mb">${body || ""}</div><div class="actions"></div></div>`;
  const box = $(".box", back), actions = $(".actions", back);
  const close = () => back.remove();
  buttons.forEach(b => {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "btn " + (b.cls || "");
    el.textContent = b.label;
    el.onclick = async () => {
      const r = b.onClick ? await b.onClick(box, close) : undefined;
      if (r !== false) close();
    };
    actions.appendChild(el);
  });
  if (!buttons.length) actions.remove();
  back.addEventListener("mousedown", e => { if (e.target === back) close(); });
  $("#modal-root").appendChild(back);
  if (onOpen) onOpen(box, close);
  return { box, close };
}
function confirmar(msg, ok = "Confirmar") {
  return new Promise(res => {
    openModal({
      title: "Confirmação", body: `<p>${esc(msg)}</p>`,
      buttons: [
        { label: "Cancelar", onClick: () => res(false) },
        { label: ok, cls: "danger", onClick: () => res(true) }
      ]
    });
  });
}
function coletar(el) {
  const o = {};
  $$("[name]", el).forEach(i => { o[i.name] = i.type === "checkbox" ? i.checked : i.value; });
  return o;
}

// ---- campos de formulário
const campo = (rot, nome, val = "", o = {}) => {
  const tipo = o.type || "text";
  const attrs = `${o.k ? `data-k="${o.k}"` : `name="${nome}"`} ${o.ph ? `placeholder="${esc(o.ph)}"` : ""} ${o.extra || ""}`;
  if (tipo === "textarea") return `<label class="f"><span>${rot}</span><textarea ${attrs} rows="${o.rows || 3}">${esc(val)}</textarea></label>`;
  return `<label class="f"><span>${rot}</span><input type="${tipo}" ${attrs} value="${esc(val)}" ${o.inputmode ? `inputmode="${o.inputmode}"` : ""}></label>`;
};
const seletor = (rot, nome, val, opcoes, o = {}) => {
  const attrs = `${o.k ? `data-k="${o.k}"` : `name="${nome}"`} ${o.extra || ""}`;
  const ops = opcoes.map(x => {
    const [v, t] = Array.isArray(x) ? x : [x, x];
    return `<option value="${esc(v)}" ${String(v) === String(val) ? "selected" : ""}>${esc(t)}</option>`;
  }).join("");
  return `<label class="f"><span>${rot}</span><select ${attrs}>${ops}</select></label>`;
};

// ---- caminho em objeto: "servicos.0.titulo"
function setPath(obj, path, val) {
  const p = path.split(".");
  let o = obj;
  for (let i = 0; i < p.length - 1; i++) o = o[p[i]];
  o[p[p.length - 1]] = val;
}
function getPath(obj, path) {
  return path.split(".").reduce((o, k) => (o == null ? o : o[k]), obj);
}

// ---- compressão de imagem (fotos do celular são pesadas)
async function comprimirImagem(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const max = window.CFG.FOTO_MAX_PX;
    const esc_ = Math.min(1, max / Math.max(img.width, img.height));
    const w = Math.round(img.width * esc_), h = Math.round(img.height * esc_);
    const cv = document.createElement("canvas");
    cv.width = w; cv.height = h;
    const ctx = cv.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return cv.toDataURL("image/jpeg", window.CFG.FOTO_QUALIDADE);
  } finally { URL.revokeObjectURL(url); }
}
