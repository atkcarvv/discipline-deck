// logic.js — funções puras de regras de negócio (sem HTML e sem localStorage).

// Formata uma Date local como "YYYY-MM-DD" (nunca usar toISOString, que é UTC).
function formatarDataLocal(data) {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

// Converte "YYYY-MM-DD" em Date local ao meio-dia para evitar erros de fuso/DST.
function dataLocalDeStr(dataStr) {
  const partes = String(dataStr).split("-").map(Number);
  return new Date(partes[0], partes[1] - 1, partes[2], 12, 0, 0, 0);
}

function somarDiasStr(dataStr, quantidade) {
  const data = dataLocalDeStr(dataStr);
  data.setDate(data.getDate() + quantidade);
  return formatarDataLocal(data);
}

function hojeLocal() {
  return formatarDataLocal(new Date());
}

function ehDiaAtivo(habito, dataStr) {
  if (!habito || !Array.isArray(habito.diasAtivos) || !dataStr) return false;
  const diaSemana = dataLocalDeStr(dataStr).getDay();
  return habito.diasAtivos.includes(diaSemana);
}

function calcularStreak(habito, hojeStr) {
  if (!habito || !Array.isArray(habito.diasAtivos) || habito.diasAtivos.length === 0) return 0;
  const checkins = new Set(Array.isArray(habito.checkins) ? habito.checkins : []);
  if (checkins.size === 0) return 0;

  const hoje = hojeStr || hojeLocal();
  let cursor = hoje;

  // Se hoje é dia ativo e ainda não foi feito, a streak não quebra: começa a contar de ontem.
  if (ehDiaAtivo(habito, cursor) && !checkins.has(cursor)) {
    cursor = somarDiasStr(cursor, -1);
  }

  const criadoEm = habito.criadoEm || null;
  let streak = 0;

  while (true) {
    // Dias anteriores à criação do hábito não podem quebrar a sequência.
    if (criadoEm && cursor < criadoEm) break;

    if (!ehDiaAtivo(habito, cursor)) {
      // Dia de descanso: ignora, não soma nem quebra.
      cursor = somarDiasStr(cursor, -1);
      continue;
    }

    if (checkins.has(cursor)) {
      streak++;
      cursor = somarDiasStr(cursor, -1);
    } else {
      // Dia ativo passado sem check-in quebra a sequência.
      break;
    }
  }

  return streak;
}

function progressoMeta(habito) {
  const checkins = new Set(Array.isArray(habito && habito.checkins) ? habito.checkins : []);
  const feitos = checkins.size;
  const meta = Number(habito && habito.metaDias) > 0 ? Number(habito.metaDias) : 0;
  // A barra não passa de 100% mesmo após concluir a meta.
  const porcentagem = meta > 0 ? Math.min(100, Math.round((feitos / meta) * 100)) : 0;
  return { feitos, meta, porcentagem };
}

function nivelPorXp(xpTotal) {
  let xpNoNivel = Math.max(0, Math.floor(Number(xpTotal) || 0));
  let nivel = 1;
  let xpParaProximo = 100; // 100 * nivel: para sair do nível 1 são 100 XP.

  while (xpNoNivel >= xpParaProximo) {
    xpNoNivel -= xpParaProximo;
    nivel++;
    xpParaProximo = 100 * nivel;
  }

  // floor evita mostrar 100% antes de realmente subir de nível.
  const porcentagem = Math.min(100, Math.floor((xpNoNivel / xpParaProximo) * 100));
  return { nivel, xpNoNivel, xpParaProximo, porcentagem };
}

function alternarCheckin(estado, habitoId, dataStr) {
  if (!estado || !Array.isArray(estado.habitos) || !dataStr) return estado;

  const indice = estado.habitos.findIndex((habito) => habito.id === habitoId);
  if (indice === -1) return estado;

  const habito = estado.habitos[indice];
  // Check-in só é permitido em dia ativo do hábito.
  if (!ehDiaAtivo(habito, dataStr)) return estado;

  const checkinsAtuais = Array.isArray(habito.checkins) ? habito.checkins : [];
  const jaFez = checkinsAtuais.includes(dataStr);
  const xpPorCheckin =
    typeof habito.xpPorCheckin === "number" && habito.xpPorCheckin >= 0
      ? habito.xpPorCheckin
      : 10;
  const xpAtual = Math.max(0, Number(estado.xpTotal) || 0);

  let novosCheckins;
  let novoXpTotal;

  if (jaFez) {
    novosCheckins = checkinsAtuais.filter((data) => data !== dataStr);
    // O XP total nunca fica negativo ao desfazer.
    novoXpTotal = Math.max(0, xpAtual - xpPorCheckin);
  } else {
    // Ordena para manter o array de datas previsível.
    novosCheckins = [...checkinsAtuais, dataStr].sort();
    novoXpTotal = xpAtual + xpPorCheckin;
  }

  const novoHabito = { ...habito, checkins: novosCheckins };
  const novosHabitos = estado.habitos.slice();
  novosHabitos[indice] = novoHabito;

  // Retorna um estado novo, sem mutar o original.
  return { ...estado, xpTotal: novoXpTotal, habitos: novosHabitos };
}

function gerarIdHabito() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `hab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function criarHabito(dados) {
  const d = dados || {};

  const nome = String(d.nome || "").trim();
  const categoria = String(d.categoria || "").trim() || "Geral";

  const metaNumero = parseInt(d.metaDias, 10);
  const metaDias = Number.isFinite(metaNumero) && metaNumero > 0 ? metaNumero : 21;

  // Aceita só dias válidos (0 = domingo ... 6 = sábado), sem duplicatas.
  const diasAtivos = Array.isArray(d.diasAtivos)
    ? [
        ...new Set(
          d.diasAtivos
            .map(Number)
            .filter((dia) => Number.isInteger(dia) && dia >= 0 && dia <= 6)
        ),
      ].sort((a, b) => a - b)
    : [1, 2, 3, 4, 5];

  const xpNumero = parseInt(d.xpPorCheckin, 10);
  const xpPorCheckin = Number.isFinite(xpNumero) && xpNumero > 0 ? xpNumero : 10;

  return {
    id: gerarIdHabito(),
    nome,
    categoria,
    metaDias,
    diasAtivos,
    xpPorCheckin,
    criadoEm: d.criadoEm || hojeLocal(),
    checkins: [],
  };
}
