/**
 * view.js
 * Camada de visualização interativa (View) do CRUD de Usuários em vetor de bytes.
 * Comunica-se exclusivamente com UsuarioController, sem armazenar objetos no LocalStorage.
 */

const ctrl = new UsuarioController();
const CHAVE_TEMA = "aeds3_view_tema";

const EstadoView = {
  passos: [],
  indicePasso: -1,
  timerAnimacao: null,
  pausado: false,
  filtroCampo: null,
};

const DOM = {};

document.addEventListener("DOMContentLoaded", () => {
  mapearElementosDOM();
  inicializarTema();
  configurarEventos();
  configurarMascarasInputs();
  verificarStatusInicial();
  renderizarLegenda();
  atualizarVisualizacaoCompleta();
});

/* ── Mapeamento de Elementos do DOM ────────────────────────────────── */
function mapearElementosDOM() {
  DOM.badgePersistencia = document.getElementById("badge-persistencia");
  DOM.avisoCarga = document.getElementById("aviso-carga");
  DOM.painelRoteiro = document.getElementById("painel-roteiro");
  DOM.btnRoteiro = document.getElementById("btn-roteiro");
  DOM.btnFecharRoteiro = document.getElementById("btn-fechar-roteiro");
  DOM.btnPopular = document.getElementById("btn-popular");
  DOM.btnReiniciar = document.getElementById("btn-reiniciar");
  DOM.btnTema = document.getElementById("btn-tema");

  DOM.tabBtns = document.querySelectorAll(".tab-btn");
  DOM.tabPanels = document.querySelectorAll(".tab-panel");
  DOM.feedbackOperacao = document.getElementById("feedback-operacao");

  // Formulário Cadastrar
  DOM.formCadastrar = document.getElementById("form-cadastrar");
  DOM.btnPreencherAna = document.getElementById("btn-preencher-ana");

  // Formulário Consultar
  DOM.formConsultar = document.getElementById("form-consultar");
  DOM.busTipo = document.getElementById("bus-tipo");
  DOM.busValor = document.getElementById("bus-valor");
  DOM.btnListarTodos = document.getElementById("btn-listar-todos");
  DOM.resultadoBusca = document.getElementById("resultado-busca");

  // Formulário Atualizar
  DOM.formAtualizar = document.getElementById("form-atualizar");
  DOM.atuId = document.getElementById("atu-id");
  DOM.btnCarregarUsuario = document.getElementById("btn-carregar-usuario");
  DOM.boxEstrategia = document.getElementById("box-estrategia");

  // Formulário Excluir
  DOM.formExcluir = document.getElementById("form-excluir");
  DOM.excId = document.getElementById("exc-id");
  DOM.excPreview = document.getElementById("exc-preview");

  // Formulário Login
  DOM.formLogin = document.getElementById("form-login");
  DOM.sessaoAtiva = document.getElementById("sessao-ativa");

  // Tabela de ativos
  DOM.badgeAtivosCount = document.getElementById("badge-ativos-count");
  DOM.tabelaUsuariosBody = document.getElementById("tabela-usuarios-body");

  // Métricas
  DOM.statBytes = document.getElementById("stat-bytes");
  DOM.statUltimoId = document.getElementById("stat-ultimo-id");
  DOM.statTotalReg = document.getElementById("stat-total-reg");
  DOM.statAtivos = document.getElementById("stat-ativos");
  DOM.statExcluidos = document.getElementById("stat-excluidos");

  // Player de passos
  DOM.passoVelocidade = document.getElementById("passo-velocidade");
  DOM.btnPassoAnt = document.getElementById("btn-passo-ant");
  DOM.btnPassoPlay = document.getElementById("btn-passo-play");
  DOM.btnPassoProx = document.getElementById("btn-passo-prox");
  DOM.btnPassoFim = document.getElementById("btn-passo-fim");
  DOM.passoContador = document.getElementById("passo-contador");
  DOM.passoAcao = document.getElementById("passo-acao");
  DOM.passoOffsetInfo = document.getElementById("passo-offset-info");
  DOM.passoDescricao = document.getElementById("passo-descricao");
  DOM.passoHexWrap = document.getElementById("passo-hex-wrap");
  DOM.passoHex = document.getElementById("passo-hex");
  DOM.passosTimeline = document.getElementById("passos-timeline");

  // Visualizadores
  DOM.legendaCampos = document.getElementById("legenda-campos");
  DOM.inspetorByte = document.getElementById("inspetor-byte");
  DOM.mapaRegistros = document.getElementById("mapa-registros");
  DOM.hexGrid = document.getElementById("hex-grid");
  DOM.rawLocalStorage = document.getElementById("raw-localstorage");
}

/* ── Tema Claro / Escuro ───────────────────────────────────────────── */
function inicializarTema() {
  let temaSalvo = "light";
  try {
    temaSalvo = localStorage.getItem(CHAVE_TEMA) || "light";
  } catch (e) {
    temaSalvo = "light";
  }
  aplicarTema(temaSalvo);
}

function aplicarTema(tema) {
  const modo = tema === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", modo);
  if (DOM.btnTema) {
    DOM.btnTema.textContent = modo === "dark" ? "☀️ Modo Claro" : "🌙 Modo Escuro";
  }
  try {
    localStorage.setItem(CHAVE_TEMA, modo);
  } catch (e) {
    /* ignora se localStorage estiver bloqueado */
  }
}

