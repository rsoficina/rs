// ============ geração de PDFs (jsPDF, tudo no navegador, sem custo) ============
const PDF = {
  logo: null,
  AMARELO: [255, 209, 0],
  CINZA: [163, 163, 163],

  async carregarLogo() {
    if (PDF.logo) return PDF.logo;
    try {
      const r = await fetch("assets/logo_rs.png");
      const b = await r.blob();
      PDF.logo = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); });
    } catch (e) { PDF.logo = null; }
    return PDF.logo;
  },

  async novo() {
    if (!(window.jspdf && window.jspdf.jsPDF)) throw new Error("A biblioteca de PDF não carregou. Verifique a internet e recarregue a página.");
    const logo = await PDF.carregarLogo();
    return new Doc(logo);
  },

  nomeArquivo(prefixo, ...partes) {
    const limpo = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "");
    return [prefixo, ...partes.map(limpo).filter(Boolean)].join("_") + ".pdf";
  },

  veiculoLinha(v) {
    if (!v) return "";
    const base = [v.marca, v.modelo].filter(Boolean).join(" ");
    return base + (v.ano ? ` (Ano ${v.ano})` : "");
  },
  kmTxt(km) { return num(km) ? num(km).toLocaleString("pt-BR") + " km" : ""; },

  // mostra o PDF pronto com botões de compartilhar / abrir / baixar
  entregar(doc, nome) {
    const blob = doc.d.output("blob");
    const url = URL.createObjectURL(blob);
    const file = new File([blob], nome, { type: "application/pdf" });
    const podeCompartilhar = !!(navigator.canShare && navigator.canShare({ files: [file] }));
    openModal({
      title: "PDF pronto",
      body: `<p class="muted small" style="margin-top:0">${esc(nome)}</p>
        <div class="row" style="flex-direction:column;align-items:stretch">
          ${podeCompartilhar ? `<button type="button" class="btn primary" id="pdf-share">Compartilhar (WhatsApp, e-mail…)</button>` : ""}
          <a class="btn ${podeCompartilhar ? "" : "primary"}" href="${url}" target="_blank" rel="noopener">Abrir / visualizar</a>
          <a class="btn" href="${url}" download="${esc(nome)}">Baixar arquivo</a>
        </div>`,
      buttons: [{ label: "Fechar" }],
      onOpen: box => {
        const b = $("#pdf-share", box);
        if (b) b.onclick = async () => {
          try { await navigator.share({ files: [file], title: nome }); } catch (e) { /* cancelado */ }
        };
      }
    });
  },

  // ---------------------------------------------------------------
  //  4) NOTA DE SERVIÇO (igual ao modelo da oficina)
  // ---------------------------------------------------------------
  async nota(os) {
    const cli = API.cliente(os.clienteId) || {}, vei = API.veiculo(os.veiculoId) || {};
    const D = await PDF.novo();
    const servs = (os.servicos || []);
    const normais = servs.filter(s => !s.cortesia), cortesias = servs.filter(s => s.cortesia);

    D.titulo("IDENTIFICAÇÃO DO VEÍCULO");
    D.linha(`Cliente: ${cli.nome || "-"}`, true);
    D.linha(`Veículo: ${PDF.veiculoLinha(vei) || "-"}`, true);
    if (vei.cor) D.linha(`Cor: ${vei.cor}`, true);
    if (vei.obs) D.linha(`Observações do veículo: ${vei.obs}`, true);
    D.linha(`Placa: ${vei.placa || "-"}`, true);
    D.linha(`Quilometragem: ${PDF.kmTxt(os.km || vei.km) || "-"}`, true);
    D.linha(`Data de entrada do veículo: ${fmtData(os.entrada) || "-"}`, true);
    if (os.execIni || os.execFim) {
      const per = os.execIni && os.execFim ? `${fmtData(os.execIni)} a ${fmtData(os.execFim)}` : fmtData(os.execIni || os.execFim);
      D.linha(`Período de execução dos serviços: ${per}`, true);
    }
    D.espaco(3);

    D.titulo("DIAGNÓSTICO E QUEIXA PRINCIPAL");
    D.par(`• Relato do Cliente: ${os.queixa || "-"}`, { indent: 1 });
    D.espaco(3);

    let n = 0;
    const blocoServico = (s, cortesia) => {
      n++;
      const tipo = s.tipo ? ` (Intervenção ${s.tipo})` : "";
      D.par(`${n}. ${s.titulo || "Serviço"}${tipo}${cortesia ? " — CORTESIA" : ""}`, { bold: true, gap: 0.6 });
      if (s.descricao) D.par("• " + s.descricao, { indent: 3, gap: 1.6 });
    };
    if (normais.length) {
      D.titulo("SERVIÇOS EXECUTADOS");
      normais.forEach(s => blocoServico(s, false));
      if (os.proxTroca) D.par("• " + os.proxTroca, { indent: 3 });
      D.espaco(2);
    }
    if (cortesias.length) {
      D.titulo("SERVIÇOS REALIZADOS COMO CORTESIA");
      cortesias.forEach(s => blocoServico(s, true));
      D.espaco(2);
    }
    if (!normais.length && os.proxTroca) { D.par("• " + os.proxTroca, { indent: 1 }); D.espaco(2); }

    const pecas = os.pecas || [];
    if (pecas.length) {
      D.titulo("PEÇAS E INSUMOS UTILIZADOS");
      const grupos = [
        ["Cliente - aquisição local", "Peças Fornecidas pelo Cliente — Aquisição Local"],
        ["Cliente - aquisição online", "Peças Fornecidas pelo Cliente — Aquisição Online (Internet)"],
        ["Oficina (cortesia)", "Peças e Insumos — Oficina (Cortesia)"],
        ["Oficina (cobrada)", "Peças e Insumos — Oficina (Cobrados)"]
      ];
      grupos.forEach(([chave, rot]) => {
        const itens = pecas.filter(p => p.origem === chave);
        if (!itens.length) return;
        D.par(rot, { bold: true, gap: 0.6 });
        itens.forEach(p => D.par("• " + p.descricao + (chave === "Oficina (cortesia)" ? ": Cortesia" : ""), { indent: 1, gap: 0.6 }));
        D.espaco(1.5);
      });
      D.espaco(1.5);
    }

    D.titulo("RESUMO FINANCEIRO E FECHAMENTO");
    const mo = num(os.maoObra), pct = num(os.descPct), desc = mo * pct / 100, pv = num(os.pecasValor);
    D.linha(`Valor Total de Mão de Obra (Tabela): ${brl(mo)}`);
    if (pct > 0) D.linha(`${os.descLabel || "Desconto"} (${String(pct).replace(".", ",")}%): - ${brl(desc)}`);
    if (pv > 0) D.linha(`Peças e Fluidos cobrados: ${brl(pv)}`);
    else D.linha("Peças e Fluidos: Fornecidos pelo cliente / Cortesia da oficina (R$ 0,00)");
    D.espaco(2);
    D.par(`VALOR FINAL A PAGAR: ${brl(os.total != null && os.total !== "" ? os.total : mo - desc + pv)}`, { bold: true, size: 12 });

    D.fechar();
    PDF.entregar(D, PDF.nomeArquivo("Nota", os.numero, cli.nome));
  },

  // ---------------------------------------------------------------
  //  3) ORÇAMENTO
  // ---------------------------------------------------------------
  async orcamento(o) {
    const cli = API.cliente(o.clienteId) || {}, vei = API.veiculo(o.veiculoId) || {};
    const D = await PDF.novo();
    const d = D.d, M = D.M;

    d.setFont("helvetica", "bolditalic"); d.setFontSize(17); d.setTextColor(0, 0, 0);
    d.text(`ORÇAMENTO Nº ${o.numero || ""}`, 105, D.y + 2, { align: "center" });
    D.y += 10;

    D.linha(`Cliente: ${cli.nome || "-"}`, true);
    if (cli.telefone) D.linha(`Telefone: ${cli.telefone}`, true);
    D.linha(`Veículo: ${PDF.veiculoLinha(vei) || "-"}${vei.placa ? "  •  Placa: " + vei.placa : ""}`, true);
    if (num(o.km || vei.km)) D.linha(`Quilometragem: ${PDF.kmTxt(o.km || vei.km)}`, true);
    D.linha(`Data: ${fmtData(o.data)}${o.validade ? "     Válido até: " + fmtData(o.validade) : ""}`, true);
    D.espaco(4);

    // tabela
    const col = [8, 82, 22, 14, 26, 30];               // soma 182
    const xs = []; col.reduce((a, w) => { xs.push(a); return a + w; }, M);
    const cab = () => {
      D.need(9);
      d.setFillColor(...PDF.AMARELO); d.rect(M, D.y, 182, 7.5, "F");
      d.setFont("helvetica", "bold"); d.setFontSize(9); d.setTextColor(0, 0, 0);
      ["#", "Descrição", "Tipo", "Qtd", "Valor unit.", "Subtotal"].forEach((t, i) => {
        const dir = i >= 3;
        d.text(t, dir ? xs[i] + col[i] - 2 : xs[i] + 2, D.y + 5, dir ? { align: "right" } : undefined);
      });
      D.y += 7.5;
    };
    cab();
    let bruto = 0;
    (o.itens || []).forEach((it, i) => {
      const q = num(it.qtd) || 1, v = num(it.valor), sub = q * v; bruto += sub;
      d.setFont("helvetica", "normal"); d.setFontSize(9.5);
      const linhas = d.splitTextToSize(it.descricao || "", col[1] - 4);
      const h = Math.max(7, linhas.length * 4.6 + 2.6);
      if (D.y + h > D.bottom) { D.page(); cab(); }
      d.setTextColor(0, 0, 0);
      d.text(String(i + 1), xs[0] + 2, D.y + 5);
      d.text(linhas, xs[1] + 2, D.y + 5);
      d.text(it.tipo || "", xs[2] + 2, D.y + 5);
      d.text(String(q).replace(".", ","), xs[3] + col[3] - 2, D.y + 5, { align: "right" });
      d.text(brl(v), xs[4] + col[4] - 2, D.y + 5, { align: "right" });
      d.text(brl(sub), xs[5] + col[5] - 2, D.y + 5, { align: "right" });
      d.setDrawColor(200, 200, 200); d.line(M, D.y + h, M + 182, D.y + h);
      D.y += h;
    });

    D.espaco(4);
    D.need(26);
    const pct = num(o.descPct), desc = bruto * pct / 100;
    const direita = (rot, val, forte) => {
      d.setFont("helvetica", forte ? "bold" : "normal"); d.setFontSize(forte ? 13 : 10.5); d.setTextColor(0, 0, 0);
      d.text(rot, M + 182 - 50, D.y, { align: "right" });
      d.text(val, M + 182 - 2, D.y, { align: "right" });
      D.y += forte ? 8 : 6;
    };
    if (pct > 0) { direita("Subtotal:", brl(bruto)); direita(`Desconto (${String(pct).replace(".", ",")}%):`, "- " + brl(desc)); }
    direita("TOTAL:", brl(bruto - desc), true);

    if (o.obs) {
      D.espaco(4);
      D.titulo("OBSERVAÇÕES");
      D.par(o.obs);
    }
    if (o.validade) { D.espaco(4); D.par(`Orçamento válido até ${fmtData(o.validade)}.`, { size: 9 }); }

    D.fechar();
    PDF.entregar(D, PDF.nomeArquivo("Orcamento", o.numero, cli.nome));
  },

  // ---------------------------------------------------------------
  //  5) RELATÓRIO DE REPAROS (com fotos antes/depois)
  // ---------------------------------------------------------------
  async relatorio(rel, aoProgresso) {
    const os = API.porId("Ordens", rel.osId) || {};
    const cli = API.cliente(os.clienteId) || {}, vei = API.veiculo(os.veiculoId) || {};
    const D = await PDF.novo();
    const d = D.d, M = D.M;

    // baixa as fotos que ainda não estão em memória
    const todas = [];
    (rel.reparos || []).forEach(r => { (r.antes || []).forEach(f => todas.push(f)); (r.depois || []).forEach(f => todas.push(f)); });
    const dados = new Map();
    let feitas = 0;
    for (const f of todas) {
      const dado = typeof f === "string" ? await API.foto(f) : (f.dataUrl || await API.foto(f.fileId));
      dados.set(f, dado);
      feitas++;
      if (aoProgresso) aoProgresso(feitas, todas.length);
    }

    d.setFont("helvetica", "bolditalic"); d.setFontSize(17); d.setTextColor(0, 0, 0);
    d.text(rel.titulo ? rel.titulo.toUpperCase() : "RELATÓRIO DE REPAROS", 105, D.y + 2, { align: "center" });
    D.y += 10;

    D.linha(`Cliente: ${cli.nome || "-"}`, true);
    D.linha(`Veículo: ${PDF.veiculoLinha(vei) || "-"}${vei.placa ? "  •  Placa: " + vei.placa : ""}`, true);
    if (num(os.km)) D.linha(`Quilometragem: ${PDF.kmTxt(os.km)}`, true);
    D.linha(`Ordem de serviço: ${os.numero || "-"}     Data do relatório: ${fmtData(rel.data)}`, true);
    D.espaco(4);

    const colW = 88, gap = 6, maxH = 64;
    (rel.reparos || []).forEach((r, i) => {
      D.need(24);
      D.par(`${i + 1}. ${r.titulo || "Reparo"}`, { bold: true, size: 11.5, gap: 0.8 });
      if (r.descricao) D.par(r.descricao, { indent: 3, gap: 2 });

      const A = r.antes || [], P = r.depois || [];
      const linhas = Math.max(A.length, P.length);
      for (let j = 0; j < linhas; j++) {
        const medir = f => {
          if (!f) return null;
          const img = dados.get(f);
          const p = d.getImageProperties(img);
          const esc_ = Math.min(colW / p.width, maxH / p.height);
          return { img, fmt: p.fileType, w: p.width * esc_, h: p.height * esc_ };
        };
        const a = medir(A[j]), b = medir(P[j]);
        const h = Math.max(a ? a.h : 0, b ? b.h : 0) + 7;
        D.need(h + 2);
        d.setFont("helvetica", "bold"); d.setFontSize(8.5);
        if (a) { d.setTextColor(190, 40, 45); d.text("ANTES", M, D.y + 3); d.addImage(a.img, a.fmt, M, D.y + 5, a.w, a.h); }
        if (b) { d.setTextColor(20, 130, 70); d.text("DEPOIS", M + colW + gap, D.y + 3); d.addImage(b.img, b.fmt, M + colW + gap, D.y + 5, b.w, b.h); }
        D.y += h;
      }
      D.espaco(5);
    });

    if (rel.obs) { D.titulo("OBSERVAÇÕES"); D.par(rel.obs); }

    D.fechar();
    PDF.entregar(D, PDF.nomeArquivo("Relatorio", os.numero, cli.nome));
  }
};

