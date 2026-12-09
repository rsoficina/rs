// ============================================================
//  CONFIGURAÇÃO DO SISTEMA
//  Depois de publicar o Apps Script, cole a URL dele abaixo
//  (ou digite direto na tela de login na primeira vez).
// ============================================================
window.CFG = {
  API_URL: "",   // ex.: "https://script.google.com/macros/s/AKfycb.../exec"

  OFICINA: {
    nome: "MANUTENÇÃO AUTOMOTIVA RS",
    slogan: "Sua solução completa em mecânica automotiva!",
    endereco: "Rua Irmã Catarina de Miranda - 145",
    cidade: "São Pedro - Barbacena/MG",
    telefone: "(32) 99953-6710"
  },

  ALERTA_DIAS: 2,        // a partir de quantos dias do prazo o indicador fica amarelo
  FOTO_MAX_PX: 1280,     // lado maior da foto após compressão
  FOTO_QUALIDADE: 0.72,  // qualidade JPEG (0 a 1)
  VERSAO: "1.0.0"
};

// A URL também pode ficar salva no aparelho (digitada na tela de login)
try {
  const salva = localStorage.getItem("rs_api_url");
  if (!window.CFG.API_URL && salva) window.CFG.API_URL = salva;
} catch (e) {}