/* ── Máscaras Automáticas (CPF, Data e Celular) ────────────────────── */
function aplicarMascaraCPF(valor) {
  const d = String(valor || "").replace(/\D/g, "").slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

function aplicarMascaraData(valor) {
  const d = String(valor || "").replace(/\D/g, "").slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

function aplicarMascaraCelular(valor) {
  const d = String(valor || "").replace(/\D/g, "").slice(0, 11);
  if (d.length === 0) return "";
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

function configurarMascarasInputs() {
  const vincular = (id, fn) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", () => {
      el.value = fn(el.value);
    });
  };

  vincular("cad-cpf", aplicarMascaraCPF);
  vincular("cad-dataNasc", aplicarMascaraData);
  vincular("cad-numCel", aplicarMascaraCelular);

  vincular("atu-cpf", aplicarMascaraCPF);
  vincular("atu-dataNasc", aplicarMascaraData);
  vincular("atu-numCel", aplicarMascaraCelular);

  // Na aba Consultar, aplica máscara automática se o critério for CPF
  DOM.busValor.addEventListener("input", () => {
    if (DOM.busTipo.value === "cpf") {
      DOM.busValor.value = aplicarMascaraCPF(DOM.busValor.value);
    }
  });

  DOM.busTipo.addEventListener("change", () => {
    DOM.busValor.value = "";
    const placeholders = {
      nome: "Digite parte do nome (ex.: Ana)...",
      id: "Digite o ID numérico (ex.: 1)...",
      cpf: "000.000.000-00",
      email: "Digite o e-mail (ex.: ana.lima@gmail.com)...",
    };
    DOM.busValor.placeholder = placeholders[DOM.busTipo.value] || "Digite o valor...";
  });
}

/* ── Configuração de Eventos ───────────────────────────────────────── */
function configurarEventos() {
  // Alternar tema claro/escuro
  DOM.btnTema.addEventListener("click", () => {
    const atual = document.documentElement.getAttribute("data-theme");
    aplicarTema(atual === "dark" ? "light" : "dark");
  });

  // Navegação por abas
  DOM.tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => ativarAba(btn.dataset.tab));
  });

  // Roteiro de teste
  DOM.btnRoteiro.addEventListener("click", () => {
    DOM.painelRoteiro.classList.toggle("hidden");
  });
  DOM.btnFecharRoteiro.addEventListener("click", () => {
    DOM.painelRoteiro.classList.add("hidden");
  });
  document.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => executarPresetRoteiro(btn.dataset.preset));
  });

  // Ações globais
  DOM.btnPopular.addEventListener("click", () => {
    const res = ctrl.popularExemplo();
    processarResultadoOperacao(res);
  });

  DOM.btnReiniciar.addEventListener("click", () => {
    if (!confirm("Deseja apagar todos os registros e manter apenas o cabeçalho de 4 bytes?")) return;
    const res = ctrl.reiniciar();
    DOM.resultadoBusca.innerHTML = "";
    DOM.boxEstrategia.classList.add("hidden");
    DOM.excPreview.classList.add("hidden");
    processarResultadoOperacao(res);
  });

  // Cadastrar
  DOM.btnPreencherAna.addEventListener("click", preencherFormularioAna);
  DOM.formCadastrar.addEventListener("submit", handleCadastrar);

  // Consultar
  DOM.formConsultar.addEventListener("submit", handleConsultar);
  DOM.btnListarTodos.addEventListener("click", () => {
    const res = ctrl.listar();
    processarResultadoOperacao(res);
    renderizarResultadosBusca(res);
  });

  // Atualizar
  DOM.btnCarregarUsuario.addEventListener("click", () => {
    carregarUsuarioParaEdicao(Number(DOM.atuId.value));
  });
  DOM.formAtualizar.addEventListener("submit", handleAtualizar);

  // Excluir
  DOM.excId.addEventListener("input", () => atualizarPreviewExclusao(Number(DOM.excId.value)));
  DOM.formExcluir.addEventListener("submit", handleExcluir);

  // Login
  DOM.formLogin.addEventListener("submit", handleLogin);

  // Controles do Player de Passos
  DOM.btnPassoAnt.addEventListener("click", () => {
    pausarAnimacao();
    if (EstadoView.indicePasso > 0) irParaPasso(EstadoView.indicePasso - 1);
  });

  DOM.btnPassoProx.addEventListener("click", () => {
    pausarAnimacao();
    if (EstadoView.indicePasso < EstadoView.passos.length - 1) {
      irParaPasso(EstadoView.indicePasso + 1);
    }
  });

  DOM.btnPassoFim.addEventListener("click", () => {
    pausarAnimacao();
    if (EstadoView.passos.length > 0) {
      irParaPasso(EstadoView.passos.length - 1);
    }
  });

  DOM.btnPassoPlay.addEventListener("click", () => {
    if (EstadoView.passos.length === 0) return;
    if (EstadoView.pausado) {
      if (EstadoView.indicePasso >= EstadoView.passos.length - 1) {
        EstadoView.indicePasso = -1;
      }
      retomarAnimacao();
    } else {
      pausarAnimacao();
    }
  });
}

