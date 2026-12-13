// ============ telas do sistema ============
const S = { form: null, redraw: null, calc: null, buscaCli: "", buscaOs: "", buscaOrc: "", filtroOs: "todas", filtroAg: "ativos", agView: "cal", calMes: null, calDia: null };
const A = {};            // ações (data-act / data-chg / data-on)
const Views = {};

const STATUS_OS = ["Aberta", "Em execução", "Concluída", "Entregue"];
const STATUS_AG = ["Agendado", "Em execução", "Aguardando peça", "Pronto", "Entregue"];
const TIPOS_INT = ["Corretiva", "Preventiva", "Corretiva e Preventiva"];
const ORIGENS = ["Cliente - aquisição local", "Cliente - aquisição online", "Oficina"];

const go = h => { location.hash = h; };
const clone = o => JSON.parse(JSON.stringify(o));
const arred = v => Math.round(v * 100) / 100;
const porNome = (a, b) => String(a.nome || "").localeCompare(String(b.nome || ""), "pt-BR");
const chips = (lista, atual, acao) =>
  `<div class="chips">${lista.map(([v, t]) => `<div class="chip ${v === atual ? "on" : ""}" data-act="${acao}" data-v="${v}">${t}</div>`).join("")}</div>`;
const statusCls = s => (s === "Concluída" || s === "Entregue" ? "ok" : s === "Em execução" ? "warn" : "");
const optsClientes = sel => `<option value="">Selecione…</option>` +
  API.db.Clientes.slice().sort(porNome).map(c => `<option value="${esc(c.id)}" ${c.id === sel ? "selected" : ""}>${esc(c.nome)}</option>`).join("");
const optsVeiculos = (clienteId, sel) => {
  const vs = clienteId ? API.veiculosDe(clienteId) : [];
  return `<option value="">${clienteId ? "Selecione…" : "Escolha o cliente primeiro"}</option>` +
    vs.map(v => `<option value="${esc(v.id)}" ${v.id === sel ? "selected" : ""}>${esc(nomeVeiculoPlaca(v))}</option>`).join("");
};
const tit = (icone, texto) => `<h3 class="sec"><img src="assets/pdf/ico_${icone}.png" alt="" onerror="this.style.display='none'">${texto}</h3>`;
const vazio = (txt) => `<div class="empty">${txt}</div>`;
const seta = () => `<span class="go">${IMG("icone_avancar", "›")}</span>`;

// ------------------------------------------------------------------
//  agenda / prazos
// ------------------------------------------------------------------
const agendaAtiva = a => !["Pronto", "Entregue"].includes(a.status);
function prazoInfo(a) {
  if (!agendaAtiva(a)) return { cls: "done", label: a.status, pct: 100 };
  const h = hoje();
  const d = a.prazo ? diasEntre(h, a.prazo) : 999;
  const total = Math.max(1, diasEntre(a.entrada || h, a.prazo || h));
  const dec = diasEntre(a.entrada || h, h);
  const pct = clamp(Math.round((dec / total) * 100), 0, 100);
  if (d < 0) return { cls: "late", label: `Atrasado ${-d} dia${-d > 1 ? "s" : ""}`, pct: 100 };
  if (d === 0) return { cls: "warn", label: "Vence hoje", pct };
  if (d <= window.CFG.ALERTA_DIAS) return { cls: "warn", label: `${d} dia${d > 1 ? "s" : ""} restante${d > 1 ? "s" : ""}`, pct };
  return { cls: "ok", label: `${d} dias restantes`, pct };
}
function resumoAgenda() {
  const at = API.db.Agenda.filter(agendaAtiva);
  let alerta = 0, atrasados = 0;
  at.forEach(a => { const p = prazoInfo(a); if (p.cls === "late") atrasados++; else if (p.cls === "warn") alerta++; });
  return { ativos: at.length, alerta, atrasados };
}

// ------------------------------------------------------------------
//  barra superior
// ------------------------------------------------------------------
function setTop(titulo, voltar) {
  const r = resumoAgenda(), n = r.alerta + r.atrasados;
  $("#top").innerHTML = `
    ${voltar
      ? `<button class="tbtn" data-act="voltar" data-to="${voltar}" aria-label="Voltar">${IMG("icone_voltar", "‹")}</button>`
      : `<button class="tbtn menu-btn" data-act="menu" aria-label="Menu">${IMG("icone_menu", "☰")}</button>`}
    <h2>${esc(titulo)}</h2>
    <button class="tbtn" data-act="atualizar" aria-label="Atualizar">${IMG("icone_atualizar", "⟳")}</button>
    <button class="tbtn" data-act="alertas" aria-label="Alertas">${IMG("icone_notificacoes", "🔔")}${n ? `<span class="badge">${n}</span>` : ""}</button>
    <button class="tbtn" data-act="perfil" aria-label="Configurações">${IMG("icone_perfil", "👤")}</button>`;
}

// ------------------------------------------------------------------
//  INÍCIO
// ------------------------------------------------------------------
Views.home = () => {
  setTop("Início");
  const r = resumoAgenda();
  const card = (rota, icone, rot) =>
    `<div class="menu-card" data-go="#/${rota}">${svg(icone)}<div class="lbl"><span>${rot}</span>${IMG("icone_avancar", "›")}</div></div>`;
  $("#view").innerHTML = `
    <section class="hero">
      <img class="stripe" src="assets/icones/detalhe_faixa_amarela.png" alt="" onerror="this.style.display='none'">
      <div class="logo-circle"><img src="assets/logo_rs.png" alt="RS"></div>
      <img class="nome-img" src="assets/logo_nome.png" alt="Manutenção Automotiva RS">
    </section>
    <div class="cards">
      ${card("clientes", "clientes", "Clientes")}
      ${card("agenda", "agenda", "Agendamentos")}
      ${card("os", "os", "Ordens de Serviço")}
      ${card("orcamentos", "orcamento", "Orçamentos")}
      ${card("servicos", "servicos", "Serviços")}
      ${card("relatorios", "relatorio", "Relatórios")}
    </div>
    <div class="kpis">
      <div class="kpi" data-go="#/agenda?f=ativos"><b>${r.ativos}</b><span>Em andamento</span></div>
      <div class="kpi warn" data-go="#/agenda?f=alerta"><b>${r.alerta}</b><span>Vencem em breve</span></div>
      <div class="kpi late" data-go="#/agenda?f=atrasados"><b>${r.atrasados}</b><span>Atrasados</span></div>
    </div>
    <div class="strip">${IMG("detalhe_silhueta_carro")}${IMG("selo_qualidade_confianca_desempenho", window.CFG.OFICINA.frases.map(esc).join(` <span class="dot">•</span> `))}</div>`;
};

// ------------------------------------------------------------------
//  CLIENTES + VEÍCULOS
// ------------------------------------------------------------------
Views.clientes = id => (id ? clienteDetalhe(id) : listaClientes());

function listaClientes() {
  setTop("Clientes");
  $("#view").innerHTML = `
    <div class="search">${IMG("icone_buscar", "⌕")}<input id="busca" placeholder="Buscar nome, telefone ou placa" value="${esc(S.buscaCli)}" autocomplete="off"></div>
    <div id="lista"></div>
    <button class="fab" data-act="novoCliente" aria-label="Novo cliente">+</button>`;
  const desenhar = () => {
    const q = norm(S.buscaCli);
    const itens = API.db.Clientes.slice().sort(porNome).filter(c => {
      if (!q) return true;
      const placas = API.veiculosDe(c.id).map(v => v.placa + " " + v.modelo).join(" ");
      return norm(c.nome + " " + c.telefone + " " + placas).includes(q);
    });
    $("#lista").innerHTML = itens.length ? itens.map(c => {
      const vs = API.veiculosDe(c.id).map(v => [v.modelo, v.placa].filter(Boolean).join(" ")).join(" • ");
      return `<div class="list-item" data-go="#/clientes/${c.id}">
        <div class="avatar">${esc(iniciais(c.nome))}</div>
        <div class="grow"><div class="t">${esc(c.nome)}</div><div class="s">${esc(c.telefone || "sem telefone")}${vs ? " • " + esc(vs) : ""}</div></div>${seta()}</div>`;
    }).join("") : vazio(API.db.Clientes.length ? "Nenhum cliente encontrado." : "Nenhum cliente ainda.<br>Toque em + para cadastrar.");
  };
  $("#busca").oninput = e => { S.buscaCli = e.target.value; desenhar(); };
  desenhar();
}

