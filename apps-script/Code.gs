/**
 * RS OFICINA — back-end em Google Apps Script
 * ------------------------------------------------------------
 * Este script fica DENTRO da planilha do Google (Extensões > Apps Script).
 * Ele recebe os pedidos do site (GitHub Pages), lê/grava nas abas da planilha
 * e guarda as fotos numa pasta do seu Google Drive.
 *
 * PASSO A PASSO (resumo — o README.md tem o detalhe):
 *  1. Cole este arquivo no editor do Apps Script.
 *  2. Rode a função  setup  (cria as abas e a pasta de fotos).
 *  3. Em "Configurações do projeto" > "Propriedades do script", crie a
 *     propriedade  SENHA  com a senha que você vai digitar no app.
 *  4. Implantar > Nova implantação > App da Web
 *       Executar como: Eu
 *       Quem pode acessar: Qualquer pessoa
 *  5. Copie a URL terminada em /exec e cole no app.
 */

const SCHEMA = {
  Clientes:   ['id', 'nome', 'telefone', 'endereco', 'obs', 'criado'],
  Veiculos:   ['id', 'clienteId', 'marca', 'modelo', 'cor', 'ano', 'placa', 'km', 'obs', 'criado', 'versao', 'transmissao'],
  Servicos:   ['id', 'nome', 'descricao', 'tipo', 'valor', 'criado'],
  Ordens:     ['id', 'numero', 'clienteId', 'veiculoId', 'entrada', 'execIni', 'execFim', 'km', 'queixa',
               'servicos', 'pecas', 'proxTroca', 'maoObra', 'descPct', 'descLabel', 'pecasValor', 'total', 'status', 'criado', 'diagnostico'],
  Orcamentos: ['id', 'numero', 'clienteId', 'veiculoId', 'data', 'validade', 'itens', 'obs', 'descPct', 'total', 'status', 'criado'],
  Agenda:     ['id', 'clienteId', 'veiculoId', 'osId', 'servico', 'entrada', 'prazo', 'status', 'obs', 'criado'],
  Relatorios: ['id', 'osId', 'data', 'titulo', 'reparos', 'obs', 'criado']
};

// colunas que guardam listas (gravadas como JSON dentro da célula)
const JSON_COLS = {
  Ordens: ['servicos', 'pecas'],
  Orcamentos: ['itens'],
  Relatorios: ['reparos']
};

const NOME_PASTA_FOTOS = 'RS Oficina - Fotos';
const NOME_PASTA_PDFS = 'RS Oficina - PDFs enviados';

// ---------------------------------------------------------------
//  Instalação (rode UMA vez)
// ---------------------------------------------------------------
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SCHEMA).forEach(function (nome) {
    const sh = ss.getSheetByName(nome) || ss.insertSheet(nome);
    const cols = SCHEMA[nome];
    sh.getRange(1, 1, 1, cols.length).setNumberFormat('@').setValues([cols])
      .setFontWeight('bold').setBackground('#ffd100').setFontColor('#000000');
    sh.setFrozenRows(1);
    // tudo como TEXTO, para o Google não "corrigir" datas, telefones, placas etc.
    sh.getRange(2, 1, Math.max(sh.getMaxRows() - 1, 1), cols.length).setNumberFormat('@');
  });
  ['Planilha1', 'Sheet1', 'Página1'].forEach(function (n) {
    const s = ss.getSheetByName(n);
    if (s && ss.getSheets().length > 1) ss.deleteSheet(s);
  });
  if (!prop_('SALT')) setProp_('SALT', Utilities.getUuid());
  pastaFotos_();
  pastaPdfs_();
  Logger.log('Pronto! Agora crie a propriedade SENHA (se ainda não criou) e implante como App da Web.');
}

// ---------------------------------------------------------------
//  Entrada HTTP
// ---------------------------------------------------------------
function doGet() {
  return json_({ ok: true, msg: 'API da RS Oficina ativa.' });
}