function verificarStatusInicial() {
  const mapa = ctrl.getMapaBytes();
  if (!mapa.persistente) {
    DOM.badgePersistencia.textContent = "Modo Memória (sem LocalStorage)";
    DOM.badgePersistencia.classList.add("memory-only");
  }
  if (ctrl.bd && ctrl.bd.avisoCarga) {
    DOM.avisoCarga.textContent = `Aviso: ${ctrl.bd.avisoCarga}`;
    DOM.avisoCarga.classList.remove("hidden");
  }
}

function ativarAba(nomeAba) {
  DOM.tabBtns.forEach((b) => {
    const ativo = b.dataset.tab === nomeAba;
    b.classList.toggle("active", ativo);
    b.setAttribute("aria-selected", String(ativo));
  });
  DOM.tabPanels.forEach((p) => {
    p.classList.toggle("active", p.id === `tab-${nomeAba}`);
  });
}

/* ── Handlers CRUD ─────────────────────────────────────────────────── */
function handleCadastrar(e) {
  e.preventDefault();
  limparErrosFormulario("cad");

  const dados = {
    nome: document.getElementById("cad-nome").value,
    cpf: document.getElementById("cad-cpf").value,
    dataNasc: document.getElementById("cad-dataNasc").value,
    numCel: document.getElementById("cad-numCel").value,
    email: document.getElementById("cad-email").value,
    senha: document.getElementById("cad-senha").value,
  };

  const res = ctrl.cadastrar(dados);
  processarResultadoOperacao(res);

  if (res.sucesso) {
    DOM.formCadastrar.reset();
  } else {
    exibirErrosCampos(res.erros, "cad");
  }
}

function handleConsultar(e) {
  e.preventDefault();
  const tipo = DOM.busTipo.value;
  const valor = DOM.busValor.value;
  let res;

  switch (tipo) {
    case "id":
      res = ctrl.buscarPorId(valor);
      break;
    case "cpf":
      res = ctrl.buscarPorCpf(valor);
      break;
    case "email":
      res = ctrl.buscarPorEmail(valor);
      break;
    default:
      res = ctrl.buscarPorNome(valor);
      break;
  }

  processarResultadoOperacao(res);
  renderizarResultadosBusca(res);
}

function handleAtualizar(e) {
  e.preventDefault();
  limparErrosFormulario("atu");
  DOM.boxEstrategia.classList.add("hidden");

  const id = Number(DOM.atuId.value);
  const campos = {};
  const nomesCampos = ["nome", "cpf", "dataNasc", "numCel", "email", "senha"];

  nomesCampos.forEach((campo) => {
    const val = document.getElementById(`atu-${campo}`).value;
    if (val.trim() !== "") campos[campo] = val;
  });

  const res = ctrl.atualizar(id, campos);
  processarResultadoOperacao(res);

  if (!res.sucesso) {
    exibirErrosCampos(res.erros, "atu");
    return;
  }

  renderizarEstrategiaAtualizacao(res.dados);
}

function handleExcluir(e) {
  e.preventDefault();
  limparErrosFormulario("exc");

  const id = Number(DOM.excId.value);
  const res = ctrl.excluir(id);
  processarResultadoOperacao(res);

  if (!res.sucesso) {
    exibirErrosCampos(res.erros, "exc");
  } else {
    DOM.excId.value = "";
    DOM.excPreview.classList.add("hidden");
  }
}

function handleLogin(e) {
  e.preventDefault();
  const email = document.getElementById("log-email").value;
  const senha = document.getElementById("log-senha").value;

  const res = ctrl.login(email, senha);
  processarResultadoOperacao(res);
  atualizarSessaoLogin();
  if (res.sucesso) DOM.formLogin.reset();
}

/* ── Orquestração de Resultado + Animação ──────────────────────────── */
function processarResultadoOperacao(res) {
  mostrarFeedback(res.mensagem, res.sucesso);
  atualizarVisualizacaoCompleta();
  iniciarAnimacaoPassos(res.passos || []);
}

function mostrarFeedback(mensagem, sucesso) {
  DOM.feedbackOperacao.textContent = mensagem;
  DOM.feedbackOperacao.className = `feedback-box ${sucesso ? "sucesso" : "erro"}`;
}

function limparErrosFormulario(prefixo) {
  document.querySelectorAll(`[data-erro-${prefixo}]`).forEach((el) => {
    el.textContent = "";
  });
  const form = document.getElementById(
    prefixo === "cad" ? "form-cadastrar" : prefixo === "atu" ? "form-atualizar" : "form-excluir"
  );
  if (form) {
    form.querySelectorAll(".input-invalid").forEach((inp) => inp.classList.remove("input-invalid"));
  }
}

function exibirErrosCampos(erros = [], prefixo) {
  erros.forEach((err) => {
    if (!err.campo) return;
    const span = document.querySelector(`[data-erro-${prefixo}="${err.campo}"]`);
    const input = document.getElementById(`${prefixo}-${err.campo}`);
    if (span) span.textContent = err.mensagem;
    if (input) input.classList.add("input-invalid");
  });
}