function clienteDetalhe(id) {
  const c = API.cliente(id);
  if (!c) { go("#/clientes"); return; }
  setTop("Cliente", "#/clientes");
  const tel = digitos(c.telefone);
  const vs = API.veiculosDe(id);
  const oss = API.db.Ordens.filter(o => o.clienteId === id).sort((a, b) => String(b.entrada).localeCompare(String(a.entrada)));
  const orcs = API.db.Orcamentos.filter(o => o.clienteId === id).sort((a, b) => String(b.data).localeCompare(String(a.data)));
  $("#view").innerHTML = `
    <div class="card">
      <div class="row"><div class="avatar">${esc(iniciais(c.nome))}</div><div class="grow"><div class="t" style="font-weight:800;font-size:18px">${esc(c.nome)}</div>
        <div class="small muted">${esc(c.endereco || "Sem endereço")}</div></div></div>
      ${c.telefone ? `<p class="row" style="margin:12px 0 0"><a class="btn sm" href="tel:${tel}">Ligar ${esc(c.telefone)}</a><a class="btn sm" target="_blank" rel="noopener" href="https://wa.me/55${tel}">WhatsApp</a></p>` : ""}
      ${c.obs ? `<p class="small muted" style="margin-bottom:0">${esc(c.obs)}</p>` : ""}
      <div class="row" style="margin-top:12px"><button class="btn sm" data-act="editarCliente" data-id="${id}">Editar</button><button class="btn sm danger" data-act="excluirCliente" data-id="${id}">Excluir</button></div>
    </div>

    <div class="row" style="margin-bottom:12px">
      <button class="btn primary grow" data-go="#/os/new?cliente=${id}">Nova OS</button>
      <button class="btn grow" data-go="#/orcamentos/new?cliente=${id}">Orçamento</button>
      <button class="btn grow" data-act="agendarCliente" data-id="${id}">Agendar</button>
    </div>

    <div class="card"><h3>Veículos</h3>
      ${vs.length ? vs.map(v => `
        <div class="subcard"><div class="head"><span>${esc(nomeVeiculo(v) || "Veículo")}</span><span class="pill">${esc(v.placa || "sem placa")}</span></div>
          <div class="small muted">${[v.versao, v.transmissao, v.cor, num(v.km) ? PDF.kmTxt(v.km) : ""].filter(Boolean).map(esc).join(" • ")}</div>
          ${v.obs ? `<div class="small" style="margin-top:4px">${esc(v.obs)}</div>` : ""}
          <div class="row" style="margin-top:8px"><button class="btn sm" data-act="editarVeiculo" data-id="${v.id}">Editar</button><button class="btn sm danger" data-act="excluirVeiculo" data-id="${v.id}">Excluir</button></div>
        </div>`).join("") : `<p class="muted small">Nenhum veículo cadastrado.</p>`}
      <button class="btn block" data-act="novoVeiculo" data-id="${id}">+ Adicionar veículo</button>
    </div>

    <div class="card"><h3>Histórico</h3>
      ${oss.map(o => `<div class="list-item" data-go="#/os/${o.id}"><div class="grow"><div class="t">${esc(o.numero)} <span class="pill ${statusCls(o.status)}">${esc(o.status)}</span></div>
        <div class="s">${fmtData(o.entrada)} • ${esc(nomeVeiculo(API.veiculo(o.veiculoId)))} • ${brl(o.total)}</div></div>${seta()}</div>`).join("")}
      ${orcs.map(o => `<div class="list-item" data-go="#/orcamentos/${o.id}"><div class="grow"><div class="t">${esc(o.numero)} <span class="pill">${esc(o.status)}</span></div>
        <div class="s">Orçamento • ${fmtData(o.data)} • ${brl(o.total)}</div></div>${seta()}</div>`).join("")}
      ${!oss.length && !orcs.length ? `<p class="muted small" style="margin:0">Sem ordens de serviço ou orçamentos ainda.</p>` : ""}
    </div>`;
}

function modalCliente(c, depois, atalhos) {
  const novo = !c; c = c || {};
  openModal({
    title: novo ? "Novo cliente" : "Editar cliente",
    body:
      campo("Nome", "nome", c.nome) +
      campo("Telefone / WhatsApp", "telefone", c.telefone, { type: "tel", inputmode: "tel" }) +
      campo("Endereço", "endereco", c.endereco) +
      campo("Observações", "obs", c.obs, { type: "textarea", rows: 2 }) +
      (novo ? `<h3 style="margin-top:14px">Veículo (opcional)</h3>
        <div class="grid2">${campo("Marca", "v_marca")}${campo("Modelo", "v_modelo")}</div>
        <div class="grid3">${campo("Cor", "v_cor")}${campo("Ano", "v_ano", "", { inputmode: "numeric" })}${campo("Placa", "v_placa")}</div>
        <div class="grid2">${campo("Versão / motor", "v_versao", "", { ph: "Ex.: 1.6" })}${campo("KM atual", "v_km", "", { inputmode: "numeric" })}</div>
        ${campo("Transmissão", "v_transmissao", "", { ph: "Ex.: Câmbio automático de 4 marchas" })}` : ""),
    buttons: [
      { label: "Cancelar" },
      { label: "Salvar", cls: "primary", onClick: box => salvarCli(box, null) },
      ...(novo && atalhos ? [
        { label: "Salvar e criar OS", onClick: box => salvarCli(box, "os") },
        { label: "Salvar e criar orçamento", onClick: box => salvarCli(box, "orcamentos") }
      ] : [])
    ]
  });

  async function salvarCli(box, destino) {
    const f = coletar(box);
    if (!f.nome.trim()) { toast("Informe o nome do cliente", "err"); return false; }
    busy(true, "Salvando…");
    try {
      const salvo = await API.salvar("Clientes", { ...c, nome: f.nome.trim(), telefone: f.telefone.trim(), endereco: f.endereco.trim(), obs: f.obs.trim() });
      let vei = null;
      if (novo && (f.v_modelo.trim() || f.v_placa.trim())) {
        vei = await API.salvar("Veiculos", { clienteId: salvo.id, marca: f.v_marca.trim(), modelo: f.v_modelo.trim(), cor: f.v_cor.trim(), ano: f.v_ano.trim(), placa: f.v_placa.trim().toUpperCase(), km: f.v_km.trim(), versao: f.v_versao.trim(), transmissao: f.v_transmissao.trim(), obs: "" });
      }
      toast("Cliente salvo", "ok");
      if (destino) { go(`#/${destino}/new?cliente=${salvo.id}${vei ? "&veiculo=" + vei.id : ""}`); return; }
      if (depois) depois(salvo); else render();
    } catch (e) { toast(e.message, "err"); return false; } finally { busy(false); }
  }
}

function modalVeiculo(clienteId, v, depois, atalhos) {
  const novo = !v; v = v || {};
  openModal({
    title: novo ? "Novo veículo" : "Editar veículo",
    body:
      `<div class="grid2">${campo("Marca", "marca", v.marca)}${campo("Modelo", "modelo", v.modelo)}</div>
       <div class="grid3">${campo("Cor", "cor", v.cor)}${campo("Ano", "ano", v.ano, { inputmode: "numeric" })}${campo("Placa", "placa", v.placa)}</div>
       <div class="grid2">${campo("Versão / motor", "versao", v.versao, { ph: "Ex.: 1.6" })}${campo("KM atual", "km", v.km, { inputmode: "numeric" })}</div>
       ${campo("Transmissão", "transmissao", v.transmissao, { ph: "Ex.: Câmbio automático de 4 marchas (modelo A4CF1)" })}
       ${campo("Observação (ex.: câmbio automático 4 marchas)", "obs", v.obs, { type: "textarea", rows: 2 })}`,
    buttons: [
      { label: "Cancelar" },
      { label: "Salvar", cls: "primary", onClick: box => salvarVei(box, null) },
      ...(novo && atalhos ? [
        { label: "Salvar e criar OS", onClick: box => salvarVei(box, "os") },
        { label: "Salvar e criar orçamento", onClick: box => salvarVei(box, "orcamentos") }
      ] : [])
    ]
  });

  async function salvarVei(box, destino) {
    const f = coletar(box);
    if (!f.modelo.trim() && !f.placa.trim()) { toast("Informe ao menos o modelo ou a placa", "err"); return false; }
    busy(true, "Salvando…");
    try {
      const salvo = await API.salvar("Veiculos", { ...v, clienteId, marca: f.marca.trim(), modelo: f.modelo.trim(), cor: f.cor.trim(), ano: f.ano.trim(), placa: f.placa.trim().toUpperCase(), km: f.km.trim(), versao: f.versao.trim(), transmissao: f.transmissao.trim(), obs: f.obs.trim() });
      toast("Veículo salvo", "ok");
      if (destino) { go(`#/${destino}/new?cliente=${clienteId}&veiculo=${salvo.id}`); return; }
      if (depois) depois(salvo); else render();
    } catch (e) { toast(e.message, "err"); return false; } finally { busy(false); }
  }
}

A.novoCliente = () => modalCliente(null, c => go("#/clientes/" + c.id), true);
A.editarCliente = el => modalCliente(API.cliente(el.dataset.id));
A.novoVeiculo = el => modalVeiculo(el.dataset.id, null, null, true);
A.editarVeiculo = el => { const v = API.veiculo(el.dataset.id); modalVeiculo(v.clienteId, v); };
A.agendarCliente = el => modalAgenda({ clienteId: el.dataset.id });
A.excluirVeiculo = async el => {
  const v = API.veiculo(el.dataset.id);
  if (API.db.Ordens.some(o => o.veiculoId === v.id) || API.db.Orcamentos.some(o => o.veiculoId === v.id)) { toast("Este veículo tem OS ou orçamentos vinculados.", "err"); return; }
  if (!(await confirmar(`Excluir o veículo ${nomeVeiculoPlaca(v)}?`, "Excluir"))) return;
  busy(true, "Excluindo…");
  try { await API.remover("Veiculos", v.id); toast("Veículo excluído", "ok"); render(); } catch (e) { toast(e.message, "err"); } finally { busy(false); }
};
A.excluirCliente = async el => {
  const c = API.cliente(el.dataset.id);
  const tem = API.db.Ordens.some(o => o.clienteId === c.id) || API.db.Orcamentos.some(o => o.clienteId === c.id) || API.db.Agenda.some(o => o.clienteId === c.id);
  if (tem) { toast("Este cliente tem OS, orçamentos ou agendamentos vinculados.", "err"); return; }
  if (!(await confirmar(`Excluir o cliente ${c.nome} e seus veículos?`, "Excluir"))) return;
  busy(true, "Excluindo…");
  try {
    for (const v of API.veiculosDe(c.id)) await API.remover("Veiculos", v.id);
    await API.remover("Clientes", c.id);
    toast("Cliente excluído", "ok"); go("#/clientes");
  } catch (e) { toast(e.message, "err"); } finally { busy(false); }
};

