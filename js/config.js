// ============================================================
//  CONFIGURAÇÃO DO SISTEMA
//  Cole abaixo, UMA ÚNICA VEZ, a URL do Apps Script (a que termina em /exec).
//  O app nunca pede essa URL na tela de login.
// ============================================================
window.CFG = {
  API_URL: "https://script.google.com/macros/s/AKfycbwrM01c9IUv37mUhLaJcnw3QFMZeCSKIqoilLCftR6Zkql-D61clbX-44ZWXYO7msE/exec",   // ex.: "https://script.google.com/macros/s/AKfycb.../exec"

  OFICINA: {
    nome: "MANUTENÇÃO AUTOMOTIVA RS",
    slogan: "Seu veículo sempre em boas mãos",
    endereco: "Rua Irmã Catarina de Miranda - 145",
    cidade: "São Pedro - Barbacena/MG",
    telefone: "(32) 99953-6710"
  },

  ALERTA_DIAS: 2,        // a partir de quantos dias do prazo o indicador fica amarelo
  FOTO_MAX_PX: 1280,     // lado maior da foto após compressão
  FOTO_QUALIDADE: 0.72,  // qualidade JPEG (0 a 1)
  VERSAO: "1.2.0"
};