/* ── Atualização de Toda a Interface Visual ────────────────────────── */
function atualizarVisualizacaoCompleta() {
  const mapa = ctrl.getMapaBytes();
  const hexLista = ctrl.getBytesHex();
  const bytesInt8 = ctrl.getBytes();

  atualizarMetricas(mapa);
  renderizarMapaRegistros(mapa, hexLista, bytesInt8);
  renderizarHexDump(mapa, hexLista, bytesInt8);
  atualizarTabelaAtivos();
  atualizarSessaoLogin();

  if (DOM.rawLocalStorage) {
    DOM.rawLocalStorage.value = hexLista.join("");
  }
}

function atualizarMetricas(mapa) {
  const excluidos = mapa.registros.filter((r) => r.excluido).length;
  const ativos = mapa.registros.length - excluidos;
  const segCabecalho = mapa.segmentos.find((s) => s.tipo === "cabecalho");

  DOM.statBytes.textContent = `${mapa.tamanhoTotal} byte${mapa.tamanhoTotal === 1 ? "" : "s"}`;
  DOM.statUltimoId.textContent = segCabecalho ? segCabecalho.valor : "0";
  DOM.statTotalReg.textContent = String(mapa.registros.length);
  DOM.statAtivos.textContent = String(ativos);
  DOM.statExcluidos.textContent = String(excluidos);
  DOM.badgeAtivosCount.textContent = String(ativos);
}

/* ── Legenda de Campos ─────────────────────────────────────────────── */
function renderizarLegenda() {
  const cores = UsuarioController.CORES;
  const itens = [
    { campo: "ultimoId", rotulo: "Cabeçalho (Último ID)", cor: cores.cabecalho },
    { campo: "lapide", rotulo: "Lápide (00/01)", cor: cores.lapide },
    { campo: "tamanho", rotulo: "Tamanho (4B)", cor: cores.tamanho },
    ...Usuario.CAMPOS.map((c) => ({
      campo: c.campo,
      rotulo: c.rotulo,
      cor: cores[c.campo],
    })),
    { campo: "sobra", rotulo: "Espaço Livre (Sobra)", cor: cores.sobra },
  ];

  DOM.legendaCampos.innerHTML = "";
  itens.forEach((item) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "legend-item";
    btn.dataset.campo = item.campo;
    btn.innerHTML = `
      <span class="legend-swatch" style="background:${item.cor}"></span>
      <span>${escapeHtml(item.rotulo)}</span>
    `;
    btn.addEventListener("click", () => alternarFiltroCampo(item.campo));
    DOM.legendaCampos.appendChild(btn);
  });
}

function alternarFiltroCampo(campo) {
  EstadoView.filtroCampo = EstadoView.filtroCampo === campo ? null : campo;

  document.querySelectorAll(".legend-item").forEach((el) => {
    el.classList.toggle("active", el.dataset.campo === EstadoView.filtroCampo);
  });

  document.querySelectorAll(".segment-box").forEach((el) => {
    const dim = EstadoView.filtroCampo && el.dataset.campo !== EstadoView.filtroCampo;
    el.classList.toggle("dimmed", Boolean(dim));
  });

  document.querySelectorAll(".hex-cell").forEach((el) => {
    const dim = EstadoView.filtroCampo && el.dataset.campo !== EstadoView.filtroCampo;
    el.classList.toggle("dimmed", Boolean(dim));
  });
}

/* ── Mapa Estruturado (Cabeçalho + Blocos de Registro) ─────────────── */
function renderizarMapaRegistros(mapa, hexLista, bytesInt8) {
  DOM.mapaRegistros.innerHTML = "";

  // 1. Bloco do Cabeçalho (offset 0..3)
  const segCab = mapa.segmentos[0];
  if (segCab) {
    const blocoCab = document.createElement("div");
    blocoCab.className = "record-block header-block";
    blocoCab.dataset.inicio = "0";
    blocoCab.dataset.fim = String(segCab.tamanho);

    blocoCab.innerHTML = `
      <div class="record-block-head">
        <div class="record-title">
          <span>CABEÇALHO DO ARQUIVO</span>
          <span class="offset-tag">Offset 0..3 (4 bytes)</span>
        </div>
        <span class="offset-tag">Metadado Global</span>
      </div>
      <div class="segments-flow"></div>
    `;
    const flow = blocoCab.querySelector(".segments-flow");
    flow.appendChild(criarCaixaSegmento(segCab, hexLista, bytesInt8));
    DOM.mapaRegistros.appendChild(blocoCab);
  }

  // 2. Blocos de cada Registro
  if (mapa.registros.length === 0) {
    const vazio = document.createElement("p");
    vazio.className = "panel-hint";
    vazio.textContent = "Arquivo vazio: apenas os 4 bytes do cabeçalho estão gravados. Cadastre um usuário ou clique em Popular Exemplos.";
    DOM.mapaRegistros.appendChild(vazio);
    return;
  }

  mapa.registros.forEach((reg) => {
    const segsDoRegistro = mapa.segmentos.filter((s) => s.registro === reg.indice);
    const bloco = document.createElement("div");
    bloco.className = `record-block ${reg.excluido ? "excluido" : ""}`;
    bloco.dataset.inicio = String(reg.inicio);
    bloco.dataset.fim = String(reg.inicio + reg.tamanho);

    const fimOffset = reg.inicio + reg.tamanho - 1;
    bloco.innerHTML = `
      <div class="record-block-head">
        <div class="record-title">
          <span>Registro #${reg.indice + 1} · ID ${reg.id}</span>
          <span class="offset-tag">Offset ${reg.inicio}..${fimOffset} (${reg.tamanho} bytes)</span>
        </div>
        <span class="lapide-badge ${reg.excluido ? "morto" : "ativo"}">
          ${reg.excluido ? "LÁPIDE: 01 (EXCLUÍDO)" : "LÁPIDE: 00 (VÁLIDO)"}
        </span>
      </div>
      <div class="segments-flow"></div>
    `;

    const flow = bloco.querySelector(".segments-flow");
    segsDoRegistro.forEach((seg) => {
      flow.appendChild(criarCaixaSegmento(seg, hexLista, bytesInt8));
    });

    DOM.mapaRegistros.appendChild(bloco);
  });
}

