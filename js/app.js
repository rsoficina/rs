// ============ roteador, login e eventos ============
const NAV = [
  ["", "home", "Início"],
  ["clientes", "clientes", "Clientes"],
  ["agenda", "agenda", "Agendamentos"],
  ["os", "os", "Ordens de Serviço"],
  ["orcamentos", "orcamento", "Orçamentos"],
  ["relatorios", "relatorio", "Relatórios"],
  ["servicos", "servicos", "Serviços"],
  ["config", "config", "Configurações"]
];
const TABS = [["", "home", "Início"], ["clientes", "clientes", "Clientes"], ["agenda", "agenda", "Agenda"], ["os", "os", "OS"], ["mais", "mais", "Mais"]];

function rotaAtual() {
  const h = (location.hash || "#/").replace(/^#\/?/, "");
  const [caminho, qs] = h.split("?");
  const [nome = "", id = ""] = caminho.split("/");
  return { nome, id, q: new URLSearchParams(qs || "") };
}

function desenharMenus(nome) {
  const ativo = n => (n === nome ? "on" : "");
  $("#side").innerHTML = `
    <div class="brand"><img src="assets/logo_rs.png" alt="RS"><b>MANUTENÇÃO<br>AUTOMOTIVA <i>RS</i></b></div>
    <nav>${NAV.map(([r, ic, t]) => `<a class="${ativo(r)}" data-go="#/${r}">${svg(ic)}<span>${t}</span></a>`).join("")}</nav>
    <div class="foot">Qualidade • Confiança • Desempenho</div>`;
  const tabAtiva = ["", "clientes", "agenda", "os"].includes(nome) ? nome : "mais";
  $("#tabbar").innerHTML = TABS.map(([r, ic, t]) =>
    r === "mais"
      ? `<a class="${tabAtiva === "mais" ? "on" : ""}" data-act="mais">${svg(ic)}<span>${t}</span></a>`
      : `<a class="${tabAtiva === r ? "on" : ""}" data-go="#/${r}">${svg(ic)}<span>${t}</span></a>`).join("");
}

function render() {
  if (!API.carregado) return;
  const { nome, id, q } = rotaAtual();
  const V = nome === "" ? Views.home : Views[nome];
  S.redraw = null; S.calc = null;
  desenharMenus(nome);
  if (!V) { go("#/"); return; }
  try { V(id || null, q); } catch (e) { console.error(e); toast("Erro ao abrir a tela: " + e.message, "err"); }
  if (nome !== "os" && nome !== "orcamentos" && nome !== "relatorios") window.scrollTo(0, 0);
}

// ---------------- ações globais ----------------
A.voltar = el => go(el.dataset.to || "#/");
A.menu = () => A.mais();
A.mais = () => {
  openModal({
    title: "Menu",
    body: `<div class="row" style="flex-direction:column;align-items:stretch">${NAV.map(([r, ic, t]) =>
      `<button type="button" class="btn" data-go="#/${r}" style="justify-content:flex-start">${svg(ic).replace("<svg", '<svg style="width:22px;height:22px"')} ${t}</button>`).join("")}</div>`,
    buttons: [{ label: "Fechar" }]
  });
};
A.perfil = () => go("#/config");
A.atualizar = async () => {
  busy(true, "Atualizando…");
  try { await API.carregar(); toast("Dados atualizados", "ok"); render(); }
  catch (e) { toast(e.message, "err"); } finally { busy(false); }
};
A.alertas = () => {
  const lista = API.db.Agenda.filter(agendaAtiva).map(a => ({ a, p: prazoInfo(a) })).filter(x => x.p.cls === "late" || x.p.cls === "warn")
    .sort((x, y) => String(x.a.prazo).localeCompare(String(y.a.prazo)));
  openModal({
    title: "Alertas de prazo",
    body: lista.length ? lista.map(({ a, p }) => {
      const c = API.cliente(a.clienteId), v = API.veiculo(a.veiculoId);
      return `<div class="list-item" data-go="#/agenda"><div class="grow"><div class="t">${esc(nomeVeiculoPlaca(v))}</div>
        <div class="s">${esc(c ? c.nome : "")} • prazo ${fmtData(a.prazo)}</div></div><span class="pill ${p.cls}">${esc(p.label)}</span></div>`;
    }).join("") : `<div class="empty">${IMG("icone_status_ok", "✓")}<br>Tudo em dia. Nenhum prazo vencendo.</div>`,
    buttons: [{ label: "Fechar" }]
  });
};

// ---------------- delegação de eventos ----------------
document.addEventListener("click", e => {
  const act = e.target.closest("[data-act]");
  if (act) {
    if (act.tagName === "INPUT" || act.tagName === "SELECT") return;
    e.preventDefault();
    const fn = A[act.dataset.act];
    if (fn) { const fecha = act.closest("#modal-root") && act.dataset.fecha !== undefined; fn(act); if (fecha) $("#modal-root").innerHTML = ""; }
    return;
  }
  const g = e.target.closest("[data-go]");
  if (g) {
    e.preventDefault();
    const m = g.closest(".back"); if (m) m.remove();
    const dest = g.dataset.go;
    if (location.hash === dest) render(); else location.hash = dest;
  }
});

function aoMudar(e) {
  const el = e.target;
  // campos ligados ao formulário em edição
  if (el.dataset && el.dataset.k && S.form) {
    const v = el.type === "checkbox" ? el.checked : el.value;
    setPath(S.form, el.dataset.k, v);
    if (el.dataset.calc && S.calc) S.calc();
    if (e.type === "change" && el.dataset.on && A[el.dataset.on]) A[el.dataset.on](el);
    return;
  }
  if (e.type === "change" && el.dataset && el.dataset.chg) {
    const fn = A[el.dataset.chg];
    if (fn) fn(el);
  }
}
document.addEventListener("input", aoMudar);
document.addEventListener("change", aoMudar);
window.addEventListener("hashchange", render);

// ---------------- login e inicialização ----------------
function mostrarLogin(msg) {
  $("#app").classList.add("hidden");
  $("#login").classList.remove("hidden");
  const form = $("#login-form");
  if (!window.CFG.API_URL && !$("#api-url")) {
    const inp = document.createElement("input");
    inp.id = "api-url"; inp.type = "url"; inp.placeholder = "URL do Apps Script (só na 1ª vez)"; inp.required = true;
    inp.style.fontSize = "14px";
    form.insertBefore(inp, form.firstChild);
  }
  if (msg) $("#login-err").textContent = msg;
}

async function entrar(pin) {
  const u = $("#api-url");
  if (u && u.value.trim()) {
    window.CFG.API_URL = u.value.trim();
    try { localStorage.setItem("rs_api_url", window.CFG.API_URL); } catch (e) {}
  }
  await API.login(pin);
}

async function iniciar() {
  if (!window.CFG.API_URL || !API.token) { mostrarLogin(); return; }
  $("#login").classList.add("hidden");
  $("#app").classList.remove("hidden");
  API.lerCache();
  if (API.carregado) {
    render();
    API.carregar().then(() => {
      const { nome, id } = rotaAtual();
      const lista = ["", "clientes", "agenda", "os", "orcamentos", "servicos", "relatorios", "config"].includes(nome) && (!id || nome === "clientes");
      if (lista && !$("#modal-root").children.length) render();
    }).catch(e => {
      if (!/nao_autorizado/.test(e.message)) toast("Sem conexão — mostrando dados salvos no aparelho.", "err");
    });
  } else {
    busy(true, "Carregando dados…");
    try { await API.carregar(); render(); }
    catch (e) { toast(e.message, "err"); mostrarLogin(e.message); }
    finally { busy(false); }
  }
}

$("#login-form").addEventListener("submit", async e => {
  e.preventDefault();
  $("#login-err").textContent = "";
  busy(true, "Entrando…");
  try { await entrar($("#pin").value); busy(false); await iniciar(); }
  catch (err) { busy(false); $("#login-err").textContent = err.message; }
});

if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
iniciar();