// ------------------------------------------------------------------
//  ORDENS DE SERVIÇO  (gera a nota em PDF)
// ------------------------------------------------------------------
Views.os = (id, q) => (id ? osForm(id === "new" ? null : id, q) : listaOs());

function listaOs() {
  setTop("Ordens de Serviço");
  $("#view").innerHTML = `
    <div class="search">${IMG("icone_buscar", "⌕")}<input id="busca" placeholder="Buscar nº, cliente ou placa" value="${esc(S.buscaOs)}" autocomplete="off"></div>
    ${chips([["todas", "Todas"], ...STATUS_OS.map(s => [s, s])], S.filtroOs, "setFiltroOs")}
    <div id="lista"></div>
    <button class="fab" data-go="#/os/new" aria-label="Nova OS">+</button>`;
  const desenhar = () => {
    const q = norm(S.buscaOs);
    const itens = API.db.Ordens.slice().sort((a, b) => String(b.numero).localeCompare(String(a.numero))).filter(o => {
      if (S.filtroOs !== "todas" && o.status !== S.filtroOs) return false;
      if (!q) return true;
      const c = API.cliente(o.clienteId), v = API.veiculo(o.veiculoId);
      return norm([o.numero, c && c.nome, v && v.placa, v && v.modelo].join(" ")).includes(q);
    });
    $("#lista").innerHTML = itens.length ? itens.map(o => {
      const c = API.cliente(o.clienteId), v = API.veiculo(o.veiculoId);
      return `<div class="list-item" data-go="#/os/${o.id}"><div class="grow">
        <div class="t">${esc(o.numero)} • ${esc(c ? c.nome : "?")}</div>
        <div class="s">${esc(nomeVeiculoPlaca(v))} • ${fmtData(o.entrada)} • ${brl(o.total)}</div>
        <select class="st-sel ${statusCls(o.status)}" data-chg="osStatus" data-id="${o.id}" aria-label="Situação da OS">${STATUS_OS.map(s => `<option ${s === o.status ? "selected" : ""}>${s}</option>`).join("")}</select></div>${seta()}</div>`;
    }).join("") : vazio("Nenhuma ordem de serviço.");
  };
  $("#busca").oninput = e => { S.buscaOs = e.target.value; desenhar(); };
  desenhar();
}
A.osStatus = async el => {
  const o = API.porId("Ordens", el.dataset.id);
  if (!o || o.status === el.value) return;
  busy(true, "Atualizando…");
  try {
    await API.salvar("Ordens", { ...o, status: el.value });
    // mantém o agendamento ligado a essa OS em sincronia
    const mapa = { "Em execução": "Em execução", "Concluída": "Pronto", "Entregue": "Entregue" };
    const ag = API.db.Agenda.find(a => a.osId === o.id);
    if (ag && mapa[el.value] && ag.status !== mapa[el.value]) await API.salvar("Agenda", { ...ag, status: mapa[el.value] });
    toast("Situação: " + el.value, "ok");
    render();
  } catch (e) { toast(e.message, "err"); render(); } finally { busy(false); }
};
A.setFiltroOs = el => { S.filtroOs = el.dataset.v; render(); };

function osForm(id, q) {
  let base = null;
  if (id) {
    base = API.porId("Ordens", id);
    if (!base) { go("#/os"); return; }
    base = clone(base);
  }
  S.form = base || {
    id: "", numero: API.proximoNumero("Ordens", "OS"), clienteId: (q && q.get("cliente")) || "", veiculoId: (q && q.get("veiculo")) || "",
    entrada: hoje(), execIni: "", execFim: "", km: "", queixa: "", servicos: [], pecas: [], proxTroca: "",
    maoObra: "", descPct: "", pecasValor: "", total: 0, status: "Aberta", criado: ""
  };
  const f = S.form;
  if (!f.servicos) f.servicos = []; if (!f.pecas) f.pecas = [];
  if (f.clienteId && !f.veiculoId) {
    const vs = API.veiculosDe(f.clienteId);
    if (vs.length === 1) f.veiculoId = vs[0].id;
  }
  if (!id && f.veiculoId && !f.km) f.km = (API.veiculo(f.veiculoId) || {}).km || "";
  S.redraw = () => { const y = window.scrollY; desenharOs(); window.scrollTo(0, y); };
  S.calc = () => {
    const mo = num(f.maoObra), p = num(f.descPct);
    f.total = arred(mo * (1 - p / 100) + num(f.pecasValor));
    const el = $("#tot"); if (el) el.textContent = brl(f.total);
  };
  S.calc();
  desenharOs();
}

function desenharOs() {
  (S.form.pecas || []).forEach(p => { if (String(p.origem || "").startsWith("Oficina")) p.origem = "Oficina"; });
  const f = S.form;
  setTop(f.numero, "#/os");
  const catalogo = API.db.Servicos.slice().sort(porNome);
  const v = API.veiculo(f.veiculoId);
  $("#view").innerHTML = `
    <div class="card">${tit("car", "Identificação do veículo")}
      <div class="grid2">
        ${campo("Nº da ordem", "", f.numero, { k: "numero" })}
        ${seletor("Situação", "", f.status, STATUS_OS, { k: "status" })}
      </div>
      <label class="f"><span>Cliente</span><select data-k="clienteId" data-on="osCliente">${optsClientes(f.clienteId)}</select></label>
      <button type="button" class="btn sm" data-act="osNovoCliente" style="margin:-4px 0 12px">+ Novo cliente</button>
      <label class="f"><span>Veículo</span><select data-k="veiculoId" data-on="osVeiculo">${optsVeiculos(f.clienteId, f.veiculoId)}</select></label>
      ${v ? `<div class="small muted" style="margin:-4px 0 10px">${[PDF.veiculoLinha(v), v.transmissao, v.cor].filter(Boolean).map(esc).join(" • ")}</div>` : ""}
      <div class="row" style="margin:-2px 0 12px">
        ${f.clienteId ? `<button type="button" class="btn sm" data-act="osNovoVeiculo">+ Novo veículo</button>` : ""}
        ${v ? `<button type="button" class="btn sm" data-act="osEditarVeiculo">Editar veículo</button>` : ""}
      </div>
      <div class="grid2">
        ${campo("Data de entrada do veículo", "", f.entrada, { type: "date", k: "entrada" })}
        ${campo("Quilometragem", "", f.km, { k: "km", inputmode: "numeric" })}
      </div>
      <div class="grid2">
        ${campo("Início da execução", "", f.execIni, { type: "date", k: "execIni" })}
        ${campo("Fim da execução", "", f.execFim, { type: "date", k: "execFim" })}
      </div>
    </div>

    <div class="card">${tit("lupa", "Diagnóstico e queixa principal")}
      ${campo("Relato do cliente", "", f.queixa, { type: "textarea", k: "queixa", rows: 3, ph: "O que o cliente relatou" })}
      ${campo("Diagnóstico técnico (opcional)", "", f.diagnostico, { type: "textarea", k: "diagnostico", rows: 3, ph: "O que a oficina constatou" })}
    </div>

    <div class="card">${tit("gear", "Serviços executados")}
      ${f.servicos.map((s, i) => `
        <div class="subcard"><div class="head"><span>Serviço ${i + 1}</span><button type="button" class="btn sm danger" data-act="delItem" data-lista="servicos" data-i="${i}">Remover</button></div>
          ${campo("Título", "", s.titulo, { k: `servicos.${i}.titulo`, ph: "Ex.: Substituição do retentor traseiro do virabrequim" })}
          ${seletor("Tipo de intervenção", "", s.tipo, TIPOS_INT, { k: `servicos.${i}.tipo` })}
          ${campo("Descrição do que foi feito (uma linha por item)", "", s.descricao, { type: "textarea", k: `servicos.${i}.descricao`, rows: 4 })}
        </div>`).join("")}
      <div class="row">
        <button type="button" class="btn grow" data-act="addItem" data-lista="servicos">+ Serviço</button>
        ${catalogo.length ? `<select class="inp grow" data-chg="addCatalogo"><option value="">+ Do catálogo…</option>${catalogo.map(s => `<option value="${s.id}">${esc(s.nome)}</option>`).join("")}</select>` : ""}
      </div>
    </div>

    <div class="card">${tit("info", "Próxima revisão recomendada (opcional)")}
      ${campo("Recomendação (deixe em branco para não aparecer no PDF)", "", f.proxTroca, { type: "textarea", k: "proxTroca", rows: 2, ph: "Ex.: Revisão aos 60.000 km ou em 6 meses" })}
    </div>

    <div class="card">${tit("box", "Peças e insumos utilizados")}
      ${f.pecas.map((p, i) => `
        <div class="subcard"><div class="head"><span>Item ${i + 1}</span><button type="button" class="btn sm danger" data-act="delItem" data-lista="pecas" data-i="${i}">Remover</button></div>
          ${campo("Descrição", "", p.descricao, { k: `pecas.${i}.descricao`, ph: "Ex.: 01 Filtro de óleo — marca WEGA, código WFC-988" })}
          <div class="grid2">
            ${seletor("Origem", "", p.origem, ORIGENS, { k: `pecas.${i}.origem` })}
            ${campo("Fornecedor / loja (opcional)", "", p.fornecedor, { k: `pecas.${i}.fornecedor`, ph: "Ex.: PR Pit Stop" })}
          </div>
        </div>`).join("")}
      <button type="button" class="btn block" data-act="addItem" data-lista="pecas">+ Peça / insumo</button>
    </div>

    <div class="card">${tit("dollar", "Resumo financeiro e fechamento")}
      <div class="grid2">
        ${campo("Mão de obra R$", "", f.maoObra, { k: "maoObra", inputmode: "decimal", extra: 'data-calc="1"' })}
        ${campo("Desconto %", "", f.descPct, { k: "descPct", inputmode: "decimal", extra: 'data-calc="1"' })}
      </div>
      ${campo("Valor das peças R$", "", f.pecasValor, { k: "pecasValor", inputmode: "decimal", extra: 'data-calc="1"' })}
      <div class="total"><span>Valor final a pagar</span><b id="tot">${brl(f.total)}</b></div>
    </div>

    <div class="stickybar">
      <button class="btn primary" data-act="salvarOs">Salvar</button>
      <button class="btn" data-act="pdfOs">${PDF.atual("Ordens", f) ? "Ver PDF da nota" : "Gerar PDF da nota"}</button>
      <button class="btn" data-act="relOs">Relatório com fotos</button>
      <button class="btn" data-act="agendarOs">Agendar</button>
      ${f.id ? `<button class="btn danger" data-act="excluirOs">Excluir</button>` : ""}
    </div>`;
}