function criarCaixaSegmento(seg, hexLista, bytesInt8) {
  const box = document.createElement("div");
  box.className = "segment-box";
  if (EstadoView.filtroCampo && seg.campo !== EstadoView.filtroCampo) {
    box.classList.add("dimmed");
  }
  box.style.background = seg.cor;
  box.dataset.campo = seg.campo;
  box.dataset.inicio = String(seg.inicio);
  box.dataset.fim = String(seg.inicio + seg.tamanho);

  const fatiaHex = hexLista.slice(seg.inicio, seg.inicio + seg.tamanho);
  let hexHtml;
  if (seg.prefixo === 2 && fatiaHex.length >= 2) {
    const prefixoHex = fatiaHex.slice(0, 2).join(" ");
    const corpoHex = fatiaHex.slice(2).join(" ");
    hexHtml = `<span class="seg-prefix" title="2 bytes: tamanho da string UTF-8">${prefixoHex}</span> ${corpoHex}`;
  } else {
    hexHtml = fatiaHex.join(" ");
  }

  const valorExibido =
    seg.valor === null
      ? "(bytes zerados)"
      : seg.campo === "sobra"
      ? "Livre"
      : String(seg.valor);

  box.innerHTML = `
    <div class="seg-top">
      <span>${escapeHtml(seg.rotulo)}</span>
      <span>@${seg.inicio} · ${seg.tamanho}B</span>
    </div>
    <div class="seg-val">${escapeHtml(valorExibido)}</div>
    <div class="seg-hex">${hexHtml}</div>
  `;

  const inspecionar = () => {
    atualizarInspetorSegmento(seg, fatiaHex, bytesInt8.slice(seg.inicio, seg.inicio + seg.tamanho));
  };
  box.addEventListener("mouseenter", inspecionar);
  box.addEventListener("click", inspecionar);

  return box;
}

/* ── Grade Hexadecimal Contígua (Hex Dump) ─────────────────────────── */
function renderizarHexDump(mapa, hexLista, bytesInt8) {
  DOM.hexGrid.innerHTML = "";

  const donoPorOffset = new Array(mapa.tamanhoTotal);
  mapa.segmentos.forEach((seg) => {
    for (let i = seg.inicio; i < seg.inicio + seg.tamanho; i++) {
      donoPorOffset[i] = seg;
    }
  });

  hexLista.forEach((hex, offset) => {
    const seg = donoPorOffset[offset];
    const cell = document.createElement("div");
    cell.className = "hex-cell";
    if (seg && seg.excluido) cell.classList.add("excluido");
    if (seg && EstadoView.filtroCampo && seg.campo !== EstadoView.filtroCampo) {
      cell.classList.add("dimmed");
    }
    cell.dataset.offset = String(offset);
    if (seg) {
      cell.dataset.campo = seg.campo;
      cell.style.borderTopColor = seg.cor;
    }

    cell.innerHTML = `
      <span class="hex-val">${hex}</span>
      <span class="hex-off">${offset}</span>
    `;

    const inspecionar = () => {
      atualizarInspetorByteUnico(offset, hex, bytesInt8[offset], seg);
    };
    cell.addEventListener("mouseenter", inspecionar);
    cell.addEventListener("click", inspecionar);

    DOM.hexGrid.appendChild(cell);
  });

  const eof = document.createElement("div");
  eof.className = "eof-marker";
  eof.id = "eof-marker";
  eof.textContent = `EOF @${mapa.tamanhoTotal}`;
  DOM.hexGrid.appendChild(eof);
}

/* ── Inspetor de Byte / Segmento ───────────────────────────────────── */
function atualizarInspetorSegmento(seg, fatiaHex, fatiaInt8) {
  const decimais = Array.from(fatiaInt8).join(", ");
  DOM.inspetorByte.innerHTML = `
    <div class="inspector-chip"><span>Campo:</span> <strong>${escapeHtml(seg.rotulo)}</strong></div>
    <div class="inspector-chip"><span>Offset:</span> <strong>${seg.inicio}..${seg.inicio + seg.tamanho - 1}</strong> (${seg.tamanho}B)</div>
    <div class="inspector-chip"><span>Valor:</span> <strong>${escapeHtml(String(seg.valor ?? "Livre"))}</strong></div>
    <div class="inspector-chip"><span>Hex:</span> <strong>${fatiaHex.join(" ")}</strong></div>
    <div class="inspector-chip"><span>Int8Array:</span> <strong>[${decimais}]</strong></div>
  `;
}