function doPost(e) {
  let saida;
  try {
    const req = JSON.parse(e.postData.contents);
    saida = rotear_(req);
  } catch (err) {
    saida = { ok: false, erro: String(err && err.message ? err.message : err) };
  }
  return json_(saida);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function rotear_(req) {
  if (req.action === 'login') {
    const senha = prop_('SENHA');
    if (!senha) return { ok: false, erro: 'Crie a propriedade SENHA nas configurações do projeto do Apps Script.' };
    if (String(req.pin) !== String(senha)) {
      Utilities.sleep(1200);                       // atrapalha tentativa de adivinhar a senha
      return { ok: false, erro: 'Senha incorreta.' };
    }
    if (!prop_('SALT')) setProp_('SALT', Utilities.getUuid());
    return { ok: true, token: token_() };
  }

  if (!prop_('SENHA') || req.token !== token_()) return { ok: false, erro: 'nao_autorizado' };

  switch (req.action) {
    case 'ping':
      return { ok: true };
    case 'loadAll': {
      const data = {};
      Object.keys(SCHEMA).forEach(function (n) { data[n] = ler_(n); });
      return { ok: true, data: data };
    }
    case 'save':
      return comTrava_(function () { return { ok: true, row: salvar_(req.table, req.row) }; });
    case 'remove':
      return comTrava_(function () { remover_(req.table, req.id); return { ok: true }; });
    case 'uploadPhoto':
      return { ok: true, fileId: enviarFoto_(req.dataUrl, req.name) };
    case 'getPhoto':
      return { ok: true, dataUrl: lerFoto_(req.fileId) };
    case 'uploadPdf':
      return { ok: true, url: enviarPdf_(req.dataUrl, req.name) };
    case 'changePassword':
      return trocarSenha_(req.oldPin, req.newPin);
    default:
      return { ok: false, erro: 'Ação desconhecida: ' + req.action };
  }
}

// ---------------------------------------------------------------
//  Segurança
// ---------------------------------------------------------------
function token_() {
  const bruto = prop_('SENHA') + '|' + (prop_('SALT') || '');
  const dig = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bruto);
  return dig.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}
// Troca a senha pelo app. O token muda junto: este aparelho recebe o novo token e continua
// logado; qualquer outro aparelho precisa entrar de novo com a senha nova.
function trocarSenha_(antiga, nova) {
  if (String(antiga) !== String(prop_('SENHA'))) {
    Utilities.sleep(1200);
    return { ok: false, erro: 'A senha atual está incorreta.' };
  }
  nova = String(nova || '');
  if (nova.length < 4) return { ok: false, erro: 'A nova senha precisa ter pelo menos 4 caracteres.' };
  if (nova.length > 64) return { ok: false, erro: 'A nova senha é longa demais.' };
  setProp_('SENHA', nova);
  return { ok: true, token: token_() };
}

function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k); }
function setProp_(k, v) { PropertiesService.getScriptProperties().setProperty(k, v); }

function comTrava_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

// ---------------------------------------------------------------
//  Planilha
// ---------------------------------------------------------------
function aba_(nome) {
  if (!SCHEMA[nome]) throw new Error('Tabela inválida: ' + nome);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(nome);
  if (!sh) {
    sh = ss.insertSheet(nome);
    const cols = SCHEMA[nome];
    sh.getRange(1, 1, 1, cols.length).setNumberFormat('@').setValues([cols]).setFontWeight('bold').setBackground('#ffd100');
    sh.setFrozenRows(1);
    sh.getRange(2, 1, Math.max(sh.getMaxRows() - 1, 1), cols.length).setNumberFormat('@');
  }
  return sh;
}

function ler_(nome) {
  const sh = aba_(nome), cols = SCHEMA[nome], jc = JSON_COLS[nome] || [];
  const n = sh.getLastRow();
  if (n < 2) return [];
  const vals = sh.getRange(2, 1, n - 1, cols.length).getValues();
  const tz = Session.getScriptTimeZone();
  const out = [];
  vals.forEach(function (r) {
    if (r[0] === '' || r[0] === null) return;
    const o = {};
    cols.forEach(function (c, i) {
      let v = r[i];
      if (v instanceof Date) v = Utilities.formatDate(v, tz, 'yyyy-MM-dd');
      if (jc.indexOf(c) >= 0) {
        try { v = v ? JSON.parse(v) : []; } catch (e) { v = []; }
      } else {
        v = (v === null || v === undefined) ? '' : String(v);
      }
      o[c] = v;
    });
    out.push(o);
  });
  return out;
}