A.osEditarVeiculo = () => { const v = API.veiculo(S.form.veiculoId); if (v) modalVeiculo(v.clienteId, v, () => S.redraw()); };
A.osCliente = () => { S.form.veiculoId = ""; const vs = API.veiculosDe(S.form.clienteId); if (vs.length === 1) { S.form.veiculoId = vs[0].id; S.form.km = vs[0].km || S.form.km; } S.redraw(); };
A.osVeiculo = () => { const v = API.veiculo(S.form.veiculoId); if (v && v.km && !num(S.form.km)) S.form.km = v.km; S.redraw(); };
A.osNovoCliente = () => modalCliente(null, c => { S.form.clienteId = c.id; A.osCliente(); });
A.osNovoVeiculo = () => modalVeiculo(S.form.clienteId, null, v => { S.form.veiculoId = v.id; S.form.km = v.km || S.form.km; S.redraw(); });
A.addItem = el => {
  const l = el.dataset.lista;
  S.form[l].push(l === "servicos" ? { titulo: "", tipo: "Corretiva", descricao: "" } : { descricao: "", origem: ORIGENS[0], fornecedor: "" });
  S.redraw();
};
A.delItem = el => { S.form[el.dataset.lista].splice(+el.dataset.i, 1); S.redraw(); };
A.addCatalogo = el => {
  const s = API.porId("Servicos", el.value); if (!s) return;
  S.form.servicos.push({ titulo: s.nome, tipo: s.tipo || "Corretiva", descricao: s.descricao || "" });
  if (!num(S.form.maoObra) && num(s.valor)) S.form.maoObra = String(num(s.valor));
  else if (num(s.valor)) S.form.maoObra = String(num(S.form.maoObra) + num(s.valor));
  S.calc(); S.redraw();
};

async function salvarOsForm() {
  const f = S.form;
  if (!f.clienteId) { toast("Escolha o cliente", "err"); return null; }
  if (!f.veiculoId) { toast("Escolha o veículo", "err"); return null; }
  S.calc();
  busy(true, "Salvando…");
  try {
    const salvo = await API.salvar("Ordens", { ...f });
    f.id = salvo.id; f.criado = salvo.criado;
    const v = API.veiculo(f.veiculoId);
    if (v && num(f.km) > num(v.km)) await API.salvar("Veiculos", { ...v, km: String(f.km) });   // KM atualiza a cada entrada
    history.replaceState(null, "", "#/os/" + salvo.id);
    return salvo;
  } catch (e) { toast(e.message, "err"); return null; } finally { busy(false); }
}
A.salvarOs = async () => { if (await salvarOsForm()) { toast("OS salva", "ok"); S.redraw(); } };
A.pdfOs = async () => {
  const os = await salvarOsForm(); if (!os) return;
  try { await PDF.abrir("Ordens", os.id); } catch (e) { toast(e.message, "err"); }
  const r = API.porId("Ordens", os.id); if (r) { S.form.pdfId = r.pdfId; S.form.pdfHash = r.pdfHash; }
  S.redraw();
};
A.relOs = async () => { const os = await salvarOsForm(); if (os) go("#/relatorios/new?os=" + os.id); };
A.agendarOs = async () => {
  const os = await salvarOsForm(); if (!os) return;
  const existente = API.db.Agenda.find(a => a.osId === os.id);
  modalAgenda(existente ? existente : {
    clienteId: os.clienteId, veiculoId: os.veiculoId, osId: os.id,
    servico: (os.servicos && os.servicos[0] && os.servicos[0].titulo) || os.queixa || "",
    entrada: os.entrada || hoje(), prazo: os.execFim || addDias(os.entrada || hoje(), 3)
  });
};
A.excluirOs = async () => {
  const f = S.form;
  const rels = API.db.Relatorios.filter(r => r.osId === f.id), ags = API.db.Agenda.filter(a => a.osId === f.id);
  const extra = rels.length || ags.length ? ` Também serão excluídos ${rels.length} relatório(s) e ${ags.length} agendamento(s) ligados a ela.` : "";
  if (!(await confirmar(`Excluir a ${f.numero}?${extra}`, "Excluir"))) return;
  busy(true, "Excluindo…");
  try {
    for (const r of rels) await API.remover("Relatorios", r.id);
    for (const a of ags) await API.remover("Agenda", a.id);
    await API.remover("Ordens", f.id);
    toast("OS excluída", "ok"); go("#/os");
  } catch (e) { toast(e.message, "err"); } finally { busy(false); }
};

// ------------------------------------------------------------------
//  ORÇAMENTOS
// ------------------------------------------------------------------
Views.orcamentos = (id, q) => (id ? orcForm(id === "new" ? null : id, q) : listaOrc());

function listaOrc() {
  setTop("Orçamentos");
  $("#view").innerHTML = `
    <div class="search">${IMG("icone_buscar", "⌕")}<input id="busca" placeholder="Buscar nº ou cliente" value="${esc(S.buscaOrc)}" autocomplete="off"></div>
    <div id="lista"></div>
    <button class="fab" data-go="#/orcamentos/new" aria-label="Novo orçamento">+</button>`;
  const desenhar = () => {
    const q = norm(S.buscaOrc);
    const itens = API.db.Orcamentos.slice().sort((a, b) => String(b.numero).localeCompare(String(a.numero))).filter(o => {
      if (!q) return true;
      const c = API.cliente(o.clienteId);
      return norm(o.numero + " " + (c ? c.nome : "")).includes(q);
    });
    $("#lista").innerHTML = itens.length ? itens.map(o => {
      const c = API.cliente(o.clienteId), v = API.veiculo(o.veiculoId);
      return `<div class="list-item" data-go="#/orcamentos/${o.id}"><div class="grow">
        <div class="t">${esc(o.numero)} • ${esc(c ? c.nome : "?")} <span class="pill ${o.status === "Aprovado" ? "ok" : o.status === "Recusado" ? "late" : ""}">${esc(o.status)}</span></div>
        <div class="s">${esc(nomeVeiculoPlaca(v))} • ${fmtData(o.data)} • ${brl(o.total)}</div></div>${seta()}</div>`;
    }).join("") : vazio("Nenhum orçamento ainda.");
  };
  $("#busca").oninput = e => { S.buscaOrc = e.target.value; desenhar(); };
  desenhar();
}

function orcForm(id, q) {
  let base = null;
  if (id) { base = API.porId("Orcamentos", id); if (!base) { go("#/orcamentos"); return; } base = clone(base); }
  S.form = base || {
    id: "", numero: API.proximoNumero("Orcamentos", "ORC"), clienteId: (q && q.get("cliente")) || "", veiculoId: (q && q.get("veiculo")) || "",
    data: hoje(), validade: addDias(hoje(), 15), itens: [], obs: "", descPct: "", total: 0, status: "Pendente", criado: ""
  };
  const f = S.form;
  if (!f.itens) f.itens = [];
  if (f.clienteId && !f.veiculoId) { const vs = API.veiculosDe(f.clienteId); if (vs.length === 1) f.veiculoId = vs[0].id; }
  S.redraw = () => { const y = window.scrollY; desenharOrc(); window.scrollTo(0, y); };
  S.calc = () => {
    let bruto = 0;
    f.itens.forEach((it, i) => { const s = (num(it.qtd) || 1) * num(it.valor); bruto += s; const el = $("#sub" + i); if (el) el.textContent = brl(s); });
    f.total = arred(bruto * (1 - num(f.descPct) / 100));
    const el = $("#tot"); if (el) el.textContent = brl(f.total);
  };
  S.calc();
  desenharOrc();
}