function atualizarInspetorByteUnico(offset, hex, valorInt8, seg) {
  const uint8 = valorInt8 & 0xff;
  const binario = uint8.toString(2).padStart(8, "0");
  const ascii = uint8 >= 32 && uint8 <= 126 ? `'${String.fromCharCode(uint8)}'` : "não imprimível";
  const nomeCampo = seg ? seg.rotulo : "Desconhecido";

  DOM.inspetorByte.innerHTML = `
    <div class="inspector-chip"><span>Offset:</span> <strong>${offset}</strong></div>
    <div class="inspector-chip"><span>Pertence a:</span> <strong>${escapeHtml(nomeCampo)}</strong></div>
    <div class="inspector-chip"><span>Hex:</span> <strong>0x${hex}</strong></div>
    <div class="inspector-chip"><span>Uint8 / Int8:</span> <strong>${uint8} / ${valorInt8}</strong></div>
    <div class="inspector-chip"><span>Binário:</span> <strong>${binario}</strong></div>
    <div class="inspector-chip"><span>ASCII:</span> <strong>${ascii}</strong></div>
  `;
}

/* ── Motor de Animação Passo a Passo ───────────────────────────────── */
function iniciarAnimacaoPassos(passos) {
  pausarAnimacao();
  EstadoView.passos = passos;
  EstadoView.indicePasso = -1;
  renderizarTimelinePassos();

  if (!passos || passos.length === 0) {
    resetarPlayerPassos();
    return;
  }

  DOM.btnPassoAnt.disabled = false;
  DOM.btnPassoPlay.disabled = false;
  DOM.btnPassoProx.disabled = false;
  DOM.btnPassoFim.disabled = false;

  irParaPasso(0);
  retomarAnimacao();
}

function retomarAnimacao() {
  EstadoView.pausado = false;
  DOM.btnPassoPlay.textContent = "⏸";

  const intervalo = Number(DOM.passoVelocidade.value) || 800;
  EstadoView.timerAnimacao = setInterval(() => {
    if (EstadoView.indicePasso < EstadoView.passos.length - 1) {
      irParaPasso(EstadoView.indicePasso + 1);
    } else {
      pausarAnimacao();
    }
  }, intervalo);
}

function pausarAnimacao() {
  EstadoView.pausado = true;
  DOM.btnPassoPlay.textContent = "▶";
  if (EstadoView.timerAnimacao) {
    clearInterval(EstadoView.timerAnimacao);
    EstadoView.timerAnimacao = null;
  }
}

function resetarPlayerPassos() {
  DOM.passoContador.textContent = "Sem passos registrados";
  DOM.passoAcao.textContent = "CONCLUÍDO";
  DOM.passoAcao.className = "step-badge badge-idle";
  DOM.passoOffsetInfo.textContent = "Offset: — · Tamanho: —";
  DOM.passoDescricao.textContent = "Operação concluída sem eventos de percurso.";
  DOM.passoHexWrap.classList.add("hidden");
  DOM.btnPassoAnt.disabled = true;
  DOM.btnPassoPlay.disabled = true;
  DOM.btnPassoProx.disabled = true;
  DOM.btnPassoFim.disabled = true;
  limparDestaquesPasso();
}

function renderizarTimelinePassos() {
  DOM.passosTimeline.innerHTML = "";
  EstadoView.passos.forEach((p, idx) => {
    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = "timeline-pill";
    pill.textContent = `${idx + 1}. ${p.acao}`;
    pill.addEventListener("click", () => {
      pausarAnimacao();
      irParaPasso(idx);
    });
    DOM.passosTimeline.appendChild(pill);
  });
}

function irParaPasso(indice) {
  const passo = EstadoView.passos[indice];
  if (!passo) return;

  EstadoView.indicePasso = indice;

  DOM.passoContador.textContent = `Passo ${indice + 1} de ${EstadoView.passos.length}`;
  DOM.passoAcao.textContent = passo.acao;
  DOM.passoAcao.className = `step-badge badge-${passo.tipo || "idle"}`;
  DOM.passoDescricao.textContent = passo.descricao;

  if (passo.offset !== null && passo.offset !== undefined) {
    DOM.passoOffsetInfo.textContent = `Offset: ${passo.offset} · Tamanho: ${passo.tamanho}B`;
  } else {
    DOM.passoOffsetInfo.textContent = "Operação em memória (sem acesso a offset)";
  }

  if (passo.hex) {
    DOM.passoHex.textContent = passo.hex;
    DOM.passoHexWrap.classList.remove("hidden");
  } else {
    DOM.passoHexWrap.classList.add("hidden");
  }

  document.querySelectorAll(".timeline-pill").forEach((el, i) => {
    el.classList.toggle("active", i === indice);
  });

  aplicarDestaqueVisualPasso(passo);
}