// ============ ajudante de desenho de página ============
class Doc {
  constructor(logo) {
    const { jsPDF } = window.jspdf;
    this.d = new jsPDF({ unit: "mm", format: "a4" });
    this.logo = logo;
    this.M = 14; this.top = 54; this.bottom = 268;
    this.y = this.top;
    this.moldura();
  }

  moldura() {
    const d = this.d, O = window.CFG.OFICINA;
    // cabeçalho
    d.setFillColor(...PDF.CINZA); d.rect(0, 0, 210, 44, "F");
    d.setFillColor(...PDF.AMARELO);
    d.triangle(0, 39, 210, 23, 210, 29, "F"); d.triangle(0, 39, 210, 29, 0, 44, "F");
    if (this.logo) d.addImage(this.logo, "PNG", 14, 5, 32, 32);
    d.setTextColor(0, 0, 0);
    d.setFont("helvetica", "bolditalic"); d.setFontSize(21);
    d.text("MANUTENÇÃO", 52, 17);
    d.text("AUTOMOTIVA RS", 52, 28);
    d.setFont("helvetica", "normal"); d.setFontSize(9);
    d.text(O.slogan, 52, 36);
    // rodapé
    d.setFillColor(...PDF.CINZA); d.rect(0, 278, 210, 19, "F");
    d.setFillColor(...PDF.AMARELO); d.triangle(0, 278, 210, 278, 0, 273, "F");
    d.setTextColor(0, 0, 0); d.setFont("helvetica", "normal"); d.setFontSize(9.5);
    d.text(O.endereco, 14, 286); d.text(O.cidade, 14, 291);
    d.text(O.telefone, 196, 288, { align: "right" });
  }