function desenharOrc() {
  const f = S.form;
  setTop(f.numero, "#/orcamentos");
  const catalogo = API.db.Servicos.slice().sort(porNome);
  $("#view").innerHTML = `
    <div class="card">${tit("car", "Dados do orçamento")}
      <div class="grid2">${campo("Número", "", f.numero, { k: "numero" })}${seletor("Situação", "", f.status, ["Pendente", "Aprovado", "Recusado"], { k: "status" })}</div>
      <label class="f"><span>Cliente</span><select data-k="clienteId" data-on="orcCliente">${optsClientes(f.clienteId)}</select></label>
      <button type="button" class="btn sm" data-act="orcNovoCliente" style="margin:-4px 0 12px">+ Novo cliente</button>
      <label class="f"><span>Veículo</span><select data-k="veiculoId">${optsVeiculos(f.clienteId, f.veiculoId)}</select></label>
      ${f.clienteId ? `<button type="button" class="btn sm" data-act="orcNovoVeiculo" style="margin:-4px 0 12px">+ Novo veículo</button>` : ""}
      <div class="grid2">${campo("Data", "", f.data, { type: "date", k: "data" })}${campo("Válido até", "", f.validade, { type: "date", k: "validade" })}</div>
    </div>

    <div class="card">${tit("gear", "Itens do orçamento")}
      ${f.itens.map((it, i) => `
        <div class="subcard"><div class="head"><span>Item ${i + 1}</span><button type="button" class="btn sm danger" data-act="delOrcItem" data-i="${i}">Remover</button></div>
          ${campo("Descrição", "", it.descricao, { k: `itens.${i}.descricao`, ph: "Ex.: Troca do retentor traseiro do virabrequim" })}
          <div class="grid3">
            ${seletor("Tipo", "", it.tipo, ["Serviço", "Peça"], { k: `itens.${i}.tipo` })}
            ${campo("Qtd", "", it.qtd, { k: `itens.${i}.qtd`, inputmode: "decimal", extra: 'data-calc="1"' })}
            ${campo("Valor unit. R$", "", it.valor, { k: `itens.${i}.valor`, inputmode: "decimal", extra: 'data-calc="1"' })}
          </div>
          <div class="small muted">Subtotal: <b id="sub${i}"></b></div>
        </div>`).join("")}
      <div class="row">
        <button type="button" class="btn grow" data-act="addOrcItem">+ Item</button>
        ${catalogo.length ? `<select class="inp grow" data-chg="addOrcCatalogo"><option value="">+ Do catálogo…</option>${catalogo.map(s => `<option value="${s.id}">${esc(s.nome)}</option>`).join("")}</select>` : ""}
      </div>
      <div class="grid2" style="margin-top:12px">${campo("Desconto %", "", f.descPct, { k: "descPct", inputmode: "decimal", extra: 'data-calc="1"' })}<div></div></div>
      ${campo("Observações", "", f.obs, { type: "textarea", k: "obs", rows: 3 })}
      <div class="total"><span>Total</span><b id="tot">${brl(f.total)}</b></div>
    </div>

    <div class="stickybar">
      <button class="btn primary" data-act="salvarOrc">Salvar</button>
      <button class="btn" data-act="pdfOrc">${PDF.atual("Orcamentos", f) ? "Ver PDF do orçamento" : "Gerar PDF do orçamento"}</button>
      <button class="btn" data-act="orcParaOs">Virar OS</button>
      ${f.id ? `<button class="btn danger" data-act="excluirOrc">Excluir</button>` : ""}
    </div>`;
  S.calc();
}

A.orcCliente = () => { S.form.veiculoId = ""; const vs = API.veiculosDe(S.form.clienteId); if (vs.length === 1) S.form.veiculoId = vs[0].id; S.redraw(); };
A.orcNovoCliente = () => modalCliente(null, c => { S.form.clienteId = c.id; A.orcCliente(); });
A.orcNovoVeiculo = () => modalVeiculo(S.form.clienteId, null, v => { S.form.veiculoId = v.id; S.redraw(); });
A.addOrcItem = () => { S.form.itens.push({ descricao: "", tipo: "Serviço", qtd: "1", valor: "" }); S.redraw(); };
A.delOrcItem = el => { S.form.itens.splice(+el.dataset.i, 1); S.redraw(); };
A.addOrcCatalogo = el => {
  const s = API.porId("Servicos", el.value); if (!s) return;
  S.form.itens.push({ descricao: s.nome, tipo: "Serviço", qtd: "1", valor: s.valor || "" });
  S.redraw();
};

async function salvarOrcForm() {
  const f = S.form;
  if (!f.clienteId) { toast("Escolha o cliente", "err"); return null; }
  if (!f.itens.length) { toast("Adicione ao menos um item", "err"); return null; }
  S.calc();
  busy(true, "Salvando…");
  try {
    const salvo = await API.salvar("Orcamentos", { ...f });
    f.id = salvo.id; f.criado = salvo.criado;
    history.replaceState(null, "", "#/orcamentos/" + salvo.id);
    return salvo;
  } catch (e) { toast(e.message, "err"); return null; } finally { busy(false); }
}
A.salvarOrc = async () => { if (await salvarOrcForm()) { toast("Orçamento salvo", "ok"); S.redraw(); } };
A.pdfOrc = async () => {
  const o = await salvarOrcForm(); if (!o) return;
  try { await PDF.abrir("Orcamentos", o.id); } catch (e) { toast(e.message, "err"); }
  const r = API.porId("Orcamentos", o.id); if (r) { S.form.pdfId = r.pdfId; S.form.pdfHash = r.pdfHash; }
  S.redraw();
};
A.orcParaOs = async () => {
  const o = await salvarOrcForm(); if (!o) return;
  if (!o.veiculoId) { toast("Escolha o veículo para virar OS", "err"); return; }
  if (!(await confirmar("Criar uma ordem de serviço a partir deste orçamento?", "Criar OS"))) return;
  const servs = o.itens.filter(i => i.tipo !== "Peça"), pecas = o.itens.filter(i => i.tipo === "Peça");
  const soma = l => l.reduce((t, i) => t + (num(i.qtd) || 1) * num(i.valor), 0);
  const mo = soma(servs), pv = soma(pecas), T = mo + pv, d = num(o.descPct);
  const alvo = T * (1 - d / 100);
  const pct = mo > 0 ? clamp(arred(((mo + pv - alvo) / mo) * 100), 0, 100) : 0;   // mantém o valor final do orçamento
  const vei = API.veiculo(o.veiculoId) || {};
  busy(true, "Criando OS…");
  try {
    const os = await API.salvar("Ordens", {
      numero: API.proximoNumero("Ordens", "OS"), clienteId: o.clienteId, veiculoId: o.veiculoId, entrada: hoje(), execIni: "", execFim: "",
      km: vei.km || "", queixa: "", servicos: servs.map(i => ({ titulo: i.descricao, tipo: "Corretiva", descricao: "" })),
      pecas: pecas.map(i => ({ descricao: ((num(i.qtd) || 1) > 1 ? i.qtd + "x " : "") + i.descricao, origem: "Oficina" })),
      proxTroca: "", maoObra: String(arred(mo)), descPct: pct ? String(pct) : "", pecasValor: String(arred(pv)),
      total: arred(alvo), status: "Aberta"
    });
    await API.salvar("Orcamentos", { ...o, status: "Aprovado" });
    toast("OS criada a partir do orçamento", "ok");
    go("#/os/" + os.id);
  } catch (e) { toast(e.message, "err"); } finally { busy(false); }
};
A.excluirOrc = async () => {
  if (!(await confirmar(`Excluir o orçamento ${S.form.numero}?`, "Excluir"))) return;
  busy(true, "Excluindo…");
  try { await API.remover("Orcamentos", S.form.id); toast("Orçamento excluído", "ok"); go("#/orcamentos"); }
  catch (e) { toast(e.message, "err"); } finally { busy(false); }
};

// ------------------------------------------------------------------
//  AGENDAMENTOS (prazo + indicador)
// ------------------------------------------------------------------
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const DIAS_SEM = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const agNoDia = (a, dia) => { const ini = a.entrada || a.prazo || ""; const fim = a.prazo || a.entrada || ""; return !!ini && ini <= dia && dia <= fim; };

function cartaoAg(a, dia) {
  const p = prazoInfo(a), c = API.cliente(a.clienteId), v = API.veiculo(a.veiculoId);
  const icone = p.cls === "late" ? IMG("icone_alerta", "⚠") : p.cls === "done" ? IMG("icone_status_ok", "✓") : "";
  const marca = dia ? (a.prazo === dia ? `<span class="pill late">Entrega neste dia</span> ` : a.entrada === dia ? `<span class="pill">Entrada neste dia</span> ` : "") : "";
  return `<div class="ag ${p.cls}">
    <div class="row between"><div class="grow"><div style="font-weight:700">${esc(nomeVeiculoPlaca(v) || "Veículo")}</div><div class="small muted">${esc(c ? c.nome : "")}</div></div>
      <span class="pill ${p.cls === "done" ? "ok" : p.cls}">${icone} ${esc(p.label)}</span></div>
    ${marca}${a.servico ? `<div class="small" style="margin-top:6px">${esc(a.servico)}</div>` : ""}
    <div class="bar"><i style="width:${p.pct}%"></i></div>
    <div class="row between small muted"><span>${IMG("icone_calendario_resumido", "📅")} Entrada ${fmtData(a.entrada)}</span><span>Prazo ${fmtData(a.prazo)}</span></div>
    <div class="row" style="margin-top:10px">
      <select data-chg="agStatus" data-id="${a.id}">${STATUS_AG.map(s => `<option ${s === a.status ? "selected" : ""}>${s}</option>`).join("")}</select>
      <button class="btn sm" data-act="editarAg" data-id="${a.id}">Editar</button>
      ${a.osId ? `<button class="btn sm" data-go="#/os/${a.osId}">Ver OS</button>` : ""}
    </div></div>`;
}