function acharLinha_(sh, id) {
  const n = sh.getLastRow();
  if (n < 2) return -1;
  const ids = sh.getRange(2, 1, n - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 2;
  return -1;
}

function salvar_(nome, row) {
  if (!row || !row.id) throw new Error('Registro sem id.');
  const sh = aba_(nome), cols = SCHEMA[nome], jc = JSON_COLS[nome] || [];
  const linha = cols.map(function (c) {
    const v = row[c];
    if (jc.indexOf(c) >= 0) return JSON.stringify(v || []);
    return (v === undefined || v === null) ? '' : String(v);
  });
  let pos = acharLinha_(sh, row.id);
  if (pos < 0) pos = Math.max(sh.getLastRow(), 1) + 1;
  sh.getRange(pos, 1, 1, cols.length).setNumberFormat('@').setValues([linha]);
  return row;
}

function remover_(nome, id) {
  const sh = aba_(nome);
  const pos = acharLinha_(sh, id);
  if (pos > 0) sh.deleteRow(pos);
}

// ---------------------------------------------------------------
//  Fotos (Google Drive)
// ---------------------------------------------------------------
function pastaFotos_() {
  const id = prop_('PASTA_FOTOS');
  if (id) {
    try {
      const p = DriveApp.getFolderById(id);
      if (!p.isTrashed()) return p;
    } catch (e) {}
  }
  const p = DriveApp.createFolder(NOME_PASTA_FOTOS);
  setProp_('PASTA_FOTOS', p.getId());
  return p;
}

// PDFs enviados pelo WhatsApp: ficam numa pasta própria, com link "qualquer pessoa com o link pode ver"
// (o link é longo e não adivinhável; só quem recebe a mensagem consegue abrir).
function pastaPdfs_() {
  const id = prop_('PASTA_PDFS');
  if (id) {
    try {
      const p = DriveApp.getFolderById(id);
      if (!p.isTrashed()) return p;
    } catch (e) {}
  }
  const p = DriveApp.createFolder(NOME_PASTA_PDFS);
  setProp_('PASTA_PDFS', p.getId());
  return p;
}

function enviarPdf_(dataUrl, nome) {
  const i = String(dataUrl || '').indexOf(',');
  if (i < 0) throw new Error('PDF inválido.');
  const bytes = Utilities.base64Decode(dataUrl.substring(i + 1));
  const blob = Utilities.newBlob(bytes, 'application/pdf', nome || ('documento-' + Date.now() + '.pdf'));
  const arq = pastaPdfs_().createFile(blob);
  arq.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return arq.getUrl();
}

function enviarFoto_(dataUrl, nome) {
  const i = String(dataUrl || '').indexOf(',');
  if (i < 0) throw new Error('Imagem inválida.');
  const cab = dataUrl.substring(0, i);
  const mime = (/data:([^;]+);/.exec(cab) || [null, 'image/jpeg'])[1];
  const bytes = Utilities.base64Decode(dataUrl.substring(i + 1));
  const blob = Utilities.newBlob(bytes, mime, nome || ('foto-' + Date.now() + '.jpg'));
  return pastaFotos_().createFile(blob).getId();
}

function lerFoto_(fileId) {
  const arq = DriveApp.getFileById(fileId);
  // só entrega arquivos que estejam na pasta de fotos da oficina
  const pastaId = pastaFotos_().getId();
  const pais = arq.getParents();
  let ok = false;
  while (pais.hasNext()) { if (pais.next().getId() === pastaId) { ok = true; break; } }
  if (!ok) throw new Error('Arquivo não permitido.');
  const blob = arq.getBlob();
  return 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
}
