// ui.js — desenha a tela e liga os botões. Regras de streak/nível ficam no logic.js.

let estadoAtual = null;
let eventosLigados = false;
// Data usada no último render; serve para detectar a virada do dia.
let dataRenderizada = null;

function porId(id) {
  return document.getElementById(id);
}

function abrirFormulario() {
  const form = porId("form-habito");
  const backdrop = form.closest(".modal-backdrop");

  // O CSS mostra o modal quando o backdrop recebe a classe .aberto.
  if (backdrop) {
    backdrop.classList.add("aberto");
    backdrop.setAttribute("aria-hidden", "false");
  } else {
    form.classList.add("aberto");
  }

  const campoNome = form.querySelector('[name="nome"]');
  if (campoNome) campoNome.focus();
}

function fecharFormulario() {
  const form = porId("form-habito");
  const backdrop = form.closest(".modal-backdrop");

  if (backdrop) {
    backdrop.classList.remove("aberto");
    backdrop.setAttribute("aria-hidden", "true");
  }
  form.classList.remove("aberto");
  form.reset();
}

function aoSalvarHabito(evento) {
  evento.preventDefault();
  if (!estadoAtual) return;

  const form = evento.currentTarget;
  const campoNome = form.querySelector('[name="nome"]');
  const campoCategoria = form.querySelector('[name="categoria"]');
  const campoMeta = form.querySelector('[name="metaDias"]');

  const nome = campoNome.value.trim();
  const categoria = campoCategoria.value.trim();
  const metaDias = parseInt(campoMeta.value, 10);
  const diasAtivos = Array.from(
    form.querySelectorAll('input[name="diasAtivos"]:checked')
  ).map((checkbox) => Number(checkbox.value));

  // O form tem novalidate, então validamos aqui antes de criar o hábito.
  if (!nome) {
    alert("Informe o nome do hábito.");
    campoNome.focus();
    return;
  }
  if (!categoria) {
    alert("Informe a categoria do hábito.");
    campoCategoria.focus();
    return;
  }
  if (!Number.isFinite(metaDias) || metaDias < 1) {
    alert("A meta de dias precisa ser de pelo menos 1.");
    campoMeta.focus();
    return;
  }
  if (diasAtivos.length === 0) {
    alert("Escolha pelo menos um dia ativo da semana.");
    return;
  }

  const novoHabito = criarHabito({ nome, categoria, metaDias, diasAtivos });
  estadoAtual = {
    ...estadoAtual,
    habitos: [...estadoAtual.habitos, novoHabito],
  };

  salvarEstado(estadoAtual);
  fecharFormulario();
  renderizarTudo(estadoAtual);
}

function ligarEventos() {
  const form = porId("form-habito");
  const backdrop = form.closest(".modal-backdrop");

  porId("btn-novo-habito").addEventListener("click", abrirFormulario);
  form.querySelector(".btn-fechar").addEventListener("click", fecharFormulario);
  form.querySelector(".btn-cancelar").addEventListener("click", fecharFormulario);
  form.addEventListener("submit", aoSalvarHabito);

  // Fecha ao clicar no fundo escuro do modal.
  if (backdrop) {
    backdrop.addEventListener("click", (evento) => {
      if (evento.target === backdrop) fecharFormulario();
    });
  }

  // Esc também fecha o formulário quando ele está aberto.
  document.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape" && backdrop && backdrop.classList.contains("aberto")) {
      fecharFormulario();
    }
  });

  // Se o dia virou com a aba aberta, redesenha ao voltar o foco/visibilidade.
  const verificarViradaDeDia = () => {
    if (!estadoAtual) return;
    if (hojeLocal() !== dataRenderizada) renderizarTudo(estadoAtual);
  };
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") verificarViradaDeDia();
  });
  window.addEventListener("focus", verificarViradaDeDia);
}