Views.agenda = (id, q) => {
  if (q && q.get("f")) { S.filtroAg = q.get("f"); S.agView = "lista"; history.replaceState(null, "", "#/agenda"); }
  setTop("Agendamentos");
  const abas = chips([["cal", "Calendário"], ["lista", "Lista"]], S.agView, "setAgView");
  if (S.agView === "cal") { desenharCalendario(abas); return; }

  const r = resumoAgenda();
  const filtros = [["ativos", `Em andamento (${r.ativos})`], ["alerta", `Vencem em breve (${r.alerta})`], ["atrasados", `Atrasados (${r.atrasados})`], ["final", "Finalizados"], ["todos", "Todos"]];
  $("#view").innerHTML = `${abas}${chips(filtros, S.filtroAg, "setFiltroAg")}<div id="lista"></div><button class="fab" data-act="novoAgendamento" aria-label="Novo agendamento">+</button>`;

  let itens = API.db.Agenda.slice();
  if (S.filtroAg === "ativos") itens = itens.filter(agendaAtiva);
  else if (S.filtroAg === "alerta") itens = itens.filter(a => agendaAtiva(a) && prazoInfo(a).cls === "warn");
  else if (S.filtroAg === "atrasados") itens = itens.filter(a => agendaAtiva(a) && prazoInfo(a).cls === "late");
  else if (S.filtroAg === "final") itens = itens.filter(a => !agendaAtiva(a));
  itens.sort((a, b) => S.filtroAg === "final" ? String(b.prazo).localeCompare(String(a.prazo)) : String(a.prazo).localeCompare(String(b.prazo)));

  $("#lista").innerHTML = itens.length ? itens.map(a => cartaoAg(a)).join("") : vazio("Nada por aqui.<br>Toque em + para agendar um cliente.");
};

