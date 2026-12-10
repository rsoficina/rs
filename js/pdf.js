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
    logo: "assets/logo_rs.png", header: "assets/pdf/header.jpg", footer: "assets/pdf/footer.jpg",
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

  // ---------- tela "PDF pronto": WhatsApp do cliente, compartilhar, abrir, baixar ----------
  entregar(F, nome, ctx = {}) {
    const blob = F.d.output("blob");
    const url = URL.createObjectURL(blob);
    const file = new File([blob], nome, { type: "application/pdf" });
    const podeCompartilhar = !!(navigator.canShare && navigator.canShare({ files: [file] }));
    const cli = ctx.cliente || {};
    const tel = PDF.telWhats(cli.telefone);
    const primeiro = String(cli.nome || "").trim().split(/\s+/)[0] || "cliente";
    let linkDrive = null;

    openModal({
      title: "PDF pronto",
      body: `<p class="muted small" style="margin-top:0">${esc(nome)}</p>
        <div class="row" style="flex-direction:column;align-items:stretch">
          ${tel
            ? `<button type="button" class="btn primary" id="pdf-wa">Enviar no WhatsApp de ${esc(primeiro)}</button>`
            : `<p class="small muted" style="margin:0">${cli.telefone ? "O telefone do cliente parece incompleto (falta o DDD)." : "Cadastre o telefone do cliente para enviar direto pelo WhatsApp."}</p>`}
          ${podeCompartilhar ? `<button type="button" class="btn" id="pdf-share">Compartilhar o arquivo…</button>` : ""}
          <a class="btn" href="${url}" target="_blank" rel="noopener">Abrir / visualizar</a>
          <a class="btn" href="${url}" download="${esc(nome)}">Baixar arquivo</a>
        </div>
        ${tel ? `<p class="small muted" style="margin-bottom:0">O WhatsApp envia o PDF como link (o arquivo fica salvo no seu Drive).</p>` : ""}`,
      buttons: [{ label: "Fechar" }],
      onOpen: (box, fechar) => {
        const sh = $("#pdf-share", box);
        if (sh) sh.onclick = async () => { try { await navigator.share({ files: [file], title: nome }); } catch (e) { /* cancelado */ } };
        const wa = $("#pdf-wa", box);
        if (wa) wa.onclick = async () => {
          try {
            if (!linkDrive) {
              busy(true, "Enviando o PDF para o Drive…");
              const dataUrl = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(blob); });
              const j = await API.call("uploadPdf", { dataUrl, name: nome });
              linkDrive = j.url;
            }
            const msg = `Olá, ${primeiro}! Segue ${ctx.rotulo || "o documento"}${ctx.veiculo ? " do " + ctx.veiculo : ""} — Manutenção Automotiva RS:\n${linkDrive}`;
            const href = `https://wa.me/${tel}?text=${encodeURIComponent(msg)}`;
            busy(false);
            fechar();
            openModal({
              title: "Tudo pronto",
              body: `<p style="margin-top:0">O PDF foi salvo no Drive. Toque no botão para abrir a conversa com <b>${esc(cli.nome)}</b> no WhatsApp; a mensagem já vai com o link.</p>
                <a class="btn primary block" href="${href}" target="_blank" rel="noopener">Abrir WhatsApp</a>`,
              buttons: [{ label: "Fechar" }]
            });
          } catch (e) { busy(false); toast(e.message, "err"); }
        };
      }
    });
  },

  // ---------------------------------------------------------------
  //  NOTA DE SERVIÇO
  // ---------------------------------------------------------------
  async nota(os) {
    const cli = API.cliente(os.clienteId) || {}, vei = API.veiculo(os.veiculoId) || {};
    const F = await PDF.nova("RELATÓRIO TÉCNICO DE SERVIÇOS");

    // identificação
    F.secao("IDENTIFICAÇÃO DO VEÍCULO", "car");
    const c1 = F.novoCard();
    const esq = [["Cliente:", cli.nome || "-"], ["Veículo:", PDF.veiculoLinha(vei) || "-"]];
    if (vei.transmissao) esq.push(["Transmissão:", vei.transmissao]);
    if (vei.cor) esq.push(["Cor:", vei.cor]);
    const dir = [];
    if (cli.telefone) dir.push(["Telefone:", cli.telefone]);
    dir.push(["Placa:", vei.placa || "-"]);
    dir.push(["Quilometragem:", PDF.kmTxt(os.km || vei.km) || "-"]);
    // alinha: a placa fica na linha do veículo e o KM na linha seguinte
    const par = [];
    par.push([esq[0], cli.telefone ? dir[0] : null]);
    par.push([esq[1], dir[cli.telefone ? 1 : 0]]);
    par.push([esq[2] || null, dir[cli.telefone ? 2 : 1]]);
    for (let i = 3; i < esq.length; i++) par.push([esq[i], null]);
    par.forEach(([a, b]) => { if (a || b) F.dados(c1, a, b); });
    if (vei.obs) F.dados(c1, ["Observações:", vei.obs], null, { cheio: true });
    F.dados(c1, ["Data de entrada:", fmtData(os.entrada) || "-"],
      (os.execIni || os.execFim) ? ["Período de execução:", os.execIni && os.execFim ? `${fmtData(os.execIni)} a ${fmtData(os.execFim)}` : fmtData(os.execIni || os.execFim)] : null,
      { divisor: true });
    F.fimCard();

    // diagnóstico
    F.secao("DIAGNÓSTICO E QUEIXA PRINCIPAL", "lupa");
    const c2 = F.novoCard();
    F.ponto(c2, "Relato do Cliente:", os.queixa || "-");
    if (os.diagnostico) F.ponto(c2, "Diagnóstico técnico:", os.diagnostico);
    F.fimCard();

    // serviços executados
    const servs = os.servicos || [];
    const normais = servs.filter(s => !s.cortesia), cortesias = servs.filter(s => s.cortesia);
    let n = 0;
    if (normais.length) {
      F.secao("SERVIÇOS EXECUTADOS", "gear");
      const c = F.novoCard();
      normais.forEach((s, i) => F.servico(c, ++n, s.titulo, s.tipo, false, s.descricao, i % 2 === 1));
      F.fimCard();
    }
    if (os.proxTroca) { F.aviso(os.proxTroca); }
    if (cortesias.length) {
      F.secao("SERVIÇOS REALIZADOS COMO CORTESIA", "star");
      const c = F.novoCard();
      cortesias.forEach((s, i) => F.servico(c, ++n, s.titulo, s.tipo, true, s.descricao, i % 2 === 1));
      F.fimCard();
    }

    // peças
    const pecas = os.pecas || [];
    if (pecas.length) {
      F.secao("PEÇAS E INSUMOS UTILIZADOS", "box");
      const c = F.novoCard();
      [
        ["Cliente - aquisição local", "Peças Fornecidas pelo Cliente — Aquisição Local"],
        ["Cliente - aquisição online", "Peças Fornecidas pelo Cliente — Aquisição Online (Internet)"],
        ["Oficina (cortesia)", "Peças e Insumos — Oficina (Cortesia)"],
        ["Oficina (cobrada)", "Peças e Insumos — Oficina (Cobrados)"]
      ].forEach(([chave, rot]) => {
        const itens = pecas.filter(p => p.origem === chave && String(p.descricao || "").trim());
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
    F.finLinha(cf, "Valor Total de Mão de Obra (Tabela)", brl(mo));
    if (pct > 0) F.finLinha(cf, `${os.descLabel || "Desconto"} (${String(pct).replace(".", ",")}%)`, "- " + brl(desc));
    F.finLinha(cf, pv > 0 ? "Peças e Fluidos cobrados" : "Peças e Fluidos (fornecidos pelo cliente / cortesia)", brl(pv));
    F.finTotal(cf, "VALOR FINAL A PAGAR", brl(os.total != null && os.total !== "" ? os.total : mo - desc + pv));
    F.fimCard();

    PDF.entregar(F.render(), PDF.nomeArquivo("Nota", os.numero, cli.nome), { cliente: cli, rotulo: "a nota de serviço", veiculo: nomeVeiculo(vei) });
  },

  // ---------------------------------------------------------------
  //  ORÇAMENTO
  // ---------------------------------------------------------------
  async orcamento(o) {
    const cli = API.cliente(o.clienteId) || {}, vei = API.veiculo(o.veiculoId) || {};
    const F = await PDF.nova(`ORÇAMENTO Nº ${o.numero || ""}`);

    F.secao("IDENTIFICAÇÃO", "car");
    const c1 = F.novoCard();
    F.dados(c1, ["Cliente:", cli.nome || "-"], cli.telefone ? ["Telefone:", cli.telefone] : null);
    F.dados(c1, ["Veículo:", PDF.veiculoLinha(vei) || "-"], ["Placa:", vei.placa || "-"]);
    F.dados(c1, vei.transmissao ? ["Transmissão:", vei.transmissao] : null, ["Quilometragem:", PDF.kmTxt(o.km || vei.km) || "-"]);
    F.dados(c1, ["Data:", fmtData(o.data) || "-"], o.validade ? ["Válido até:", fmtData(o.validade)] : null, { divisor: true });
    F.fimCard();

    F.secao("ITENS DO ORÇAMENTO", "gear");
    const c2 = F.novoCard();
    let bruto = 0;
    (o.itens || []).forEach((it, i) => {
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

    if (o.obs) F.aviso(o.obs);
    if (o.validade) F.aviso(`Orçamento válido até ${fmtData(o.validade)}. Valores sujeitos a alteração após essa data.`);

    PDF.entregar(F.render(), PDF.nomeArquivo("Orcamento", o.numero, cli.nome), { cliente: cli, rotulo: "o orçamento", veiculo: nomeVeiculo(vei) });
  },

  // ---------------------------------------------------------------
  //  RELATÓRIO DE REPAROS (fotos antes / depois)
  // ---------------------------------------------------------------
  async relatorio(rel, aoProgresso) {
    const os = API.porId("Ordens", rel.osId) || {};
    const cli = API.cliente(os.clienteId) || {}, vei = API.veiculo(os.veiculoId) || {};
    const F = await PDF.nova((rel.titulo || "RELATÓRIO DE REPAROS").toUpperCase());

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
    F.dados(c1, ["Cliente:", cli.nome || "-"], ["Ordem de serviço:", os.numero || "-"]);
    F.dados(c1, ["Veículo:", PDF.veiculoLinha(vei) || "-"], ["Placa:", vei.placa || "-"]);
    F.dados(c1, ["Data do relatório:", fmtData(rel.data) || "-"], num(os.km) ? ["Quilometragem:", PDF.kmTxt(os.km)] : null);
    F.fimCard();

    F.secao("REGISTRO DOS REPAROS", "gear");
    (rel.reparos || []).forEach((r, i) => {
      const c = F.novoCard();
      F.servico(c, i + 1, r.titulo || "Reparo", "", false, r.descricao, false, (r.antes || []).length + (r.depois || []).length > 0);
      const A = r.antes || [], P = r.depois || [];
      for (let j = 0; j < Math.max(A.length, P.length); j++) {
        F.fotoPar(c, A[j] ? dados.get(A[j]) : null, P[j] ? dados.get(P[j]) : null);
      }
      F.fimCard();
    });
    if (rel.obs) F.aviso(rel.obs);

    PDF.entregar(F.render(), PDF.nomeArquivo("Relatorio", os.numero, cli.nome), { cliente: cli, rotulo: "o relatório de reparos", veiculo: nomeVeiculo(vei) });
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
    this.top = this.hdrH + this.barH + 5;
    this.bottom = PDF.H - this.ftrH - 4;
  }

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
  servico(c, n, titulo, tipo, cortesia, descricao, alt, keep) {
    const tT = 9.4, tD = 8.5, lhT = this.lh(tT), lhD = this.lh(tD);
    const wT = 188 - 13 - 4, wD = wT - 5;
    const tit = `${titulo || "Serviço"}${tipo ? ` (Intervenção ${tipo})` : ""}${cortesia ? " — CORTESIA" : ""}`;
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
    // cabeçalho
    if (A.header) d.addImage(A.header.data, "JPEG", 0, 0, W, this.hdrH, "i_header", "FAST");
    else { d.setFillColor(...C.escuro); d.rect(0, 0, W, this.hdrH, "F"); }
    if (A.logo) d.addImage(A.logo.data, "PNG", 8, (this.hdrH - 29) / 2, 29, 29, "i_logo", "FAST");
    this.cor(C.branco);
    this.fonte(18, "bolditalic"); d.text("MANUTENÇÃO", 47, 16);
    this.fonte(18, "bolditalic");
    const wA = this.larg("AUTOMOTIVA ", 18, "bolditalic");
    d.text("AUTOMOTIVA ", 47, 25.5);
    this.cor(C.am); d.text("RS", 47 + wA, 25.5);
    this.cor(C.branco); this.fonte(8.6, "italic"); d.text("Seu veículo sempre em boas mãos", 47, 32);
    // barra de título
    const y0 = this.hdrH;
    d.setFillColor(...C.escuro); d.rect(0, y0, W, this.barH, "F");
    d.setFillColor(...C.am);
    d.lines([[7, 0], [-4, this.barH], [-3, 0]], 0, y0, [1, 1], "F", true);            // faixa esquerda
    d.lines([[48, 0], [0, this.barH], [-53, 0]], 162 + 5, y0, [1, 1], "F", true);      // bloco direito
    this.fonte(15, "bolditalic"); this.cor(C.branco);
    d.text(this.titulo, 14, y0 + 7.7);
    const pn = String(pg).padStart(2, "0") + " / " + String(total).padStart(2, "0");
    this.fonte(11.5, "bold"); this.cor(C.escuro); d.text(pn, W - 7, y0 + 7.4, { align: "right" });
    // rodapé
    const fy = PDF.H - this.ftrH;
    if (A.footer) d.addImage(A.footer.data, "JPEG", 0, fy, W, this.ftrH, "i_footer", "FAST");
    else { d.setFillColor(...C.escuro); d.rect(0, fy, W, this.ftrH, "F"); }
    const O = window.CFG.OFICINA;
    this.fonte(10, "bold"); this.cor(C.branco);
    const pal = ["Qualidade", "Confiança", "Desempenho"];
    const xs = [78, 113, 150];
    pal.forEach((p, i) => d.text(p, xs[i], fy + 7.4));
    d.setFillColor(...C.am); d.rect(xs[1] - 5.5, fy + 3.2, 0.6, 5.2, "F"); d.rect(xs[2] - 5.5, fy + 3.2, 0.6, 5.2, "F");
    this.fonte(7, "normal"); this.cor([200, 200, 205]);
    d.text(`${O.endereco} • ${O.cidade} • ${O.telefone}`, 78, fy + 12.3);
  }

  // ---- paginação ----
  paginar() {
    const pgs = [[]]; let y = this.top;
    const its = this.itens;
    for (let i = 0; i < its.length; i++) {
      const it = its[i];
      let need = it.h;
      if (it.keep && its[i + 1]) need += its[i + 1].h;
      if (y + need > this.bottom && y > this.top + 0.01) { pgs.push([]); y = this.top; }
      if (it.gap && y === this.top) continue;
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