  page() { this.d.addPage(); this.moldura(); this.y = this.top; }
  need(h) { if (this.y + h > this.bottom) this.page(); }
  espaco(mm) { this.y += mm; }

  titulo(t) {
    this.need(12);
    const d = this.d;
    d.setFont("helvetica", "bold"); d.setFontSize(11); d.setTextColor(0, 0, 0);
    d.text(t, this.M, this.y + 4);
    d.setDrawColor(...PDF.AMARELO); d.setLineWidth(0.7); d.line(this.M, this.y + 6, this.M + 36, this.y + 6);
    d.setLineWidth(0.2);
    this.y += 10;
  }

  // parágrafo com quebra automática de linha e de página
  par(txt, o = {}) {
    const d = this.d, size = o.size || 10, ind = (o.indent || 0) * 3;
    d.setFont("helvetica", o.bold ? "bold" : "normal"); d.setFontSize(size); d.setTextColor(0, 0, 0);
    const lh = size * 0.3528 * 1.3;
    const linhas = d.splitTextToSize(String(txt), 182 - ind);
    linhas.forEach(l => {
      this.need(lh);
      d.text(l, this.M + ind, this.y + lh * 0.8);
      this.y += lh;
    });
    this.y += o.gap != null ? o.gap : 1.2;
  }

  // linha curta com marcador (usa o estilo da nota original)
  linha(txt, negrito) { this.par("• " + txt, { bold: !!negrito, indent: 0.5, gap: 0.8 }); }

  fechar() {
    const d = this.d, n = d.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      d.setPage(i);
      d.setFont("helvetica", "normal"); d.setFontSize(8); d.setTextColor(70, 70, 70);
      d.text(`Página ${i} de ${n}`, 105, 273, { align: "center" });
    }
  }
}
