// storage.js — único arquivo que acessa o localStorage (versão mínima provisória).

const CHAVE_ESTADO = "disciplineDeck:v1";

function estadoInicialVazio() {
  return { versao: 1, xpTotal: 0, habitos: [] };
}

function carregarEstado() {
  try {
    const bruto = localStorage.getItem(CHAVE_ESTADO);
    if (!bruto) return estadoInicialVazio();

    const dados = JSON.parse(bruto);
    if (!dados || typeof dados !== "object" || !Array.isArray(dados.habitos)) {
      return estadoInicialVazio();
    }

    return {
      versao: 1,
      xpTotal: Math.max(0, Number(dados.xpTotal) || 0),
      habitos: dados.habitos,
    };
  } catch (erro) {
    // Dado corrompido no localStorage: recomeça vazio em vez de quebrar a tela.
    return estadoInicialVazio();
  }
}

function salvarEstado(estado) {
  try {
    localStorage.setItem(CHAVE_ESTADO, JSON.stringify(estado));
  } catch (erro) {
    console.error("Não foi possível salvar o estado:", erro);
  }
}
