// ============ geração de PDFs (jsPDF, tudo no navegador, sem custo) ============
// Estilo: cabeçalho com foto, barra de título, seções com ícone, cartões, rodapé com silhueta.
const PDF = {
  A: null,
  W: 210, H: 297, M: 11,
  COR: {
    am: [255, 209, 0], escuro: [14, 16, 20], card: [244, 245, 247], borda: [206, 210, 217],
    alt: [229, 232, 237], texto: [22, 24, 28], mudo: [84, 90, 100], branco: [255, 255, 255],
    vermelho: [190, 40, 45], verde: [20, 130, 70]
  },
  ARQUIVOS: {
    logo: "assets/logo_rs.png", nome: "assets/pdf/nome_pdf.png", header: "assets/pdf/header.jpg", footer: "assets/pdf/footer.jpg",
    car: "assets/pdf/ico_car.png", lupa: "assets/pdf/ico_lupa.png", gear: "assets/pdf/ico_gear.png",
    star: "assets/pdf/ico_star.png", info: "assets/pdf/ico_info.png", check: "assets/pdf/ico_check.png",
    chave: "assets/pdf/ico_chave.png", box: "assets/pdf/ico_box.png", dollar: "assets/pdf/ico_dollar.png"
  },

  async carregarAssets() {
    if (PDF.A) return PDF.A;
    const A = {};
    await Promise.all(Object.entries(PDF.ARQUIVOS).map(async ([k, url]) => {
      try {
        const r = await fetch(url);
        if (!r.ok) throw new Error("x");
        const b = await r.blob();
        const data = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); });
        A[k] = { data, fmt: /\.jpe?g$/i.test(url) ? "JPEG" : "PNG" };
      } catch (e) { A[k] = null; }     // imagem ausente: o PDF sai sem ela, sem quebrar
    }));
    PDF.A = A;
    return A;
  },

  async nova(titulo) {
    if (!(window.jspdf && window.jspdf.jsPDF)) throw new Error("A biblioteca de PDF não carregou. Verifique a internet e recarregue a página.");
    return new Folha(await PDF.carregarAssets(), titulo);
  },

  nomeArquivo(prefixo, ...partes) {
    const limpo = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "");
    return [prefixo, ...partes.map(limpo).filter(Boolean)].join("_") + ".pdf";
  },
  veiculoLinha(v) {
    if (!v) return "";
    const base = [v.marca, v.modelo, v.versao].filter(Boolean).join(" ");
    return base + (v.ano ? ` (Ano ${v.ano})` : "");
  },
  kmTxt(km) { return num(km) ? num(km).toLocaleString("pt-BR") + " km" : ""; },

  // telefone no formato do WhatsApp (55 + DDD + número); null se estiver incompleto
  telWhats(tel) {
    let d = digitos(tel).replace(/^0+/, "");
    if (d.length >= 12 && d.startsWith("55")) return d;
    if (d.length === 10 || d.length === 11) return "55" + d;
    return null;
  },

  // ---------------------------------------------------------------
  //  PDF guardado: "Ver PDF" abre o que já foi gerado; só gera de novo se o conteúdo mudou
  // ---------------------------------------------------------------
  hash(tabela, reg) {
    const estavel = v => {
      if (v == null) return "";
      if (Array.isArray(v)) return v.map(estavel);
      if (typeof v === "object") { const o = {}; Object.keys(v).sort().forEach(k => { o[k] = estavel(v[k]); }); return o; }
      return String(v);
    };
    const tira = (o, fora) => { const c = {}; Object.keys(o || {}).forEach(k => { if (!fora.includes(k)) c[k] = o[k]; }); return c; };
    const pega = (o, campos) => { const c = {}; campos.forEach(k => { c[k] = (o || {})[k]; }); return c; };
    const FORA = ["id", "criado", "pdfId", "pdfHash"];
    const os = tabela === "Relatorios" ? (API.porId("Ordens", reg.osId) || {}) : reg;
    const cli = pega(API.cliente(os.clienteId), ["nome", "telefone"]);
    const vei = pega(API.veiculo(os.veiculoId), ["marca", "modelo", "versao", "ano", "cor", "placa", "transmissao", "obs"]);
    const ctx = { cli, vei };
    if (tabela === "Relatorios") ctx.os = pega(os, ["numero", "km"]);
    else if (!num(reg.km)) ctx.kmVeiculo = (API.veiculo(os.veiculoId) || {}).km;      // só conta se o PDF usar o KM do veículo
    const txt = JSON.stringify(estavel({ reg: tira(reg, FORA), ctx }));
    let h = 5381;
    for (let i = 0; i < txt.length; i++) h = ((h << 5) + h + txt.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36) + "-" + txt.length;
  },
  atual(tabela, reg) { return !!(reg && reg.pdfId && reg.pdfHash && reg.pdfHash === PDF.hash(tabela, reg)); },

  contexto(tabela, reg) {
    const os = tabela === "Relatorios" ? (API.porId("Ordens", reg.osId) || {}) : reg;
    const cli = API.cliente(os.clienteId) || {}, vei = API.veiculo(os.veiculoId) || {};
    const m = { Ordens: ["Nota", "a nota de serviço"], Orcamentos: ["Orcamento", "o orçamento"], Relatorios: ["Relatorio", "o relatório de reparos"] }[tabela];
    return { cli, vei, nome: PDF.nomeArquivo(m[0], os.numero, cli.nome), ctx: { cliente: cli, rotulo: m[1], veiculo: nomeVeiculo(vei) } };
  },

  // Abre o PDF já guardado (se o conteúdo não mudou) ou gera, guarda e abre.
  async abrir(tabela, id, regenerar) {
    const reg = API.porId(tabela, id);
    if (!reg) throw new Error("Registro não encontrado.");
    const c = PDF.contexto(tabela, reg);
    if (!regenerar && PDF.atual(tabela, reg)) {
      try {
        busy(true, "Abrindo o PDF…");
        const j = await API.call("getPhoto", { fileId: reg.pdfId });
        const blob = await (await fetch(j.dataUrl)).blob();
        busy(false);
        PDF.entregar(blob, c.nome, c.ctx);
        return;
      } catch (e) { busy(false); /* o arquivo sumiu do Drive: gera de novo */ }
    }
    busy(true, "Gerando o PDF…");
    try {
      const fn = { Ordens: "nota", Orcamentos: "orcamento", Relatorios: "relatorio" }[tabela];
      const blob = await PDF[fn](reg, (a, t) => busy(true, `Carregando fotos ${a} de ${t}…`));
      await PDF.guardar(tabela, reg, blob, c.nome);
      busy(false);
      PDF.entregar(blob, c.nome, c.ctx);
    } finally { busy(false); }
  },

  // guarda o PDF numa pasta privada do Drive (a mesma das fotos) para poder abrir depois sem gerar de novo
  async guardar(tabela, reg, blob, nome) {
    try {
      busy(true, "Guardando o PDF…");
      const dataUrl = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(blob); });
      const j = await API.call("uploadPhoto", { dataUrl, name: nome });
      await API.salvar(tabela, { ...API.porId(tabela, reg.id), pdfId: j.fileId, pdfHash: PDF.hash(tabela, reg) });
    } catch (e) { toast("O PDF foi gerado, mas não consegui guardá-lo para ver depois.", "err"); }
  },

  // ---------- tela "PDF pronto": enviar no WhatsApp, ver, baixar ----------
  entregar(blob, nome, ctx = {}) {
    const url = URL.createObjectURL(blob);
    const file = new File([blob], nome, { type: "application/pdf" });
    const podeCompartilhar = !!(navigator.canShare && navigator.canShare({ files: [file] }));
    const cli = ctx.cliente || {};
    const tel = PDF.telWhats(cli.telefone);
    const primeiro = String(cli.nome || "").trim().split(/\s+/)[0] || "";
    const msg = `Olá${primeiro ? ", " + primeiro : ""}! Segue ${ctx.rotulo || "o documento"}${ctx.veiculo ? " do " + ctx.veiculo : ""} — Manutenção Automotiva RS.`;

    openModal({
      title: "PDF pronto",
      body: `<p class="muted small" style="margin-top:0">${esc(nome)}</p>
        <div class="row" style="flex-direction:column;align-items:stretch">
          <button type="button" class="btn primary" id="pdf-wa">Enviar no WhatsApp</button>
          <a class="btn" href="${url}" target="_blank" rel="noopener">Ver PDF</a>
          <a class="btn" href="${url}" download="${esc(nome)}">Baixar arquivo</a>
        </div>
        <p class="small muted" style="margin-bottom:0">${podeCompartilhar
          ? `Vai abrir a lista de aplicativos do celular: escolha o <b>WhatsApp</b>${cli.nome ? ` e o contato <b>${esc(cli.nome)}</b>${cli.telefone ? " (" + esc(cli.telefone) + ")" : ""}` : ""}. O PDF e o texto já vão prontos.`
          : `Neste aparelho o PDF é baixado${tel ? " e a conversa do cliente abre no WhatsApp com o texto pronto; é só anexar o arquivo baixado" : ""}.`}</p>`,
      buttons: [{ label: "Fechar" }],
      onOpen: box => {
        $("#pdf-wa", box).onclick = async () => {
          if (podeCompartilhar) {
            try { await navigator.share({ files: [file], text: msg, title: nome }); } catch (e) { /* cancelado */ }
            return;
          }
          const a = document.createElement("a"); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
          window.open(`https://wa.me/${tel || ""}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
        };
      }
    });
  },

  // ---------------------------------------------------------------
  //  NOTA DE SERVIÇO  (devolve o PDF pronto, como Blob)
  // ---------------------------------------------------------------
  async nota(os) {
    const cli = API.cliente(os.clienteId) || {}, vei = API.veiculo(os.veiculoId) || {};
    const F = await PDF.nova("RELATÓRIO TÉCNICO DE SERVIÇOS");
    const cel = (rot, val) => (String(val == null ? "" : val).trim() ? [rot, String(val).trim()] : null);

    // identificação (campos opcionais vazios não aparecem)
    F.secao("IDENTIFICAÇÃO DO VEÍCULO", "car");
    const c1 = F.novoCard();
    const E = [cel("Cliente:", cli.nome || "-"), cel("Veículo:", PDF.veiculoLinha(vei) || "-"), cel("Transmissão:", vei.transmissao), cel("Cor:", vei.cor)];
    const D = [cel("Telefone:", cli.telefone), cel("Placa:", vei.placa), cel("Quilometragem:", PDF.kmTxt(os.km || vei.km))];
    for (let i = 0; i < 4; i++) if (E[i] || D[i]) F.dados(c1, E[i], D[i]);
    if (vei.obs) F.dados(c1, ["Observações:", vei.obs], null, { cheio: true });
    const periodo = os.execIni && os.execFim ? `${fmtData(os.execIni)} a ${fmtData(os.execFim)}` : fmtData(os.execIni || os.execFim);
    const entrada = cel("Data de entrada:", fmtData(os.entrada)), exec = cel("Período de execução:", periodo);
    if (entrada || exec) F.dados(c1, entrada, exec, { divisor: true });
    F.fimCard();

    // diagnóstico (só se houver relato ou diagnóstico)
    if (String(os.queixa || "").trim() || String(os.diagnostico || "").trim()) {
      F.secao("DIAGNÓSTICO E QUEIXA PRINCIPAL", "lupa");
      const c2 = F.novoCard();
      if (String(os.queixa || "").trim()) F.ponto(c2, "Relato do Cliente:", os.queixa.trim());
      if (String(os.diagnostico || "").trim()) F.ponto(c2, "Diagnóstico técnico:", os.diagnostico.trim());
      F.fimCard();
    }

    // serviços executados
    const servs = (os.servicos || []).filter(s => String(s.titulo || "").trim() || String(s.descricao || "").trim());
    if (servs.length) {
      F.secao("SERVIÇOS EXECUTADOS", "gear");
      const c = F.novoCard();
      servs.forEach((s, i) => F.servico(c, i + 1, s.titulo, s.tipo, s.descricao, i % 2 === 1));
      F.fimCard();
    }
    if (String(os.proxTroca || "").trim()) F.aviso("Próxima revisão recomendada: " + os.proxTroca.trim());

    // peças e insumos
    const pecas = (os.pecas || []).filter(p => String(p.descricao || "").trim());
    if (pecas.length) {
      F.secao("PEÇAS E INSUMOS UTILIZADOS", "box");
      const c = F.novoCard();
      const grupo = p => (String(p.origem || "").startsWith("Oficina") ? "Oficina" : p.origem);
      [
        ["Cliente - aquisição local", "Peças Fornecidas pelo Cliente — Aquisição Local"],
        ["Cliente - aquisição online", "Peças Fornecidas pelo Cliente — Aquisição Online (Internet)"],
        ["Oficina", "Peças e Insumos — Oficina"]
      ].forEach(([chave, rot]) => {
        const itens = pecas.filter(p => grupo(p) === chave);
        if (!itens.length) return;
        const forn = [...new Set(itens.map(p => String(p.fornecedor || "").trim()).filter(Boolean))];
        F.grupoPecas(c, rot + (forn.length ? ` (Fornecedor: ${forn.join(", ")})` : ""));
        itens.forEach(p => F.itemPeca(c, p.descricao));
      });
      F.fimCard();
    }

    // financeiro
    F.secao("RESUMO FINANCEIRO E FECHAMENTO", "dollar");
    const cf = F.novoCard(PDF.COR.branco);
    const mo = num(os.maoObra), pct = num(os.descPct), desc = mo * pct / 100, pv = num(os.pecasValor);
    if (mo > 0) F.finLinha(cf, "Valor Total de Mão de Obra", brl(mo));
    if (pct > 0) F.finLinha(cf, `Desconto (${String(pct).replace(".", ",")}%)`, "- " + brl(desc));
    if (pv > 0) F.finLinha(cf, "Peças e Fluidos", brl(pv));
    F.finTotal(cf, "VALOR FINAL A PAGAR", brl(os.total != null && os.total !== "" ? os.total : mo - desc + pv));
    F.fimCard();

    return F.render().d.output("blob");
  },

  // ---------------------------------------------------------------
  //  ORÇAMENTO
  // ---------------------------------------------------------------
  async orcamento(o) {
    const cli = API.cliente(o.clienteId) || {}, vei = API.veiculo(o.veiculoId) || {};
    const F = await PDF.nova(`ORÇAMENTO Nº ${o.numero || ""}`);
    const cel = (rot, val) => (String(val == null ? "" : val).trim() ? [rot, String(val).trim()] : null);

    F.secao("IDENTIFICAÇÃO", "car");
    const c1 = F.novoCard();
    const E = [cel("Cliente:", cli.nome || "-"), cel("Veículo:", PDF.veiculoLinha(vei) || "-"), cel("Transmissão:", vei.transmissao)];
    const D = [cel("Telefone:", cli.telefone), cel("Placa:", vei.placa), cel("Quilometragem:", PDF.kmTxt(o.km || vei.km))];
    for (let i = 0; i < 3; i++) if (E[i] || D[i]) F.dados(c1, E[i], D[i]);
    const dt = cel("Data:", fmtData(o.data)), vl = cel("Válido até:", fmtData(o.validade));
    if (dt || vl) F.dados(c1, dt, vl, { divisor: true });
    F.fimCard();

    const itens = (o.itens || []).filter(i => String(i.descricao || "").trim());
    F.secao("ITENS DO ORÇAMENTO", "gear");
    const c2 = F.novoCard();
    let bruto = 0;
    itens.forEach((it, i) => {
      const q = num(it.qtd) || 1, v = num(it.valor), sub = q * v; bruto += sub;
      F.itemOrc(c2, i + 1, it.descricao, `${it.tipo || "Serviço"} • ${String(q).replace(".", ",")} × ${brl(v)}`, brl(sub), i % 2 === 1);
    });
    F.fimCard();

    F.secao("RESUMO FINANCEIRO", "dollar");
    const cf = F.novoCard(PDF.COR.branco);
    const pct = num(o.descPct), desc = bruto * pct / 100;
    if (pct > 0) {
      F.finLinha(cf, "Subtotal", brl(bruto));
      F.finLinha(cf, `Desconto (${String(pct).replace(".", ",")}%)`, "- " + brl(desc));
    }
    F.finTotal(cf, "TOTAL DO ORÇAMENTO", brl(bruto - desc));
    F.fimCard();

    if (String(o.obs || "").trim()) F.aviso(o.obs.trim());
    return F.render().d.output("blob");
  },

  // ---------------------------------------------------------------
  //  RELATÓRIO DE REPAROS (fotos antes / depois)
  // ---------------------------------------------------------------
  async relatorio(rel, aoProgresso) {
    const os = API.porId("Ordens", rel.osId) || {};
    const cli = API.cliente(os.clienteId) || {}, vei = API.veiculo(os.veiculoId) || {};
    const F = await PDF.nova((rel.titulo || "RELATÓRIO DE REPAROS").toUpperCase());
    const cel = (rot, val) => (String(val == null ? "" : val).trim() ? [rot, String(val).trim()] : null);

    // baixa as fotos que ainda não estão em memória
    const todas = [];
    (rel.reparos || []).forEach(r => { (r.antes || []).forEach(f => todas.push(f)); (r.depois || []).forEach(f => todas.push(f)); });
    const dados = new Map();
    let feitas = 0;
    for (const f of todas) {
      dados.set(f, typeof f === "string" ? await API.foto(f) : (f.dataUrl || await API.foto(f.fileId)));
      feitas++;
      if (aoProgresso) aoProgresso(feitas, todas.length);
    }

    F.secao("IDENTIFICAÇÃO DO VEÍCULO", "car");
    const c1 = F.novoCard();
    F.dados(c1, cel("Cliente:", cli.nome || "-"), cel("Ordem de serviço:", os.numero));
    F.dados(c1, cel("Veículo:", PDF.veiculoLinha(vei) || "-"), cel("Placa:", vei.placa));
    const dr = cel("Data do relatório:", fmtData(rel.data)), km = cel("Quilometragem:", PDF.kmTxt(os.km));
    if (dr || km) F.dados(c1, dr, km);
    F.fimCard();

    F.secao("REGISTRO DOS REPAROS", "gear");
    (rel.reparos || []).forEach((r, i) => {
      const c = F.novoCard();
      const nFotos = (r.antes || []).length + (r.depois || []).length;
      F.servico(c, i + 1, r.titulo || "Reparo", "", r.descricao, false, nFotos > 0);
      const A = r.antes || [], P = r.depois || [];
      for (let j = 0; j < Math.max(A.length, P.length); j++) {
        F.fotoPar(c, A[j] ? dados.get(A[j]) : null, P[j] ? dados.get(P[j]) : null);
      }
      F.fimCard();
    });
    if (String(rel.obs || "").trim()) F.aviso(rel.obs.trim());
    return F.render().d.output("blob");
  }
};

// ============================================================================
//  Folha: monta os blocos, quebra em páginas e desenha
// ============================================================================
class Folha {
  constructor(A, titulo) {
    const { jsPDF } = window.jspdf;
    this.d = new jsPDF({ unit: "mm", format: "a4" });
    this.A = A; this.titulo = titulo;
    this.itens = []; this.seq = 0; this.cardAtual = null; this.fillAtual = null;
    const W = PDF.W;
    const dim = (im, fb) => { try { if (im) { const p = this.d.getImageProperties(im.data); return W * p.height / p.width; } } catch (e) {} return fb; };
    this.hdrH = dim(A.header, 32);
    this.ftrH = dim(A.footer, 14);
    this.barH = 11;
    this.cmpH = 17;                                   // cabeçalho compacto (página 2 em diante)
    this.top = this.hdrH + this.barH + 5;
    this.bottom = PDF.H - this.ftrH - 4;
  }
  topo(pagina) { return (pagina === 0 ? this.hdrH : this.cmpH) + this.barH + 5; }

  // ---- medição ----
  fonte(size, estilo) { this.d.setFont("helvetica", estilo || "normal"); this.d.setFontSize(size); }
  lh(size) { return size * 0.3528 * 1.3; }
  quebra(txt, size, estilo, w) { this.fonte(size, estilo); return this.d.splitTextToSize(String(txt == null ? "" : txt), w); }
  larg(txt, size, estilo) { this.fonte(size, estilo); return this.d.getTextWidth(String(txt)); }
  cor(c) { this.d.setTextColor(c[0], c[1], c[2]); }
  img(chave, x, y, w, h) {
    const a = this.A[chave]; if (!a) return;
    try { this.d.addImage(a.data, a.fmt, x, y, w, h, "i_" + chave, "FAST"); } catch (e) {}
  }

  novoCard(fill) { this.cardAtual = ++this.seq; this.fillAtual = fill || null; return { id: this.cardAtual, fill: fill || null }; }
  fimCard() { this.cardAtual = null; this.add({ h: 4.5, gap: true, draw() {} }); }
  add(it) { this.itens.push(it); return it; }
  addCard(c, it) { it.card = c.id; it.cardFill = c.fill; return this.add(it); }

  // ---- blocos ----
  secao(titulo, icone) {
    const Fo = this;
    const w = this.larg(titulo, 11.5, "bold") + 22;
    this.add({
      h: 11.5, keep: true,
      draw(f, x, y) {
        const d = f.d, C = PDF.COR;
        d.setFillColor(...C.escuro); d.roundedRect(x, y, w, 9.6, 2, 2, "F");
        d.setFillColor(...C.escuro); d.rect(x + w - 4, y, 4, 9.6, "F");
        // ponta diagonal amarela
        d.setFillColor(...C.am);
        d.lines([[3.4, 0], [-3.4 - 0.2, 9.6], [-3.4, 0]], x + w + 0.0, y, [1, 1], "F", true);
        f.img(icone, x + 2.2, y + 1.1, 7.4, 7.4);
        f.fonte(11.5, "bold"); f.cor(C.branco);
        d.text(titulo, x + 11.5, y + 6.7);
      }
    });
  }

  // linha com 1 ou 2 campos "Rótulo: valor"
  dados(c, a, b, o = {}) {
    if (!a && !b) return;
    const tam = 9.4, lh = this.lh(tam);
    const esqX = 5, dirX = 100;
    // largura do rótulo se ajusta ao texto ("Período de execução:" é maior que "Placa:")
    const lwE = Math.max(27, a ? this.larg(a[0], tam, "bold") + 2.5 : 0), lwD = Math.max(31, b ? this.larg(b[0], tam, "bold") + 2.5 : 0);
    const wE = o.cheio ? 188 - esqX - lwE - 4 : dirX - esqX - lwE - 4, wD = 188 - dirX - lwD - 4;
    const la = a ? this.quebra(a[1], tam, "normal", wE) : [], lb = b ? this.quebra(b[1], tam, "normal", wD) : [];
    const h = Math.max(la.length, lb.length, 1) * lh + 3.4 + (o.divisor ? 1.6 : 0);
    this.addCard(c, {
      h,
      draw(f, x, y) {
        const d = f.d, C = PDF.COR;
        let yy = y + (o.divisor ? 1.6 : 0);
        if (o.divisor) { d.setDrawColor(...C.borda); d.setLineWidth(0.25); d.line(x + 4, y + 0.5, x + 184, y + 0.5); }
        const cel = (par, linhas, cx, lw) => {
          if (!par) return;
          f.fonte(tam, "bold"); f.cor(C.texto); d.text(par[0], x + cx, yy + 1.7 + lh * 0.72);
          f.fonte(tam, "normal"); f.cor(C.texto);
          linhas.forEach((l, i) => d.text(l, x + cx + lw, yy + 1.7 + lh * 0.72 + i * lh));
        };
        cel(a, la, esqX, lwE); cel(b, lb, dirX, lwD);
      }
    });
  }

  // bolinha amarela + "Rótulo:" em negrito + texto
  ponto(c, rotulo, texto) {
    const tam = 9.6, lh = this.lh(tam), w = 188 - 12 - 4;
    const lw = this.larg(rotulo + " ", tam, "bold");
    const palavras = String(texto || "").split(/\s+/).filter(Boolean);
    const linhas = []; let cur = "", max = w - lw;
    palavras.forEach(p => {
      const t = cur ? cur + " " + p : p;
      if (this.larg(t, tam, "normal") <= max || !cur) cur = t; else { linhas.push(cur); cur = p; max = w; }
    });
    if (cur || !linhas.length) linhas.push(cur);
    this.addCard(c, {
      h: linhas.length * lh + 4,
      draw(f, x, y) {
        const d = f.d, C = PDF.COR;
        d.setFillColor(...C.am); d.circle(x + 5.2, y + 2 + lh * 0.48, 1.05, "F");
        f.fonte(tam, "bold"); f.cor(C.texto); d.text(rotulo, x + 9, y + 2 + lh * 0.72);
        f.fonte(tam, "normal");
        linhas.forEach((l, i) => d.text(l, x + 9 + (i === 0 ? lw : 0), y + 2 + lh * 0.72 + i * lh));
      }
    });
  }

  // linha numerada: título em negrito + descrição(ões) com bolinha amarela
  servico(c, n, titulo, tipo, descricao, alt, keep) {
    const tT = 9.4, tD = 8.5, lhT = this.lh(tT), lhD = this.lh(tD);
    const wT = 188 - 13 - 4, wD = wT - 5;
    const tit = `${titulo || "Serviço"}${tipo ? ` (Intervenção ${tipo})` : ""}`;
    const lt = this.quebra(tit, tT, "bold", wT);
    const paras = String(descricao || "").split(/\n+/).map(s => s.trim()).filter(Boolean).map(p => this.quebra(p, tD, "normal", wD));
    let h = 2.5 + lt.length * lhT + 2.3;
    if (paras.length) h += 0.7 + paras.reduce((t, p) => t + p.length * lhD + 0.5, 0);
    h = Math.max(h, 11);
    this.addCard(c, {
      h, keep: !!keep,
      draw(f, x, y) {
        const d = f.d, C = PDF.COR;
        if (alt) { d.setFillColor(...C.alt); d.rect(x + 0.4, y, 187.2, h, "F"); }
        d.setFillColor(...C.escuro); d.roundedRect(x + 3.5, y + 2.4, 6.4, 6.4, 1.2, 1.2, "F");
        f.fonte(9.2, "bold"); f.cor(C.branco); d.text(String(n), x + 6.7, y + 6.9, { align: "center" });
        f.fonte(tT, "bold"); f.cor(C.texto);
        lt.forEach((l, i) => d.text(l, x + 13, y + 2.5 + lhT * 0.74 + i * lhT));
        let yy = y + 2.5 + lt.length * lhT + 0.7;
        paras.forEach(p => {
          d.setFillColor(...C.am); d.circle(x + 15, yy + lhD * 0.45, 0.95, "F");
          f.fonte(tD, "normal"); f.cor(C.mudo);
          p.forEach((l, i) => d.text(l, x + 18, yy + lhD * 0.72 + i * lhD));
          yy += p.length * lhD + 0.5;
        });
      }
    });
  }

  // caixa de destaque com o ícone "i" (próxima troca, observações…)
  aviso(texto) {
    const c = this.novoCard();
    const tam = 9, lh = this.lh(tam), w = 188 - 16 - 4;
    const ls = this.quebra(texto, tam, "bold", w);
    this.addCard(c, {
      h: Math.max(ls.length * lh + 5.5, 11),
      draw(f, x, y, h) {
        const d = f.d, C = PDF.COR;
        f.img("info", x + 3.2, y + 2.6, 6.2, 6.2);
        f.fonte(tam, "bold"); f.cor(C.texto);
        ls.forEach((l, i) => d.text(l, x + 12.5, y + 2.8 + lh * 0.72 + i * lh));
      }
    });
    this.fimCard();
  }

  grupoPecas(c, texto) {
    const tam = 9, lh = this.lh(tam), w = 188 - 14 - 3;
    const ls = this.quebra(texto, tam, "bold", w);
    this.addCard(c, {
      h: ls.length * lh + 3.6, keep: true,
      draw(f, x, y, h) {
        const d = f.d, C = PDF.COR;
        d.setFillColor(...C.alt); d.rect(x + 0.4, y, 187.2, h, "F");
        const cy = y + h / 2;
        d.setFillColor(...C.escuro); d.circle(x + 6.2, cy - 1.0, 1.25, "F"); d.roundedRect(x + 4.3, cy + 0.5, 3.8, 2.4, 1, 1, "F");
        f.fonte(tam, "bold"); f.cor(C.texto);
        ls.forEach((l, i) => d.text(l, x + 11.5, y + 1.8 + lh * 0.72 + i * lh));
      }
    });
  }
  itemPeca(c, texto) {
    const tam = 8.8, lh = this.lh(tam), w = 188 - 18 - 4;
    const ls = this.quebra(texto, tam, "normal", w);
    this.addCard(c, {
      h: ls.length * lh + 1.8,
      draw(f, x, y) {
        const d = f.d, C = PDF.COR;
        d.setFillColor(...C.am); d.circle(x + 7, y + 0.9 + lh * 0.45, 0.95, "F");
        f.fonte(tam, "normal"); f.cor(C.texto);
        ls.forEach((l, i) => d.text(l, x + 11, y + 0.9 + lh * 0.72 + i * lh));
      }
    });
  }

  // tabela financeira
  finLinha(c, rotulo, valor) {
    this.addCard(c, {
      h: 7.4,
      draw(f, x, y) {
        const d = f.d, C = PDF.COR;
        d.setDrawColor(...C.borda); d.setLineWidth(0.25); d.line(x + 0.4, y + 7.4, x + 187.6, y + 7.4);
        d.line(x + 130, y, x + 130, y + 7.4);
        f.fonte(9.6, "normal"); f.cor(C.texto); d.text(rotulo, x + 5, y + 5);
        d.text(valor, x + 184, y + 5, { align: "right" });
      }
    });
  }
  finTotal(c, rotulo, valor) {
    this.addCard(c, {
      h: 11.5,
      draw(f, x, y) {
        const d = f.d, C = PDF.COR;
        d.setFillColor(...C.am); d.rect(x + 0.4, y, 187.2, 11.5, "F");
        f.img("check", x + 3.2, y + 2.4, 6.8, 6.8);
        f.fonte(11.5, "bold"); f.cor(C.escuro); d.text(rotulo, x + 13, y + 7.6);
        f.fonte(14, "bold"); d.text(valor, x + 184, y + 7.9, { align: "right" });
      }
    });
  }

  // item de orçamento: nº, descrição, detalhe e subtotal à direita
  itemOrc(c, n, descricao, detalhe, subtotal, alt) {
    const tT = 9.4, tD = 8.3, lhT = this.lh(tT), lhD = this.lh(tD), wT = 188 - 13 - 42;
    const lt = this.quebra(descricao || "-", tT, "bold", wT);
    const h = Math.max(2.5 + lt.length * lhT + lhD + 3, 11);
    this.addCard(c, {
      h,
      draw(f, x, y) {
        const d = f.d, C = PDF.COR;
        if (alt) { d.setFillColor(...C.alt); d.rect(x + 0.4, y, 187.2, h, "F"); }
        d.setFillColor(...C.escuro); d.roundedRect(x + 3.5, y + 2.4, 6.4, 6.4, 1.2, 1.2, "F");
        f.fonte(9.2, "bold"); f.cor(C.branco); d.text(String(n), x + 6.7, y + 6.9, { align: "center" });
        f.fonte(tT, "bold"); f.cor(C.texto);
        lt.forEach((l, i) => d.text(l, x + 13, y + 2.5 + lhT * 0.74 + i * lhT));
        f.fonte(tD, "normal"); f.cor(C.mudo); d.text(detalhe, x + 13, y + 2.5 + lt.length * lhT + lhD * 0.75);
        f.fonte(10.5, "bold"); f.cor(C.texto); d.text(subtotal, x + 184, y + 7, { align: "right" });
      }
    });
  }

  // par de fotos antes / depois
  fotoPar(c, a, b) {
    const colW = 88, maxH = 62, gap = 6;
    const med = dado => {
      if (!dado) return null;
      const p = this.d.getImageProperties(dado);
      const k = Math.min(colW / p.width, maxH / p.height);
      return { dado, fmt: p.fileType || "JPEG", w: p.width * k, h: p.height * k };
    };
    const A = med(a), B = med(b);
    const h = Math.max(A ? A.h : 0, B ? B.h : 0) + 9;
    this.addCard(c, {
      h,
      draw(f, x, y) {
        const d = f.d, C = PDF.COR;
        f.fonte(7.8, "bold");
        if (A) { f.cor(C.vermelho); d.text("ANTES", x + 4, y + 3.8); d.addImage(A.dado, A.fmt, x + 4, y + 5.2, A.w, A.h); }
        if (B) { f.cor(C.verde); d.text("DEPOIS", x + 4 + colW + gap, y + 3.8); d.addImage(B.dado, B.fmt, x + 4 + colW + gap, y + 5.2, B.w, B.h); }
      }
    });
  }

  // ---- moldura de cada página ----
  moldura(pg, total) {
    const d = this.d, W = PDF.W, C = PDF.COR, A = this.A;
    const hh = pg === 1 ? this.hdrH : this.cmpH;
    if (pg === 1) {
      // cabeçalho completo
      if (A.header) d.addImage(A.header.data, "JPEG", 0, 0, W, this.hdrH, "i_header", "FAST");
      else { d.setFillColor(...C.escuro); d.rect(0, 0, W, this.hdrH, "F"); }
      // logo à esquerda; nome centralizado na parte cinza
      const lg = Math.min(29, this.hdrH - 6);
      if (A.logo) d.addImage(A.logo.data, "PNG", 9, (this.hdrH - lg) / 2, lg, lg, "i_logo", "FAST");
      if (A.nome) {
        const p = d.getImageProperties(A.nome.data), nh = Math.min(this.hdrH - 8, 80 * p.height / p.width), nw = nh * p.width / p.height;
        d.addImage(A.nome.data, "PNG", (W - nw) / 2, (this.hdrH - nh) / 2, nw, nh, "i_nome", "FAST");
      }
    } else {
      // cabeçalho compacto: mesmo estilo (centro cinza, laterais pretas com faixas), logo + nome centralizados
      const sk = hh * 0.9, cinza = [92, 96, 104], pre = [11, 12, 15];
      d.setFillColor(...cinza); d.rect(0, 0, W, hh, "F");
      const par = (x, w, col) => { d.setFillColor(...col); d.lines([[w, 0], [-sk, hh], [-w, 0]], x, 0, [1, 1], "F", true); };
      d.setFillColor(...pre);
      d.lines([[32, 0], [-sk, hh], [-(32 - sk), 0]], 0, 0, [1, 1], "F", true);
      par(30, 2.4, [214, 172, 0]); par(32.6, 7, C.am); par(40.8, 1.2, [176, 179, 186]); par(43, 2.8, C.am); par(46.6, 1, [120, 123, 130]); par(48.4, 1.4, [176, 179, 186]);
      const bt = W - 12;                                           // início (no topo) do bloco preto da direita
      par(bt - 11, 7, C.am); par(bt - 14.5, 1.2, [176, 179, 186]); par(bt - 19, 2.8, C.am); par(bt - 21.5, 1, [120, 123, 130]); par(bt - 7 + 8.3, 2.4, [214, 172, 0]);
      d.setFillColor(...pre);
      d.lines([[W - bt, 0], [0, hh], [bt - sk - W, 0]], bt, 0, [1, 1], "F", true);
      const lg = 13.4, nh = 12;
      if (A.logo) d.addImage(A.logo.data, "PNG", 6, (hh - lg) / 2, lg, lg, "i_logo", "FAST");
      if (A.nome) { const p = d.getImageProperties(A.nome.data), nw = nh * p.width / p.height; d.addImage(A.nome.data, "PNG", (W - nw) / 2, (hh - nh) / 2, nw, nh, "i_nome", "FAST"); }
    }
    // barra de título
    const y0 = hh;
    d.setFillColor(...C.escuro); d.rect(0, y0, W, this.barH, "F");
    d.setFillColor(...C.am);
    d.lines([[7, 0], [-4, this.barH], [-3, 0]], 0, y0, [1, 1], "F", true);            // faixa esquerda
    d.lines([[48, 0], [0, this.barH], [-53, 0]], 162 + 5, y0, [1, 1], "F", true);      // bloco direito
    this.fonte(15, "bolditalic"); this.cor(C.branco);
    d.text(this.titulo, PDF.M + 3, y0 + 7.7);
    const pn = String(pg).padStart(2, "0") + " / " + String(total).padStart(2, "0");
    this.fonte(11.5, "bold"); this.cor(C.escuro); d.text(pn, W - PDF.M - 3, y0 + 7.4, { align: "right" });
    // rodapé
    const fy = PDF.H - this.ftrH;
    if (A.footer) d.addImage(A.footer.data, "JPEG", 0, fy, W, this.ftrH, "i_footer", "FAST");
    else { d.setFillColor(...C.escuro); d.rect(0, fy, W, this.ftrH, "F"); }
    const O = window.CFG.OFICINA;
    // frases do rodapé (1 a 3): dividem o espaço igualmente; se forem longas, diminuem a letra e, se preciso, quebram em 2 linhas
    const pal = (O.frases || []).map(x => String(x || "").trim()).filter(Boolean).slice(0, 3);
    const x0 = 40, x1 = W - 40, n = pal.length || 1, slot = (x1 - x0) / n;
    this.cor(C.branco);
    pal.forEach((p, i) => {
      const x = x0 + i * slot, w = slot - (n > 1 ? 7 : 0);
      let tam = 10;
      while (tam > 7.5 && this.larg(p, tam, "bold") > w) tam -= 0.5;
      if (this.larg(p, tam, "bold") <= w) { this.fonte(tam, "bold"); d.text(p, x + slot / 2 - (n > 1 ? 3.5 : 0) / 2 * 0, fy + 7.4, { align: "center" }); }
      else {
        const ls = this.quebra(p, 7.5, "bold", w).slice(0, 2);
        this.fonte(7.5, "bold");
        ls.forEach((l, k) => d.text(l, x + slot / 2, fy + (ls.length > 1 ? 4.9 + k * 3.1 : 7.4), { align: "center" }));
      }
      if (i > 0) { d.setFillColor(...C.am); d.rect(x - 3.5, fy + 2.6, 0.6, 6.6, "F"); }
    });
    this.fonte(7, "normal"); this.cor([200, 200, 205]);
    d.text(`${O.endereco} • ${O.cidade} • ${O.telefone}`, W / 2, fy + 12.3, { align: "center" });
  }

  // ---- paginação ----
  paginar() {
    const pgs = [[]]; let y = this.topo(0);
    const its = this.itens;
    for (let i = 0; i < its.length; i++) {
      const it = its[i];
      let need = it.h;
      if (it.keep && its[i + 1]) need += its[i + 1].h;
      if (y + need > this.bottom && y > this.topo(pgs.length - 1) + 0.01) { pgs.push([]); y = this.topo(pgs.length - 1); }
      if (it.gap && y === this.topo(pgs.length - 1)) continue;
      pgs[pgs.length - 1].push({ it, y });
      y += it.h;
    }
    return pgs;
  }

  render() {
    const pgs = this.paginar(), total = pgs.length, d = this.d, C = PDF.COR;
    pgs.forEach((pg, pi) => {
      if (pi > 0) d.addPage();
      this.moldura(pi + 1, total);
      // fundo dos cartões (um por trecho contínuo na página)
      for (let i = 0; i < pg.length;) {
        const e = pg[i];
        if (!e.it.card) { i++; continue; }
        let j = i;
        while (j + 1 < pg.length && pg[j + 1].it.card === e.it.card) j++;
        const y0 = e.y, y1 = pg[j].y + pg[j].it.h;
        const fill = e.it.cardFill || C.card;
        d.setFillColor(...fill); d.setDrawColor(...C.borda); d.setLineWidth(0.3);
        d.roundedRect(PDF.M, y0, 188, y1 - y0, 2.2, 2.2, "FD");
        i = j + 1;
      }
      pg.forEach(e => e.it.draw(this, PDF.M, e.y, e.it.h));
      // contorno dos cartões por cima das linhas alternadas
      for (let i = 0; i < pg.length;) {
        const e = pg[i];
        if (!e.it.card) { i++; continue; }
        let j = i;
        while (j + 1 < pg.length && pg[j + 1].it.card === e.it.card) j++;
        d.setDrawColor(...C.borda); d.setLineWidth(0.3);
        d.roundedRect(PDF.M, e.y, 188, pg[j].y + pg[j].it.h - e.y, 2.2, 2.2, "S");
        i = j + 1;
      }
    });
    return this;
  }
}
