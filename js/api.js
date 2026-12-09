// ============ comunicação com o Google Apps Script + cache local ============
const TABELAS = ["Clientes", "Veiculos", "Servicos", "Ordens", "Orcamentos", "Agenda", "Relatorios"];

const API = {
  db: Object.fromEntries(TABELAS.map(t => [t, []])),
  fotos: new Map(),          // fileId -> dataUrl (cache em memória)
  carregado: false,

  get token() { try { return localStorage.getItem("rs_token") || ""; } catch (e) { return ""; } },
  set token(v) { try { v ? localStorage.setItem("rs_token", v) : localStorage.removeItem("rs_token"); } catch (e) {} },

  async call(action, dados = {}) {
    const url = window.CFG.API_URL;
    if (!url) throw new Error("URL do Apps Script não configurada.");
    let resp;
    try {
      resp = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },   // evita pré-verificação CORS
        body: JSON.stringify({ action, token: API.token, ...dados })
      });
    } catch (e) {
      throw new Error("Sem conexão com o servidor. Verifique a internet.");
    }
    let j;
    try { j = await resp.json(); } catch (e) { throw new Error("Resposta inválida do servidor (veja a implantação do Apps Script)."); }
    if (!j.ok) {
      if (j.erro === "nao_autorizado") { API.token = ""; location.reload(); }
      throw new Error(j.erro || "Erro desconhecido");
    }
    return j;
  },

  async login(pin) {
    const j = await API.call("login", { pin });
    API.token = j.token;
  },

  salvarCache() {
    try { localStorage.setItem("rs_cache", JSON.stringify(API.db)); } catch (e) {}
  },
  lerCache() {
    try {
      const c = JSON.parse(localStorage.getItem("rs_cache") || "null");
      if (c) { TABELAS.forEach(t => { API.db[t] = c[t] || []; }); API.carregado = true; }
    } catch (e) {}
  },

  async carregar() {
    const j = await API.call("loadAll");
    TABELAS.forEach(t => { API.db[t] = j.data[t] || []; });
    API.carregado = true;
    API.salvarCache();
  },

  async salvar(tabela, linha) {
    if (!linha.id) { linha.id = uid(); linha.criado = linha.criado || new Date().toISOString(); }
    const j = await API.call("save", { table: tabela, row: linha });
    const salvo = j.row || linha;
    const lista = API.db[tabela];
    const i = lista.findIndex(x => x.id === salvo.id);
    if (i >= 0) lista[i] = salvo; else lista.push(salvo);
    API.salvarCache();
    return salvo;
  },

  async remover(tabela, id) {
    await API.call("remove", { table: tabela, id });
    API.db[tabela] = API.db[tabela].filter(x => x.id !== id);
    API.salvarCache();
  },

  async enviarFoto(dataUrl, nome) {
    const j = await API.call("uploadPhoto", { dataUrl, name: nome });
    API.fotos.set(j.fileId, dataUrl);
    return j.fileId;
  },

  async foto(fileId) {
    if (API.fotos.has(fileId)) return API.fotos.get(fileId);
    const j = await API.call("getPhoto", { fileId });
    API.fotos.set(fileId, j.dataUrl);
    return j.dataUrl;
  },

  // ---- consultas
  porId(tabela, id) { return API.db[tabela].find(x => x.id === id); },
  cliente(id) { return API.porId("Clientes", id); },
  veiculo(id) { return API.porId("Veiculos", id); },
  veiculosDe(clienteId) { return API.db.Veiculos.filter(v => v.clienteId === clienteId); },

  proximoNumero(tabela, prefixo) {
    const ano = new Date().getFullYear();
    const re = new RegExp("^" + prefixo + "-" + ano + "-(\\d+)$");
    let max = 0;
    API.db[tabela].forEach(x => { const m = re.exec(x.numero || ""); if (m) max = Math.max(max, parseInt(m[1], 10)); });
    return `${prefixo}-${ano}-${String(max + 1).padStart(3, "0")}`;
  }
};

const nomeVeiculo = v => v ? [v.marca, v.modelo, v.ano].filter(Boolean).join(" ") : "";
const nomeVeiculoPlaca = v => v ? nomeVeiculo(v) + (v.placa ? " • " + v.placa : "") : "";