function limparDestaquesPasso() {
  document.querySelectorAll(".hex-cell.active-step").forEach((el) => el.classList.remove("active-step"));
  document.querySelectorAll(".segment-box.step-active").forEach((el) => el.classList.remove("step-active"));
  document.querySelectorAll(".record-block.step-highlight").forEach((el) => el.classList.remove("step-highlight"));
  const eof = document.getElementById("eof-marker");
  if (eof) eof.classList.remove("active-step");
}

function aplicarDestaqueVisualPasso(passo) {
  limparDestaquesPasso();

  if (passo.offset === null || passo.offset === undefined) return;

  if (passo.acao === "FIM_ARQUIVO" && passo.tamanho === 0) {
    const eof = document.getElementById("eof-marker");
    if (eof) eof.classList.add("active-step");
    return;
  }

  if (passo.tamanho <= 0) return;

  const inicio = passo.offset;
  const fim = passo.offset + passo.tamanho;

  let primeiraCelula = null;
  document.querySelectorAll(".hex-cell").forEach((cell) => {
    const off = Number(cell.dataset.offset);
    if (off >= inicio && off < fim) {
      cell.classList.add("active-step");
      if (!primeiraCelula) primeiraCelula = cell;
    }
  });

  if (primeiraCelula) {
    primeiraCelula.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  document.querySelectorAll(".segment-box").forEach((box) => {
    const segIni = Number(box.dataset.inicio);
    const segFim = Number(box.dataset.fim);
    if (segIni < fim && segFim > inicio) {
      box.classList.add("step-active");
    }
  });

  document.querySelectorAll(".record-block").forEach((bloco) => {
    const regIni = Number(bloco.dataset.inicio);
    const regFim = Number(bloco.dataset.fim);
    if (regIni < fim && regFim > inicio) {
      bloco.classList.add("step-highlight");
    }
  });
}

/* ── Auxiliares de Consulta, Edição, Exclusão, Tabela e Roteiro ────── */
function renderizarResultadosBusca(res) {
  DOM.resultadoBusca.innerHTML = "";
  if (!res.sucesso || !res.dados) return;

  const lista = Array.isArray(res.dados) ? res.dados : [res.dados];
  if (lista.length === 0) return;

  lista.forEach(({ usuario, offset }) => {
    const card = document.createElement("div");
    card.className = "search-item";
    card.innerHTML = `
      <div class="search-item-top">
        <strong>#${usuario.id} · ${escapeHtml(usuario.nome)}</strong>
        <span class="search-item-meta">Offset ${offset}</span>
      </div>
      <div class="search-item-details">
        CPF: ${escapeHtml(aplicarMascaraCPF(usuario.cpf))} · Nasc.: ${escapeHtml(usuario.dataNasc)}<br>
        Cel.: ${escapeHtml(aplicarMascaraCelular(usuario.numCel))} · ${escapeHtml(usuario.email)}
      </div>
      <div class="search-item-actions">
        <button type="button" class="mini-btn" data-editar-id="${usuario.id}">Alterar</button>
        <button type="button" class="mini-btn del" data-excluir-id="${usuario.id}">Excluir</button>
      </div>
    `;
    DOM.resultadoBusca.appendChild(card);
  });

  vincularBotoesAcaoRapida(DOM.resultadoBusca);
}

function atualizarTabelaAtivos() {
  const res = ctrl.listar();
  const lista = res.sucesso && Array.isArray(res.dados) ? res.dados : [];

  DOM.tabelaUsuariosBody.innerHTML = "";
  if (lista.length === 0) {
    DOM.tabelaUsuariosBody.innerHTML = `
      <tr><td colspan="4" class="empty-cell">Nenhum registro ativo no arquivo.</td></tr>
    `;
    return;
  }

  lista.forEach(({ usuario, offset }) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><code>#${usuario.id}</code></td>
      <td><code>${offset}</code></td>
      <td>${escapeHtml(usuario.nome)}</td>
      <td>
        <div class="mini-actions">
          <button type="button" class="mini-btn" data-editar-id="${usuario.id}">Editar</button>
          <button type="button" class="mini-btn del" data-excluir-id="${usuario.id}">Excluir</button>
        </div>
      </td>
    `;
    DOM.tabelaUsuariosBody.appendChild(tr);
  });

  vincularBotoesAcaoRapida(DOM.tabelaUsuariosBody);
}

function vincularBotoesAcaoRapida(container) {
  container.querySelectorAll("[data-editar-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = Number(btn.dataset.editarId);
      ativarAba("atualizar");
      carregarUsuarioParaEdicao(id);
    });
  });

  container.querySelectorAll("[data-excluir-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = Number(btn.dataset.excluirId);
      ativarAba("excluir");
      DOM.excId.value = String(id);
      atualizarPreviewExclusao(id);
    });
  });
}

function carregarUsuarioParaEdicao(id) {
  limparErrosFormulario("atu");
  const res = ctrl.buscarPorId(id);
  if (!res.sucesso || !res.dados) {
    mostrarFeedback(res.mensagem, false);
    return;
  }
  const { usuario } = res.dados;
  DOM.atuId.value = String(usuario.id);
  document.getElementById("atu-nome").value = usuario.nome;
  document.getElementById("atu-cpf").value = aplicarMascaraCPF(usuario.cpf);
  document.getElementById("atu-dataNasc").value = aplicarMascaraData(usuario.dataNasc);
  document.getElementById("atu-numCel").value = aplicarMascaraCelular(usuario.numCel);
  document.getElementById("atu-email").value = usuario.email;
  document.getElementById("atu-senha").value = usuario.senha;
  mostrarFeedback(`Dados do usuário #${usuario.id} (${usuario.nome}) carregados para edição.`, true);
}

function renderizarEstrategiaAtualizacao(dados) {
  if (!dados) return;
  DOM.boxEstrategia.classList.remove("hidden");

  if (dados.estrategia === "sobrescrever") {
    DOM.boxEstrategia.innerHTML = `
      <span class="strategy-badge sobrescrever">ESTRATÉGIA: SOBRESCREVER IN-PLACE</span>
      <p>O registro atualizado coube no espaço original no <strong>offset ${dados.offset}</strong>. Bytes excedentes (se houver) foram zerados como <em>Espaço livre</em>.</p>
    `;
  } else if (dados.estrategia === "mover-para-o-fim") {
    DOM.boxEstrategia.innerHTML = `
      <span class="strategy-badge mover">ESTRATÉGIA: MOVER PARA O FIM (REALOCAÇÃO)</span>
      <p>O novo registro ficou maior que o espaço no <strong>offset ${dados.offsetAnterior}</strong>. O registro antigo recebeu <strong>Lápide = 01</strong> e o novo foi gravado no <strong>offset ${dados.offset}</strong>.</p>
    `;
  } else {
    DOM.boxEstrategia.innerHTML = `
      <span class="strategy-badge nenhuma">NENHUMA ALTERAÇÃO GRAVADA</span>
      <p>Os valores enviados são idênticos aos já gravados no offset ${dados.offset}.</p>
    `;
  }
}

function atualizarPreviewExclusao(id) {
  if (!Number.isInteger(id) || id <= 0) {
    DOM.excPreview.classList.add("hidden");
    return;
  }
  const res = ctrl.buscarPorId(id);
  if (!res.sucesso || !res.dados) {
    DOM.excPreview.classList.add("hidden");
    return;
  }
  const { usuario, offset } = res.dados;
  DOM.excPreview.innerHTML = `
    Alvo: <strong>#${usuario.id} · ${escapeHtml(usuario.nome)}</strong> (${escapeHtml(usuario.email)}) no <strong>offset ${offset}</strong>.
  `;
  DOM.excPreview.classList.remove("hidden");
}

function atualizarSessaoLogin() {
  const logado = ctrl.getUsuarioLogado();
  if (!logado) {
    DOM.sessaoAtiva.classList.add("hidden");
    return;
  }
  DOM.sessaoAtiva.innerHTML = `
    <div>
      <strong>Sessão ativa:</strong> ${escapeHtml(logado.nome)} (<code>#${logado.id}</code>)
    </div>
    <button type="button" id="btn-logout" class="btn btn-xs btn-secondary">Sair</button>
  `;
  DOM.sessaoAtiva.classList.remove("hidden");
  document.getElementById("btn-logout").addEventListener("click", () => {
    ctrl.logout();
    atualizarSessaoLogin();
    mostrarFeedback("Sessão encerrada.", true);
  });
}

function preencherFormularioAna() {
  document.getElementById("cad-nome").value = "Ana Lima";
  document.getElementById("cad-cpf").value = aplicarMascaraCPF("52998224725");
  document.getElementById("cad-dataNasc").value = aplicarMascaraData("10021995");
  document.getElementById("cad-numCel").value = aplicarMascaraCelular("31991239876");
  document.getElementById("cad-email").value = "ana.lima@gmail.com";
  document.getElementById("cad-senha").value = "1234";
}

function executarPresetRoteiro(preset) {
  if (preset === "ana-cadastrar") {
    ativarAba("cadastrar");
    preencherFormularioAna();
    mostrarFeedback("Formulário preenchido com Ana Lima. Clique em 'Gravar Registro no Arquivo'.", true);
  } else if (preset === "ana-buscar") {
    ativarAba("consultar");
    DOM.busTipo.value = "nome";
    DOM.busValor.value = "Ana Lima";
    const res = ctrl.buscarPorNome("Ana Lima");
    processarResultadoOperacao(res);
    renderizarResultadosBusca(res);
  } else if (preset === "ana-atualizar") {
    const busca = ctrl.buscarPorNome("Ana Lima");
    const alvo = busca.dados && busca.dados[0] ? busca.dados[0].usuario.id : 1;
    ativarAba("atualizar");
    carregarUsuarioParaEdicao(alvo);
    document.getElementById("atu-numCel").value = aplicarMascaraCelular("31987651234");
    mostrarFeedback("Telefone alterado para (31) 98765-1234 no formulário. Clique em 'Salvar Alterações'.", true);
  } else if (preset === "ana-excluir") {
    const busca = ctrl.buscarPorNome("Ana Lima");
    const alvo = busca.dados && busca.dados[0] ? busca.dados[0].usuario.id : 1;
    ativarAba("excluir");
    DOM.excId.value = String(alvo);
    atualizarPreviewExclusao(alvo);
    mostrarFeedback(`ID ${alvo} selecionado para exclusão lógica. Clique em 'Marcar Lápide como Excluído (01)'.`, true);
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}