function montarCartaoHabito(habito, hojeStr) {
  const template = porId("tpl-habito");
  const fragmento = template.content.cloneNode(true);
  const cartao = fragmento.querySelector(".habito-card");
  cartao.dataset.habitoId = habito.id;

  cartao.querySelector(".habito-nome").textContent = habito.nome;
  cartao.querySelector(".habito-categoria").textContent = habito.categoria;

  const streak = calcularStreak(habito, hojeStr);
  const elStreak = cartao.querySelector(".habito-streak");
  elStreak.textContent = `${streak} ${streak === 1 ? "dia" : "dias"}`;
  // Marca streak zerada para o CSS apagar o destaque.
  elStreak.setAttribute("data-vazia", streak === 0 ? "true" : "false");

  const progresso = progressoMeta(habito);
  const concluida = progresso.meta > 0 && progresso.feitos >= progresso.meta;
  cartao.querySelector(".habito-meta-texto").textContent = concluida
    ? `${progresso.feitos}/${progresso.meta} · meta concluída`
    : `${progresso.feitos}/${progresso.meta}`;
  cartao.querySelector(".habito-barra-preenchimento").style.width =
    `${progresso.porcentagem}%`;

  const btnCheckin = cartao.querySelector(".habito-btn-checkin");
  const ativoHoje = ehDiaAtivo(habito, hojeStr);
  const feitoHoje = Array.isArray(habito.checkins) && habito.checkins.includes(hojeStr);

  if (!ativoHoje) {
    btnCheckin.textContent = "Descanso hoje";
    btnCheckin.disabled = true;
  } else if (feitoHoje) {
    btnCheckin.textContent = "Desfazer check-in";
    btnCheckin.setAttribute("aria-pressed", "true");
  } else {
    btnCheckin.textContent = "Fazer check-in";
    btnCheckin.setAttribute("aria-pressed", "false");
  }

  btnCheckin.addEventListener("click", () => {
    // Não marca no dia novo com o cartão do dia anterior; só atualiza a tela.
    if (hojeLocal() !== hojeStr) {
      renderizarTudo(estadoAtual);
      return;
    }
    const novoEstado = alternarCheckin(estadoAtual, habito.id, hojeLocal());
    if (novoEstado === estadoAtual) return;
    estadoAtual = novoEstado;
    salvarEstado(novoEstado);
    renderizarTudo(novoEstado);
  });

  cartao.querySelector(".habito-btn-apagar").addEventListener("click", () => {
    const confirmar = window.confirm(
      `Apagar o hábito "${habito.nome}"? O XP já ganho será mantido.`
    );
    if (!confirmar) return;

    // Apagar só remove o hábito; o xpTotal permanece igual.
    estadoAtual = {
      ...estadoAtual,
      habitos: estadoAtual.habitos.filter((h) => h.id !== habito.id),
    };
    salvarEstado(estadoAtual);
    renderizarTudo(estadoAtual);
  });

  return cartao;
}

function renderizarTudo(estado) {
  estadoAtual = estado;

  if (!eventosLigados) {
    ligarEventos();
    eventosLigados = true;
  }

  const hojeStr = hojeLocal();
  dataRenderizada = hojeStr;
  const habitos = Array.isArray(estado.habitos) ? estado.habitos : [];

  // Painel superior: nível, barra e texto de XP.
  const nivel = nivelPorXp(estado.xpTotal);
  porId("nivel-atual").textContent = nivel.nivel;
  porId("texto-xp").textContent = `${nivel.xpNoNivel} / ${nivel.xpParaProximo} XP`;

  const barraXp = porId("barra-xp");
  barraXp.style.width = `${nivel.porcentagem}%`;
  const trilhaXp = barraXp.parentElement;
  if (trilhaXp && trilhaXp.hasAttribute("role")) {
    trilhaXp.setAttribute("aria-valuenow", String(nivel.porcentagem));
  }

  // Resumo do dia: conta só os hábitos ativos hoje.
  const ativosHoje = habitos.filter((habito) => ehDiaAtivo(habito, hojeStr));
  const feitosHoje = ativosHoje.filter(
    (habito) => Array.isArray(habito.checkins) && habito.checkins.includes(hojeStr)
  ).length;
  porId("resumo-dia").textContent =
    `${feitosHoje} de ${ativosHoje.length} hábitos feitos hoje`;

  // Limpa a lista (isso também remove o cartão de exemplo do HTML) e recria os cartões.
  const lista = porId("lista-habitos");
  lista.innerHTML = "";
  habitos.forEach((habito) => {
    lista.appendChild(montarCartaoHabito(habito, hojeStr));
  });

  if (habitos.length === 0) {
    const aviso = document.createElement("p");
    aviso.className = "lista-vazia";
    aviso.textContent = "Nenhum hábito ainda. Toque em “+ Novo hábito” para começar.";
    lista.appendChild(aviso);
  }
}