function desenharCalendario(abas) {
  const hj = hoje();
  if (!S.calMes) S.calMes = hj.slice(0, 7);
  if (!S.calDia) S.calDia = hj;
  const [Y, M] = S.calMes.split("-").map(Number);
  const inicio = new Date(Y, M - 1, 1).getDay(), nDias = new Date(Y, M, 0).getDate();
  const todos = API.db.Agenda;
  const pior = { late: 3, warn: 2, ok: 1, done: 0 };
  let cel = "";
  for (let i = 0; i < inicio; i++) cel += `<div class="cal-d vazio"></div>`;
  for (let d = 1; d <= nDias; d++) {
    const dia = `${Y}-${String(M).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const doDia = todos.filter(a => agNoDia(a, dia));
    const pontos = doDia.slice(0, 4).map(a => `<i class="${prazoInfo(a).cls}"></i>`).join("") + (doDia.length > 4 ? `<b>+${doDia.length - 4}</b>` : "");
    const vencem = doDia.filter(a => a.prazo === dia).map(a => prazoInfo(a).cls).sort((x, y) => pior[y] - pior[x]);
    cel += `<button type="button" class="cal-d ${dia === hj ? "hoje" : ""} ${dia === S.calDia ? "sel" : ""} ${vencem.length ? "vence " + vencem[0] : ""}" data-act="calDia" data-dia="${dia}">
      <span>${d}</span><div class="dots">${pontos}</div></button>`;
  }
  const doDia = todos.filter(a => agNoDia(a, S.calDia)).sort((a, b) => String(a.prazo).localeCompare(String(b.prazo)));
  let rotulo = new Date(S.calDia + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });
  rotulo = rotulo.charAt(0).toUpperCase() + rotulo.slice(1);
  $("#view").innerHTML = `${abas}
    <div class="card cal">
      <div class="cal-nav">
        <button type="button" class="tbtn" data-act="calNav" data-d="-1" aria-label="Mês anterior">${IMG("icone_voltar", "‹")}</button>
        <div class="grow"><b>${MESES[M - 1]} ${Y}</b></div>
        <button type="button" class="btn sm" data-act="calHoje">Hoje</button>
        <button type="button" class="tbtn" data-act="calNav" data-d="1" aria-label="Próximo mês">${IMG("icone_avancar", "›")}</button>
      </div>
      <div class="cal-grid cal-sem">${DIAS_SEM.map(d => `<div>${d}</div>`).join("")}</div>
      <div class="cal-grid">${cel}</div>
      <div class="cal-leg"><span><i class="ok"></i>No prazo</span><span><i class="warn"></i>Vence em breve</span><span><i class="late"></i>Atrasado</span><span><i class="done"></i>Finalizado</span></div>
    </div>
    <div class="row between" style="margin:4px 0 10px"><h3 style="font-size:16px">${esc(rotulo)}</h3>
      <button type="button" class="btn sm primary" data-act="agendarDia">+ Agendar neste dia</button></div>
    ${doDia.length ? doDia.map(a => cartaoAg(a, S.calDia)).join("") : vazio("Nenhum veículo nesta data.")}`;
}
A.setAgView = el => { S.agView = el.dataset.v; render(); };
A.calNav = el => {
  const [Y, M] = S.calMes.split("-").map(Number);
  const d = new Date(Y, M - 1 + (+el.dataset.d), 1);
  S.calMes = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  render();
};
A.calHoje = () => { S.calMes = hoje().slice(0, 7); S.calDia = hoje(); render(); };
A.calDia = el => { S.calDia = el.dataset.dia; render(); };
A.agendarDia = () => modalAgenda({ entrada: S.calDia, prazo: addDias(S.calDia, 3) });
A.setFiltroAg = el => { S.filtroAg = el.dataset.v; render(); };
A.novoAgendamento = () => modalAgenda({});
A.editarAg = el => modalAgenda(API.porId("Agenda", el.dataset.id));
A.agStatus = async el => {
  const a = API.porId("Agenda", el.dataset.id);
  busy(true, "Atualizando…");
  try {
    await API.salvar("Agenda", { ...a, status: el.value });
    if (a.osId) {   // mantém a situação da OS em sincronia
      const os = API.porId("Ordens", a.osId);
      const mapa = { "Em execução": "Em execução", "Pronto": "Concluída", "Entregue": "Entregue" };
      if (os && mapa[el.value]) await API.salvar("Ordens", { ...os, status: mapa[el.value] });
    }
    render();
  } catch (e) { toast(e.message, "err"); } finally { busy(false); }
};

function modalAgenda(a) {
  a = a || {};
  const novo = !a.id;
  openModal({
    title: novo ? "Agendar" : "Editar agendamento",
    body: `
      <label class="f"><span>Cliente</span><select name="clienteId">${optsClientes(a.clienteId)}</select></label>
      <label class="f"><span>Veículo</span><select name="veiculoId">${optsVeiculos(a.clienteId, a.veiculoId)}</select></label>
      ${campo("Serviço a realizar", "servico", a.servico)}
      <div class="grid2">${campo("Entrada", "entrada", a.entrada || hoje(), { type: "date" })}${campo("Prazo de entrega", "prazo", a.prazo || addDias(hoje(), 3), { type: "date" })}</div>
      ${seletor("Situação", "status", a.status || "Agendado", STATUS_AG)}
      ${campo("Observações", "obs", a.obs, { type: "textarea", rows: 2 })}
      ${!novo ? `<button type="button" class="btn danger sm" id="ag-del">Excluir agendamento</button>` : ""}`,
    onOpen: (box, close) => {
      const cs = $("[name=clienteId]", box), vs = $("[name=veiculoId]", box);
      cs.onchange = () => {
        vs.innerHTML = optsVeiculos(cs.value, "");
        const lista = API.veiculosDe(cs.value);
        if (lista.length === 1) vs.value = lista[0].id;
      };
      const del = $("#ag-del", box);
      if (del) del.onclick = async () => {
        if (!(await confirmar("Excluir este agendamento?", "Excluir"))) return;
        busy(true, "Excluindo…");
        try { await API.remover("Agenda", a.id); close(); render(); } catch (e) { toast(e.message, "err"); } finally { busy(false); }
      };
    },
    buttons: [
      { label: "Cancelar" },
      {
        label: "Salvar", cls: "primary", onClick: async box => {
          const f = coletar(box);
          if (!f.clienteId) { toast("Escolha o cliente", "err"); return false; }
          if (!f.prazo) { toast("Informe o prazo", "err"); return false; }
          busy(true, "Salvando…");
          try {
            await API.salvar("Agenda", { ...a, clienteId: f.clienteId, veiculoId: f.veiculoId, servico: f.servico.trim(), entrada: f.entrada, prazo: f.prazo, status: f.status, obs: f.obs.trim(), osId: a.osId || "" });
            toast("Agendamento salvo", "ok");
            if (location.hash.startsWith("#/agenda")) render();
            else if (S.redraw) S.redraw();
          } catch (e) { toast(e.message, "err"); return false; } finally { busy(false); }
        }
      }
    ]
  });
}

// ------------------------------------------------------------------
//  CATÁLOGO DE SERVIÇOS
// ------------------------------------------------------------------
Views.servicos = () => {
  setTop("Serviços");
  const itens = API.db.Servicos.slice().sort(porNome);
  $("#view").innerHTML = `
    <div class="info">${IMG("icone_informacao", "ℹ️")}<div>O catálogo guarda os serviços que você faz com frequência. Na OS e no orçamento é só escolher e o texto e o valor já entram preenchidos.</div></div>
    ${itens.length ? itens.map(s => `<div class="list-item" data-act="editarServico" data-id="${s.id}"><div class="grow"><div class="t">${esc(s.nome)}</div>
      <div class="s">${esc(s.tipo || "")}${num(s.valor) ? " • " + brl(s.valor) : ""}</div></div>${seta()}</div>`).join("") : vazio("Nenhum serviço no catálogo.")}
    <button class="fab" data-act="novoServico" aria-label="Novo serviço">+</button>`;
};
function modalServico(s) {
  const novo = !s; s = s || {};
  openModal({
    title: novo ? "Novo serviço" : "Editar serviço",
    body:
      campo("Nome do serviço", "nome", s.nome, { ph: "Ex.: Troca do fluido da transmissão automática" }) +
      seletor("Tipo de intervenção", "tipo", s.tipo || "Corretiva", TIPOS_INT) +
      campo("Valor padrão (R$)", "valor", s.valor, { inputmode: "decimal" }) +
      campo("Texto padrão da descrição", "descricao", s.descricao, { type: "textarea", rows: 5 }) +
      (!novo ? `<button type="button" class="btn danger sm" id="sv-del">Excluir serviço</button>` : ""),
    onOpen: (box, close) => {
      const del = $("#sv-del", box);
      if (del) del.onclick = async () => {
        if (!(await confirmar("Excluir este serviço do catálogo?", "Excluir"))) return;
        busy(true, "Excluindo…");
        try { await API.remover("Servicos", s.id); close(); render(); } catch (e) { toast(e.message, "err"); } finally { busy(false); }
      };
    },
    buttons: [
      { label: "Cancelar" },
      {
        label: "Salvar", cls: "primary", onClick: async box => {
          const f = coletar(box);
          if (!f.nome.trim()) { toast("Informe o nome", "err"); return false; }
          busy(true, "Salvando…");
          try { await API.salvar("Servicos", { ...s, nome: f.nome.trim(), tipo: f.tipo, valor: f.valor.trim(), descricao: f.descricao.trim() }); toast("Serviço salvo", "ok"); render(); }
          catch (e) { toast(e.message, "err"); return false; } finally { busy(false); }
        }
      }
    ]
  });
}
A.novoServico = () => modalServico(null);
A.editarServico = el => modalServico(API.porId("Servicos", el.dataset.id));

// ------------------------------------------------------------------
//  RELATÓRIOS DE REPAROS (fotos antes/depois)
// ------------------------------------------------------------------
Views.relatorios = (id, q, acao) => {
  if (!id) return listaRel();
  if (id === "new") return relForm(null, q);
  return acao === "editar" ? relForm(id, q) : relVer(id);
};

// tela de visualização (abre por padrão); a edição fica atrás do botão "Editar"
function relVer(id) {
  const r = API.porId("Relatorios", id);
  if (!r) { go("#/relatorios"); return; }
  const os = API.porId("Ordens", r.osId) || {}, c = API.cliente(os.clienteId), v = API.veiculo(os.veiculoId);
  S.form = r; S.calc = null; S.redraw = () => relVer(id);
  setTop("Relatório", "#/relatorios");
  const fts = (arr, cls) => (arr || []).map(x => `<div class="foto"><img data-fid="${x}" alt=""><span>Carregando…</span></div>`).join("");
  $("#view").innerHTML = `
    <div class="card">${tit("car", esc(r.titulo || "Relatório de reparos"))}
      <div><b>${esc(c ? c.nome : "?")}</b></div>
      <div class="small muted">${esc(nomeVeiculoPlaca(v))}${os.numero ? " • " + esc(os.numero) : ""} • ${fmtData(r.data)}</div>
    </div>
    ${(r.reparos || []).map((x, i) => `
      <div class="card"><h3 style="margin:0 0 6px">${i + 1}. ${esc(x.titulo || "Reparo")}</h3>
        ${x.descricao ? `<p style="white-space:pre-wrap;margin:0 0 8px">${esc(x.descricao)}</p>` : ""}
        ${(x.antes || []).length ? `<div class="fase-t antes">Fotos antes</div><div class="fotos">${fts(x.antes)}</div>` : ""}
        ${(x.depois || []).length ? `<div class="fase-t depois">Fotos depois</div><div class="fotos">${fts(x.depois)}</div>` : ""}
      </div>`).join("")}
    ${r.obs ? `<div class="card"><b>Observações</b><p style="white-space:pre-wrap;margin:6px 0 0">${esc(r.obs)}</p></div>` : ""}
    <div class="stickybar">
      <button class="btn primary" data-act="verPdfRel">${PDF.atual("Relatorios", r) ? "Ver PDF" : "Gerar PDF"}</button>
      <button class="btn" data-act="editarRel">Editar</button>
      <button class="btn danger" data-act="excluirRel">Excluir</button>
    </div>`;
  carregarMiniaturas();
}
A.editarRel = () => go("#/relatorios/" + S.form.id + "/editar");
A.verPdfRel = async () => {
  try { await PDF.abrir("Relatorios", S.form.id); } catch (e) { toast(e.message, "err"); }
  S.redraw();
};

function listaRel() {
  setTop("Relatórios");
  const itens = API.db.Relatorios.slice().sort((a, b) => String(b.data).localeCompare(String(a.data)));
  $("#view").innerHTML = `
    ${itens.length ? itens.map(r => {
      const os = API.porId("Ordens", r.osId) || {}, c = API.cliente(os.clienteId), v = API.veiculo(os.veiculoId);
      const fotos = (r.reparos || []).reduce((t, x) => t + (x.antes || []).length + (x.depois || []).length, 0);
      return `<div class="list-item" data-go="#/relatorios/${r.id}"><div class="grow"><div class="t">${esc(os.numero || "OS?")} • ${esc(c ? c.nome : "?")}</div>
        <div class="s">${esc(nomeVeiculoPlaca(v))} • ${fmtData(r.data)} • ${fotos} foto${fotos === 1 ? "" : "s"}</div></div>${seta()}</div>`;
    }).join("") : vazio("Nenhum relatório ainda.<br>Toque em + e escolha a OS.")}
    <button class="fab" data-go="#/relatorios/new" aria-label="Novo relatório">+</button>`;
}

function relPrefill() {
  const os = API.porId("Ordens", S.form.osId);
  if (os && !S.form.reparos.length) {
    S.form.reparos = (os.servicos || []).map(s => ({ titulo: s.titulo || "", descricao: s.descricao || "", antes: [], depois: [] }));
  }
}

function relForm(id, q) {
  let base = null;
  if (id) { base = API.porId("Relatorios", id); if (!base) { go("#/relatorios"); return; } base = clone(base); }
  S.form = base ? {
    ...base,
    reparos: (base.reparos || []).map(r => ({
      titulo: r.titulo, descricao: r.descricao,
      antes: (r.antes || []).map(x => ({ fileId: x })), depois: (r.depois || []).map(x => ({ fileId: x }))
    }))
  } : { id: "", osId: (q && q.get("os")) || "", data: hoje(), titulo: "Relatório de reparos", reparos: [], obs: "", criado: "" };
  if (!id) relPrefill();
  S.calc = null;
  S.redraw = () => { const y = window.scrollY; desenharRel(); window.scrollTo(0, y); };
  desenharRel();
}

function desenharRel() {
  const f = S.form;
  setTop("Relatório", f.id ? "#/relatorios/" + f.id : "#/relatorios");
  const oss = API.db.Ordens.slice().sort((a, b) => String(b.numero).localeCompare(String(a.numero)));
  const opcoesOs = `<option value="">Selecione…</option>` + oss.map(o => {
    const c = API.cliente(o.clienteId), v = API.veiculo(o.veiculoId);
    return `<option value="${o.id}" ${o.id === f.osId ? "selected" : ""}>${esc(o.numero)} • ${esc(c ? c.nome : "?")} • ${esc(nomeVeiculo(v))}</option>`;
  }).join("");
  const tile = (ft, i, fase, j) => `<div class="foto">
      ${ft.dataUrl ? `<img src="${ft.dataUrl}" alt="">` : `<img data-fid="${ft.fileId}" alt=""><span>Carregando…</span>`}
      <button type="button" data-act="delFoto" data-i="${i}" data-fase="${fase}" data-j="${j}" aria-label="Remover foto">×</button></div>`;
  $("#view").innerHTML = `
    <div class="card">${tit("car", "Relatório de reparos")}
      <label class="f"><span>Ordem de serviço</span><select data-k="osId" data-on="relOs2">${opcoesOs}</select></label>
      <div class="grid2">${campo("Data", "", f.data, { type: "date", k: "data" })}${campo("Título do documento", "", f.titulo, { k: "titulo" })}</div>
    </div>
    ${f.reparos.map((r, i) => `
      <div class="card"><div class="head row between" style="margin-bottom:8px"><h3 style="margin:0">Reparo ${i + 1}</h3><button type="button" class="btn sm danger" data-act="delReparo" data-i="${i}">Remover</button></div>
        ${campo("Título", "", r.titulo, { k: `reparos.${i}.titulo` })}
        ${campo("O que foi feito", "", r.descricao, { type: "textarea", k: `reparos.${i}.descricao`, rows: 3 })}
        ${["antes", "depois"].map(fase => `
          <div class="fase-t ${fase}">${fase === "antes" ? "Fotos antes" : "Fotos depois"}</div>
          <div class="fotos">${r[fase].map((ft, j) => tile(ft, i, fase, j)).join("")}</div>
          <label class="addfoto">+ Adicionar fotos<input type="file" accept="image/*" multiple data-chg="addFotos" data-i="${i}" data-fase="${fase}"></label>`).join("")}
      </div>`).join("")}
    <button type="button" class="btn block" data-act="addReparo" style="margin-bottom:12px">+ Adicionar reparo</button>
    <div class="card">${campo("Observações finais", "", f.obs, { type: "textarea", k: "obs", rows: 3 })}</div>
    <div class="stickybar">
      <button class="btn primary" data-act="salvarRel">Salvar</button>
      <button class="btn" data-act="pdfRel">Salvar e gerar PDF</button>
      ${f.id ? `<button class="btn danger" data-act="excluirRel">Excluir</button>` : ""}
    </div>`;
  carregarMiniaturas();
}

async function carregarMiniaturas() {
  const imgs = $$("img[data-fid]");
  for (const img of imgs) {
    try {
      const src = await API.foto(img.dataset.fid);
      if (!img.isConnected) return;
      img.src = src;
      const sp = img.nextElementSibling; if (sp && sp.tagName === "SPAN") sp.remove();
    } catch (e) { const sp = img.nextElementSibling; if (sp && sp.tagName === "SPAN") sp.textContent = "Sem acesso"; }
  }
}

A.relOs2 = () => { relPrefill(); S.redraw(); };
A.addReparo = () => { S.form.reparos.push({ titulo: "", descricao: "", antes: [], depois: [] }); S.redraw(); };
A.delReparo = async el => { if (await confirmar("Remover este reparo e suas fotos do relatório?", "Remover")) { S.form.reparos.splice(+el.dataset.i, 1); S.redraw(); } };
A.delFoto = el => { S.form.reparos[+el.dataset.i][el.dataset.fase].splice(+el.dataset.j, 1); S.redraw(); };
A.addFotos = async el => {
  const arquivos = Array.from(el.files || []);
  if (!arquivos.length) return;
  const i = +el.dataset.i, fase = el.dataset.fase;
  busy(true, "Preparando fotos…");
  try {
    for (const arq of arquivos) S.form.reparos[i][fase].push({ dataUrl: await comprimirImagem(arq) });
  } catch (e) { toast("Não consegui ler uma das fotos.", "err"); } finally { busy(false); }
  S.redraw();
};

async function salvarRelForm() {
  const f = S.form;
  if (!f.osId) { toast("Escolha a ordem de serviço", "err"); return null; }
  if (!f.reparos.length) { toast("Adicione ao menos um reparo", "err"); return null; }
  const os = API.porId("Ordens", f.osId) || {};
  const pend = f.reparos.reduce((t, r) => t + r.antes.filter(x => !x.fileId).length + r.depois.filter(x => !x.fileId).length, 0);
  let k = 0;
  busy(true, "Salvando…");
  try {
    const limpo = [];
    for (const r of f.reparos) {
      const out = { titulo: r.titulo, descricao: r.descricao, antes: [], depois: [] };
      for (const fase of ["antes", "depois"]) {
        for (const ft of r[fase]) {
          if (!ft.fileId) {
            k++; busy(true, `Enviando foto ${k} de ${pend}…`);
            ft.fileId = await API.enviarFoto(ft.dataUrl, `${os.numero || "OS"}-${fase}-${Date.now()}.jpg`);
          }
          out[fase].push(ft.fileId);
        }
      }
      limpo.push(out);
    }
    const salvo = await API.salvar("Relatorios", { id: f.id, osId: f.osId, data: f.data, titulo: f.titulo, reparos: limpo, obs: f.obs, criado: f.criado });
    f.id = salvo.id; f.criado = salvo.criado;
    history.replaceState(null, "", "#/relatorios/" + salvo.id);
    return salvo;
  } catch (e) { toast(e.message, "err"); return null; } finally { busy(false); }
}
A.salvarRel = async () => { const r = await salvarRelForm(); if (r) { toast("Relatório salvo", "ok"); const h = "#/relatorios/" + r.id; if (location.hash === h) render(); else go(h); } };
A.pdfRel = async () => {
  const r = await salvarRelForm(); if (!r) return;
  history.replaceState(null, "", "#/relatorios/" + r.id + "/editar");
  try { await PDF.abrir("Relatorios", r.id); } catch (e) { toast(e.message, "err"); }
  go("#/relatorios/" + r.id);
};
A.excluirRel = async () => {
  if (!(await confirmar("Excluir este relatório? (as fotos continuam guardadas no Drive)", "Excluir"))) return;
  busy(true, "Excluindo…");
  try { await API.remover("Relatorios", S.form.id); toast("Relatório excluído", "ok"); go("#/relatorios"); }
  catch (e) { toast(e.message, "err"); } finally { busy(false); }
};

// ------------------------------------------------------------------
//  CONFIGURAÇÕES
// ------------------------------------------------------------------
Views.config = () => {
  setTop("Configurações", null);
  const O = window.CFG.OFICINA;
  $("#view").innerHTML = `
    <div class="card">${tit("lupa", "Alterar senha")}
      <form id="form-senha" autocomplete="off">
        ${campo("Senha atual", "senhaAtual", "", { type: "password" })}
        ${campo("Nova senha (mínimo 4 caracteres)", "novaSenha", "", { type: "password" })}
        ${campo("Repita a nova senha", "confirmaSenha", "", { type: "password" })}
        <button type="submit" class="btn primary">Salvar nova senha</button>
      </form>
      <p class="small muted" style="margin-bottom:0">Depois de trocar, este aparelho continua conectado; outros aparelhos precisarão entrar de novo com a senha nova.</p>
    </div>
    <div class="card">${tit("car", "Dados da oficina (usados nos PDFs)")}
      <img class="nome-img" src="assets/logo_nome.png" alt="${esc(O.nome)}" style="max-width:240px;margin:0 0 10px">
      <form id="form-oficina" autocomplete="off">
        ${campo("Endereço", "endereco", O.endereco)}
        ${campo("Bairro - Cidade/UF", "cidade", O.cidade)}
        ${campo("Telefone", "telefone", O.telefone, { type: "tel", inputmode: "tel" })}
        <p class="small muted" style="margin:10px 0 6px">Frases do rodapé do PDF (use 1, 2 ou 3; deixe em branco as que não quiser):</p>
        ${campo("Frase 1", "f1", O.frases[0] || "")}${campo("Frase 2", "f2", O.frases[1] || "")}${campo("Frase 3", "f3", O.frases[2] || "")}
        <div class="row"><button type="submit" class="btn primary">Salvar dados</button><button type="button" class="btn" data-act="restaurarOficina">Restaurar padrão</button></div>
      </form>
    </div>
    <div class="card">${tit("gear", "Resumo")}
      <table class="t"><tr><td>Clientes</td><td>${API.db.Clientes.length}</td></tr><tr><td>Veículos</td><td>${API.db.Veiculos.length}</td></tr>
      <tr><td>Ordens de serviço</td><td>${API.db.Ordens.length}</td></tr><tr><td>Orçamentos</td><td>${API.db.Orcamentos.length}</td></tr>
      <tr><td>Relatórios</td><td>${API.db.Relatorios.length}</td></tr></table>
      <div class="row" style="margin-top:12px"><button class="btn" data-act="atualizar">Atualizar dados</button></div>
    </div>
    <div class="info">${IMG("icone_informacao", "ℹ️")}<div><b>No iPhone:</b> abra este endereço no Safari, toque em Compartilhar e escolha “Adicionar à Tela de Início”. O app abre em tela cheia, com o ícone da RS.</div></div>
    <div class="card">${tit("box", "Sessão")}
      <div class="row"><button class="btn danger" data-act="sair">Sair</button></div>
      <p class="small muted" style="margin-bottom:0">Versão ${esc(window.CFG.VERSAO)}. Os dados ficam na sua planilha do Google.</p>
    </div>`;
  $("#form-oficina").addEventListener("submit", e => {
    e.preventDefault();
    const f = coletar(e.target);
    const dados = { endereco: f.endereco.trim(), cidade: f.cidade.trim(), telefone: f.telefone.trim(), frases: [f.f1, f.f2, f.f3].map(x => x.trim()).filter(Boolean) };
    if (!dados.frases.length) { toast("Escreva pelo menos uma frase para o rodapé", "err"); return; }
    try { localStorage.setItem("rs_oficina", JSON.stringify(dados)); } catch (err) {}
    Object.assign(window.CFG.OFICINA, dados);
    toast("Dados salvos. Os próximos PDFs já saem com eles.", "ok");
    desenharMenus(rotaAtual().nome);
  });
  $("#form-senha").addEventListener("submit", async e => {
    e.preventDefault();
    const f = coletar(e.target);
    if (f.novaSenha.length < 4) { toast("A nova senha precisa ter pelo menos 4 caracteres", "err"); return; }
    if (f.novaSenha !== f.confirmaSenha) { toast("As duas senhas novas não são iguais", "err"); return; }
    if (f.novaSenha === f.senhaAtual) { toast("A nova senha é igual à atual", "err"); return; }
    busy(true, "Alterando senha…");
    try {
      const j = await API.call("changePassword", { oldPin: f.senhaAtual, newPin: f.novaSenha });
      API.token = j.token;
      e.target.reset();
      toast("Senha alterada com sucesso", "ok");
    } catch (err) { toast(err.message, "err"); } finally { busy(false); }
  });
};
A.restaurarOficina = () => {
  try { localStorage.removeItem("rs_oficina"); } catch (e) {}
  Object.assign(window.CFG.OFICINA, window.CFG.OFICINA_PADRAO, { frases: window.CFG.OFICINA_PADRAO.frases.slice() });
  toast("Dados restaurados", "ok"); render();
};
A.sair = async () => {
  if (!(await confirmar("Sair deste aparelho?", "Sair"))) return;
  API.token = ""; try { localStorage.removeItem("rs_cache"); } catch (e) {}
  location.hash = ""; location.reload();
};
