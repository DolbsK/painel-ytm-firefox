// Painel touch: vídeo em miniatura do YouTube Music (2026-11-25).
// A tela de 1024x600 é pequena e a miniatura cobria o conteúdo. Com isto:
//   - arrastar o vídeo com o dedo troca ele de lugar;
//   - dois toques rápidos no vídeo alternam entre pequeno e grande (desde a versão 1.2 não
//     há tamanho do meio nem botões - e +);
//   - o "X" esconde o vídeo e a música continua; o botão redondo do canto traz o vídeo de volta.
//     O X fica escondido e aparece por X_MS depois de um toque no vídeo (versão 1.3).
//     Um toque com o X à vista esconde o X (versão 1.4).
//   - bolinha de carregando no toque em link, capa ou música enquanto a página trava (versão 1.5).
//   - barra de baixo com "Gostei" à mostra e botão "Salvar na playlist" (versão 1.6).
//   - barra de baixo só com Gostei, Salvar, Tela cheia e ⋮, e o nome da música mais largo (1.7.1).
//   - botão "Tela cheia" na barra de baixo (versão 1.7). A tela do player (toque na barra) fica
//     sem o vídeo, só com A seguir e Letra: o vídeo cortado não cabia na tela (userContent.css).
//   - versão 1.8: voltar devolve a rolagem; tocar na música da barra abre a playlist dela; o ▶ da
//     capa fica 6 s à mostra depois do toque; apertar e segurar numa capa abre um menu grande.
//   - versão 1.8.1: a bolinha de carregando aparece no soltar do dedo; o voltar rola na hora.
//   - o vídeo fica por cima do cabeçalho e do menu lateral do YouTube Music (versão 1.3).
//   - versão 1.9.2: na busca, o ☰ e o logo ficam à vista (o logo leva ao Início).
// Lugar, tamanho e "escondido" ficam guardados no localStorage da página.
// A miniatura é o próprio ytmusic-player#player com player-ui-state="MINIPLAYER" (position: fixed,
// 320x180 em px da página). O tamanho muda por transform: scale, sem mexer no player do YouTube.
(() => {
  "use strict";
  const CHAVE = "painel-miniplayer";
  const ESCALAS = [0.5, 1];
  const TOQUE_DUPLO_MS = 350;  // dois toques dentro desse tempo trocam o tamanho
  const TOQUE_PX = 10;         // o dedo andou mais que isso: é arrasto, não toque
  const X_MS = 3000;           // tempo do X na tela depois do último toque no vídeo
  const MARGEM = 8;
  const BARRA = 64; // altura da barra do player embaixo (px da página)

  const salvo = (() => { try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch (e) { return {}; } })();
  const est = {
    escala: ESCALAS.includes(salvo.escala) ? salvo.escala : ESCALAS[0],
    x: typeof salvo.x === "number" ? salvo.x : null,
    y: typeof salvo.y === "number" ? salvo.y : null,
    oculto: !!salvo.oculto,
  };
  const guardar = () => localStorage.setItem(CHAVE, JSON.stringify(est));

  const estilo = document.createElement("style");
  estilo.textContent = `
    html.pk-mini ytmusic-player#player[player-ui-state="MINIPLAYER"] {
      left: var(--pk-x) !important; top: var(--pk-y) !important;
      right: auto !important; bottom: auto !important;
      transform: scale(var(--pk-s)) !important; transform-origin: 0 0 !important;
      transition: none !important;
    }
    /* O player fica dentro do ytmusic-player-page (z-index 2), abaixo do cabeçalho e do menu.
       Na miniatura essa caixa está abaixo da tela, então subir o z-index dela não cobre nada. */
    html.pk-mini ytmusic-player-page#player-page { z-index: 2147482000 !important; }
    html.pk-oculto ytmusic-player#player[player-ui-state="MINIPLAYER"] {
      visibility: hidden !important; pointer-events: none !important;
    }
    /* Em tela estreita o YouTube Music põe a caixa de busca com position: absolute a partir da
       esquerda do cabeçalho, por cima do ☰ e do logo. Sem eles não há como voltar ao Início.
       A caixa volta para o fluxo do meio do cabeçalho, ao lado do logo. */
    ytmusic-search-box[is-mobile-view] {
      position: relative !important; left: 0 !important; top: 0 !important;
      width: 100% !important; margin: 0 8px !important;
    }
    #pk-ctl, #pk-voltar { position: fixed; z-index: 2147483000; }
    html:not(.pk-mini) #pk-ctl, html.pk-oculto #pk-ctl { display: none !important; }
    html:not(.pk-mini) #pk-voltar, html:not(.pk-oculto) #pk-voltar { display: none !important; }
    #pk-ctl { touch-action: none; border-radius: 8px; }
    #pk-ctl.pk-ver { outline: 2px solid rgba(255,255,255,0.35); }
    #pk-ctl .pk-botoes { position: absolute; top: 4px; right: 4px; display: none; gap: 6px; }
    #pk-ctl.pk-ver .pk-botoes { display: flex; }
    #pk-ctl button, #pk-voltar {
      width: 34px; height: 34px; border-radius: 50%; border: 1.5px solid rgba(255,255,255,0.85);
      background: rgba(0,0,0,0.62); color: #fff; font: 700 20px/1 sans-serif; padding: 0;
      display: flex; align-items: center; justify-content: center; touch-action: manipulation;
    }
    #pk-ctl button:disabled { opacity: 0.35; }
    #pk-voltar { right: 12px; bottom: ${BARRA + 12}px; width: 46px; height: 46px; }
    #pk-voltar svg, #pk-ctl svg { width: 60%; height: 60%; fill: #fff; }
  `;
  document.documentElement.appendChild(estilo);

  // Sem innerHTML: o YouTube usa Trusted Types e recusa HTML em texto.
  const NS = "http://www.w3.org/2000/svg";
  function svg(d) {
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    const p = document.createElementNS(NS, "path");
    p.setAttribute("d", d);
    s.appendChild(p);
    return s;
  }
  function botao(acao, d) {
    const b = document.createElement("button");
    if (acao) b.dataset.a = acao;
    b.appendChild(svg(d));
    return b;
  }
  const ctl = document.createElement("div");
  ctl.id = "pk-ctl";
  const caixa = document.createElement("div");
  caixa.className = "pk-botoes";
  caixa.append(
    botao("fechar", "M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"));
  ctl.appendChild(caixa);
  const voltar = botao(null, "M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11l-4 4z");
  voltar.id = "pk-voltar";

  function montar() {
    if (!document.body) return false;
    if (!ctl.isConnected) document.body.appendChild(ctl);
    if (!voltar.isConnected) document.body.appendChild(voltar);
    return true;
  }

  let player = null;
  const base = () => [player.offsetWidth || 320, player.offsetHeight || 180];

  function aplicar() {
    const html = document.documentElement;
    const mini = !!player && player.getAttribute("player-ui-state") === "MINIPLAYER";
    html.classList.toggle("pk-mini", mini);
    html.classList.toggle("pk-oculto", mini && est.oculto);
    if (!mini) return;
    const [bw, bh] = base();
    const w = bw * est.escala, h = bh * est.escala;
    if (est.x === null) { est.x = innerWidth - w - MARGEM; est.y = innerHeight - BARRA - h - MARGEM; }
    est.x = Math.min(Math.max(MARGEM, est.x), Math.max(MARGEM, innerWidth - w - MARGEM));
    est.y = Math.min(Math.max(MARGEM, est.y), Math.max(MARGEM, innerHeight - BARRA - h - MARGEM));
    // O position: fixed do player conta a partir da caixa do ytmusic-player-page (ela tem
    // transform), não da tela. Origem dessa caixa = posição na tela menos left/top atuais.
    const r = player.getBoundingClientRect(), cs = getComputedStyle(player);
    const ox = r.left - (parseFloat(cs.left) || 0), oy = r.top - (parseFloat(cs.top) || 0);
    html.style.setProperty("--pk-x", (est.x - ox) + "px");
    html.style.setProperty("--pk-y", (est.y - oy) + "px");
    html.style.setProperty("--pk-s", est.escala);
    Object.assign(ctl.style, { left: est.x + "px", top: est.y + "px", width: w + "px", height: h + "px" });
  }

  // Toque duplo: troca entre pequeno e grande mantendo o canto de baixo à direita no lugar.
  function trocarEscala() {
    const i = (ESCALAS.indexOf(est.escala) + 1) % ESCALAS.length;
    const [bw, bh] = base();
    const dw = bw * (ESCALAS[i] - est.escala), dh = bh * (ESCALAS[i] - est.escala);
    est.escala = ESCALAS[i];
    est.x -= dw; est.y -= dh;
    aplicar(); guardar();
  }
  ctl.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    e.stopPropagation();
    if (b.dataset.a === "fechar") { est.oculto = true; ctl.classList.remove("pk-ver"); aplicar(); guardar(); }
  });
  voltar.addEventListener("click", e => { e.stopPropagation(); est.oculto = false; aplicar(); guardar(); });

  // Arrastar: qualquer ponto do vídeo fora dos botões.
  let arrasto = null;
  ctl.addEventListener("pointerdown", e => {
    if (e.target.closest("button")) return;
    arrasto = { id: e.pointerId, dx: e.clientX - est.x, dy: e.clientY - est.y,
                x0: e.clientX, y0: e.clientY, andou: false };
    ctl.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  ctl.addEventListener("pointermove", e => {
    if (!arrasto || e.pointerId !== arrasto.id) return;
    if (Math.hypot(e.clientX - arrasto.x0, e.clientY - arrasto.y0) > TOQUE_PX) arrasto.andou = true;
    if (!arrasto.andou) return;
    est.x = e.clientX - arrasto.dx; est.y = e.clientY - arrasto.dy;
    aplicar();
  });
  let ultimoToque = 0, timerX = null, xAntes = false;
  function verX(v) {
    ctl.classList.toggle("pk-ver", v);
    clearTimeout(timerX);
    if (v) timerX = setTimeout(() => ctl.classList.remove("pk-ver"), X_MS);
  }
  const soltar = e => {
    if (!arrasto || e.pointerId !== arrasto.id) return;
    const foiToque = !arrasto.andou && e.type === "pointerup";
    arrasto = null;
    if (foiToque) {
      // Um toque alterna o X. No toque duplo, o X volta a como estava antes do 1º toque.
      const agora = performance.now();
      if (agora - ultimoToque < TOQUE_DUPLO_MS) { ultimoToque = 0; verX(xAntes); trocarEscala(); return; }
      ultimoToque = agora;
      xAntes = ctl.classList.contains("pk-ver");
      verX(!xAntes);
    }
    guardar();
  };
  ctl.addEventListener("pointerup", soltar);
  ctl.addEventListener("pointercancel", soltar);

  // O YouTube Music troca o estado do player sem recarregar a página: observa o atributo.
  // A caixa do ytmusic-player-page anda durante a animação da troca de estado, e a origem
  // medida no meio dela sai errada: recalcula algumas vezes depois de cada troca.
  const obsPlayer = new MutationObserver(() => {
    aplicar();
    for (const ms of [150, 400, 800, 1500]) setTimeout(() => { if (!arrasto) aplicar(); }, ms);
  });
  function procurar() {
    const p = document.querySelector("ytmusic-player#player");
    if (p && p !== player) {
      player = p;
      obsPlayer.disconnect();
      obsPlayer.observe(p, { attributes: true, attributeFilter: ["player-ui-state"] });
      aplicar();
    }
    return montar() && !!player;
  }
  if (!procurar()) {
    const obs = new MutationObserver(() => { if (procurar()) obs.disconnect(); });
    obs.observe(document.documentElement, { childList: true, subtree: true });
  }
  addEventListener("resize", aplicar);
  setInterval(() => { if (!arrasto && document.documentElement.classList.contains("pk-mini")) aplicar(); }, 1000);

  // ---- Bolinha de carregando (versão 1.5).
  // Abrir playlist ou trocar de música deixa a página parada de 3 a 4 s no Pi (medido; igual no
  // Chromium). A bolinha aparece no toque e gira no compositor do Firefox, que anda mesmo com a
  // página parada. Some quando a página volta a responder.
  const ALVO = "a[href], ytmusic-play-button-renderer, ytmusic-responsive-list-item-renderer, " +
               "ytmusic-two-row-item-renderer, ytmusic-chip-cloud-chip-renderer, ytmusic-guide-entry-renderer, " +
               "ytmusic-pivot-bar-item-renderer, tp-yt-paper-item";
  const FORA = "#pk-ctl, #pk-voltar, #pk-menu, ytmusic-player-bar, ytmusic-miniplayer, ytmusic-menu-renderer, " +
               "ytmusic-like-button-renderer, tp-yt-paper-dialog, ytmusic-menu-popup-renderer, ytmusic-search-box";
  const TRAVA_MS = 250;     // atraso maior que isso no relógio = página parada
  const LIVRE_MS = 400;     // depois da última parada, espera isso livre para esconder
  const SEM_TRAVA_MS = 1500; // toque que não travou nada: esconde depois disso
  const MAX_MS = 12000;
  const carga = document.createElement("div");
  carga.id = "pk-load";
  carga.appendChild(document.createElement("div"));
  estilo.textContent += `
    #pk-load { position: fixed; left: 50%; top: 50%; width: 64px; height: 64px; margin: -32px 0 0 -32px;
      border-radius: 50%; background: rgba(0,0,0,0.6); pointer-events: none; z-index: 2147483600; display: none; }
    #pk-load.pk-on { display: block !important; }
    #pk-load > div { position: absolute; inset: 12px; border-radius: 50%; box-sizing: border-box;
      border: 5px solid rgba(255,255,255,0.22); border-top-color: #fff;
      animation: pk-gira 0.8s linear infinite; will-change: transform; }
    @keyframes pk-gira { to { transform: rotate(360deg); } }
  `;
  let cargaIni = 0, ultTic = 0, travou = false, fimTrava = 0, ticTimer = null;
  function tic() {
    const agora = performance.now();
    if (agora - ultTic > TRAVA_MS) { travou = true; fimTrava = agora; }
    ultTic = agora;
    const passou = agora - cargaIni;
    if ((travou && agora - fimTrava >= LIVRE_MS) || (!travou && passou >= SEM_TRAVA_MS) || passou >= MAX_MS) {
      carga.classList.remove("pk-on");
      carga.dataset.ms = Math.round(passou);  // para teste
      ticTimer = null;
      return;
    }
    ticTimer = setTimeout(tic, 50);
  }
  const cargaAlvo = t => t instanceof Element && t.closest(ALVO) && !t.closest(FORA);
  addEventListener("click", e => { if (cargaAlvo(e.target)) mostrarCarga(); }, true);
  // Versão 1.8.1: o toque de dedo nem sempre gerava o clique a tempo e a bolinha não aparecia.
  // Agora ela aparece também no soltar do dedo, se foi toque (não arrasto nem apertar e segurar).
  let cargaDown = null;
  addEventListener("pointerdown", e => {
    cargaDown = e.isTrusted && cargaAlvo(e.target) ? [e.pointerId, e.clientX, e.clientY, performance.now()] : null;
  }, true);
  addEventListener("pointerup", e => {
    const d = cargaDown; cargaDown = null;
    if (!d || d[0] !== e.pointerId || performance.now() - d[3] > 500 ||
        Math.hypot(e.clientX - d[1], e.clientY - d[2]) > TOQUE_PX || !cargaAlvo(e.target)) return;
    mostrarCarga();
  }, true);
  function mostrarCarga() {
    if (!carga.isConnected && document.body) document.body.appendChild(carga);
    carga.classList.add("pk-on");
    cargaIni = ultTic = performance.now();
    travou = false;
    clearTimeout(ticTimer);
    ticTimer = setTimeout(tic, 50);
  }

  // ---- Barra de baixo (versão 1.6).
  // 1. "Gostei": a barra já tem o botão, mas o YouTube Music o esconde em tela estreita
  //    (.ytMusicMiniPlayerActionBar). Fica à mostra, só o ícone; "Não gostei" continua escondido.
  // 2. "Salvar na playlist" fica só no menu ⋮ da barra. O botão novo abre esse menu sem mostrar
  //    (opacity 0) e toca no item, que abre a janela "Salvar em" do próprio YouTube Music.
  // 3. Versão 1.7.1: o lado direito fica só com Gostei, Salvar, Tela cheia e ⋮.
  //    Em vídeo com legenda o YouTube Music punha o botão de legenda ali, e o Gostei caía em cima
  //    dos controles do meio. O espaço entre as colunas cai de 50px para 8px: o nome da música
  //    ganha 41px (190 para 231px) e os controles do meio ficam no mesmo lugar.
  estilo.textContent += `
    ytmusic-miniplayer { column-gap: 8px !important; }
    ytmusic-miniplayer .ytMusicMiniPlayerRightSection > :not(.ytMusicMiniPlayerActionBar, #pk-salvar, #pk-tela, .ytMusicMiniPlayerMenuButton) {
      display: none !important; }
    ytmusic-miniplayer .ytMusicMiniPlayerActionBar { display: flex !important; align-items: center; }
    ytmusic-miniplayer .ytMusicMiniPlayerActionBar dislike-button-view-model { display: none !important; }
    ytmusic-miniplayer .ytMusicMiniPlayerActionBar like-button-view-model .ytSpecButtonShapeNextButtonTextContent { display: none !important; }
    ytmusic-miniplayer .ytMusicMiniPlayerActionBar like-button-view-model button {
      width: 48px !important; height: 48px !important; min-width: 48px !important; padding: 0 !important;
      border-radius: 50% !important; justify-content: center !important; background: transparent !important; }
    ytmusic-miniplayer .ytMusicMiniPlayerActionBar like-button-view-model .ytSpecButtonShapeNextIcon { margin: 0 !important; }
    ytmusic-miniplayer .ytMusicMiniPlayerActionBar like-button-view-model button::after { display: none !important; }
    #pk-salvar, #pk-tela { width: 48px; height: 48px; border-radius: 50%; border: none; background: transparent; padding: 0;
      margin: 0 4px; display: flex; align-items: center; justify-content: center; flex: none; touch-action: manipulation; }
    #pk-salvar svg, #pk-tela svg { width: 26px; height: 26px; fill: #fff; }
    #pk-salvar:active, #pk-tela:active { background: rgba(255,255,255,0.15); }
    html.pk-menu-oculto tp-yt-iron-dropdown { opacity: 0 !important; }
  `;
  const salvar = botao(null, "M14 10H3v2h11v-2zm0-4H3v2h11V6zm4 8v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zM3 16h7v-2H3v2z");
  salvar.id = "pk-salvar";
  salvar.title = "Salvar na playlist";
  // O YouTube Music usa a Polymer: depois de um toque de dedo ela cancela por 2,5 s todo clique
  // fora do ponto tocado (proteção contra clique fantasma), e os cliques abaixo no ⋮ e no item
  // eram cancelados. Segurar o toque aqui impede a Polymer de ligar essa proteção (versão 1.6.2,
  // achado com toque simulado: sem isto a janela não abria; com isto abriu).
  // Tela cheia (versão 1.7): a tecla "f" do YouTube Music funciona também com
  // o player fechado; o botão de tela cheia da página só funciona com a tela do player aberta.
  // A saída é pelo botão do painel (Esc), e a página volta para onde estava.
  const tela = botao(null, "M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z");
  tela.id = "pk-tela";
  tela.title = "Tela cheia";
  for (const b of [salvar, tela])
    for (const t of ["touchstart", "touchend"]) b.addEventListener(t, e => e.stopPropagation());
  const direita = () => document.querySelector("ytmusic-miniplayer .ytMusicMiniPlayerRightSection");
  function montarBarra() {
    const dir = direita(), menu = dir && dir.querySelector(".ytMusicMiniPlayerMenuButton");
    if (menu && tela.nextElementSibling !== menu) dir.insertBefore(tela, menu);
    if (menu && salvar.nextElementSibling !== tela) dir.insertBefore(salvar, tela);
  }
  montarBarra();
  setInterval(montarBarra, 1000);
  const esperar = ms => new Promise(r => setTimeout(r, ms));
  // Clique marcado como de mouse de verdade (versão 1.6.3). A proteção da Polymer contra clique
  // fantasma deixa passar o clique com sourceCapabilities.firesTouchEvents = false. Sem a marca,
  // um toque do dedo em qualquer lugar até 2,5 s antes cancelava os cliques no ⋮ e no item (era
  // preciso tocar 2 vezes). A marca vai na visão da página (wrappedJSObject).
  function clicarComoMouse(el) {
    const ev = new MouseEvent("click", {bubbles: true, cancelable: true, composed: true, view: window});
    try {
      Object.defineProperty(ev.wrappedJSObject, "sourceCapabilities",
        {value: cloneInto({firesTouchEvents: false}, window), configurable: true});
    } catch (err) { /* sem a marca: funciona se não houve toque nos últimos 2,5 s */ }
    el.dispatchEvent(ev);
  }
  const SALVAR_TXT = /salvar na playlist|save to playlist/i;
  // O clique do dedo nestes botões também pode ser cancelado pela Polymer, quando houve outro toque
  // até 2,5 s antes (visto no registro de cliques da página). Por isso o pointerup arma a ação:
  // se o clique chegar em até 150 ms, ela roda no clique (o menu abre depois dele e o clique não o
  // fecha como toque de fora); se a Polymer cancelar o clique, ela roda no fim dos 150 ms.
  function aoTocar(b, acao) {
    let down = null, timer = null, rodando = false;
    const rodar = () => {
      clearTimeout(timer); timer = null;
      if (rodando) return;
      rodando = true;
      Promise.resolve().then(acao).finally(() => { rodando = false; });
    };
    b.addEventListener("pointerdown", e => { down = [e.pointerId, e.clientX, e.clientY]; });
    b.addEventListener("pointercancel", () => { down = null; });
    b.addEventListener("pointerup", e => {
      const d = down; down = null;
      if (!d || d[0] !== e.pointerId || Math.hypot(e.clientX - d[1], e.clientY - d[2]) > TOQUE_PX) return;
      clearTimeout(timer);
      timer = setTimeout(rodar, 150);
    });
    b.addEventListener("click", e => {
      e.stopPropagation(); e.preventDefault();
      if (timer || e.detail === 0) rodar();  // detail 0: clique por script ou teclado
    });
  }
  aoTocar(salvar, abrirSalvar);
  aoTocar(tela, () => {
    if (document.fullscreenElement) return;
    document.body.dispatchEvent(new KeyboardEvent("keydown",
      {key: "f", code: "KeyF", keyCode: 70, which: 70, bubbles: true, composed: true}));
  });
  // Abre um menu do YouTube Music sem mostrar (opacity 0), lê os itens e, se "escolher" achar um,
  // toca nele e fecha o menu. Sem "escolher": só lê os itens e fecha. Item não achado: o menu
  // aparece normal para o dedo escolher.
  const ITEM_MENU = "ytmusic-menu-navigation-item-renderer, ytmusic-menu-service-item-renderer, " +
                    "ytmusic-toggle-menu-service-item-renderer";
  const textoItem = el => el.textContent.trim().replace(/\s+/g, " ");
  function fecharMenus() {
    for (const dd of document.querySelectorAll("tp-yt-iron-dropdown")) {
      if (dd.querySelector("ytmusic-menu-popup-renderer") && dd.getBoundingClientRect().height > 0) {
        try { (dd.wrappedJSObject || dd).close(); } catch (err) { /* fica aberto */ }
      }
    }
  }
  async function menuOculto(abrir, escolher) {
    const html = document.documentElement;
    html.classList.add("pk-menu-oculto");
    let itens = [], alvo = null;
    try {
      abrir();
      for (let i = 0; i < 30 && !itens.length; i++) {
        await esperar(100);
        const pop = [...document.querySelectorAll("ytmusic-menu-popup-renderer")].find(el => el.getBoundingClientRect().height > 0);
        if (pop) itens = [...pop.querySelectorAll(ITEM_MENU)].filter(el => el.getBoundingClientRect().height > 0);
      }
      alvo = escolher ? escolher(itens) : null;
      if (alvo) {
        clicarComoMouse(alvo.querySelector("a, tp-yt-paper-item") || alvo);
        // O clique por script não fecha o menu (o toque do dedo fecha): fecha pelo método dele.
        await esperar(150);
      }
      if (alvo || !escolher) fecharMenus();
    } finally {
      setTimeout(() => html.classList.remove("pk-menu-oculto"), (alvo || !escolher) ? 400 : 0);
    }
    return itens.map(textoItem);
  }
  function abrirSalvar() {
    const dir = direita(), b = dir && dir.querySelector(".ytMusicMiniPlayerMenuButton button");
    if (!b) return Promise.resolve();
    return menuOculto(() => clicarComoMouse(b), itens => itens.find(el => SALVAR_TXT.test(el.textContent)));
  }

  // ---- Versão 1.8.
  const rolador = () => document.querySelector("div#content.ytmusic-app");
  function navegar(endpoint) {
    const app = document.querySelector("ytmusic-app");
    if (app) app.dispatchEvent(new CustomEvent("yt-navigate",
      {bubbles: true, composed: true, detail: cloneInto({endpoint}, window)}));
  }
  const dentro = (e, sel) => e.target instanceof Element && e.target.closest(sel);

  // 1. Voltar devolve a rolagem. O YouTube Music monta de novo a página anterior uns 0,7 s depois
  //    do voltar e a deixa no topo (medido). A posição de cada endereço é a do último toque nele.
  //    Depois do voltar, espera a página trocar e rola até lá; páginas longas carregam mais
  //    prateleiras ao chegar no fim, então tenta por até VOLTA_MS. Um toque para a tentativa.
  const VOLTA_MS = 3000;
  const posicoes = new Map();
  let ultimaPos = null, urlVista = location.href, voltaTimer = null;
  const marcarPos = () => { const r = rolador(); if (r) ultimaPos = [location.href, r.scrollTop]; };
  function trocouUrl() {
    if (location.href === urlVista) return;
    if (ultimaPos && ultimaPos[0] === urlVista) posicoes.set(urlVista, ultimaPos[1]);
    urlVista = location.href;
  }
  setInterval(trocouUrl, 200);
  addEventListener("pointerdown", () => {
    if (voltaTimer) { clearInterval(voltaTimer); voltaTimer = null; }
    if (location.href === urlVista) marcarPos();
  }, true);
  // Versão 1.8.1: o Firefox só entrega o voltar depois de a página anterior estar montada (medido:
  // 0,7 s, já com a altura final). A 1.8 esperava a altura mudar e, sem mudança, rolava 1,5 s
  // depois. Agora rola na hora e corrige até VOLTA_MS se o YouTube Music voltar ao topo.
  addEventListener("popstate", () => {
    trocouUrl();
    const alvo = posicoes.get(location.href);
    if (voltaTimer) { clearInterval(voltaTimer); voltaTimer = null; }
    if (!alvo || !rolador()) return;
    const ini = performance.now();
    const rolar = () => {
      const r = rolador();
      if (performance.now() - ini > VOLTA_MS || !r) { clearInterval(voltaTimer); voltaTimer = null; return; }
      const meta = Math.min(alvo, r.scrollHeight - r.clientHeight);
      if (Math.abs(r.scrollTop - meta) >= 2) r.scrollTop = meta;
    };
    rolar();
    voltaTimer = setInterval(rolar, 50);
  });

  // 2. Tocar em qualquer ponto do nome da música na barra abre a playlist dela. Antes o toque no
  //    nome do cantor abria a página dele. Mix (rádio da música, lista RD...) não tem página de
  //    playlist (testado: página vazia); nele o toque abre a tela do player, que mostra a fila.
  //    O toque do dedo não chega ao YouTube Music; o clique por script (isTrusted false) chega.
  const ESQ = "ytmusic-miniplayer .ytMusicMiniPlayerLeftSection";
  let esqDown = null, esqTimer = null;
  function abrirListaAtual() {
    clearTimeout(esqTimer); esqTimer = null;
    let id = null;
    try { const mp = document.getElementById("movie_player"); id = (mp.wrappedJSObject || mp).getPlaylistId(); } catch (err) {}
    if (id && (!/^RD/.test(id) || /^RDCLAK/.test(id))) {
      marcarPos();
      mostrarCarga();
      // A troca de página para tudo logo no começo: espera a bolinha ser desenhada (2 quadros).
      requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() =>
        navegar({browseEndpoint: {browseId: "VL" + id}}), 0)));
      return;
    }
    const t = document.querySelector(ESQ + " .ytmusicTrackInfoTitle");
    if (t) clicarComoMouse(t);
  }
  addEventListener("pointerdown", e => {
    esqDown = e.isTrusted && dentro(e, ESQ) ? [e.pointerId, e.clientX, e.clientY] : null;
  }, true);
  addEventListener("pointerup", e => {
    const d = esqDown; esqDown = null;
    if (!d || d[0] !== e.pointerId || Math.hypot(e.clientX - d[1], e.clientY - d[2]) > TOQUE_PX) return;
    clearTimeout(esqTimer);
    esqTimer = setTimeout(abrirListaAtual, 150);
  }, true);
  for (const t of ["touchstart", "touchend", "mousedown", "mouseup"])
    addEventListener(t, e => { if (e.isTrusted && dentro(e, ESQ)) e.stopPropagation(); }, true);
  addEventListener("click", e => {
    if (!e.isTrusted || !dentro(e, ESQ)) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (esqTimer) abrirListaAtual();
  }, true);

  // 3. O ▶ da capa fica à mostra PLAY_MS depois de um toque, também quando o dedo desliza. Antes
  //    ele só aparecia com o dedo em cima (:hover) nas capas de "Ouvir de novo".
  const PLAY_MS = 6000;
  const CAPA = "ytmusic-two-row-item-renderer";
  estilo.textContent += `
    ${CAPA}.pk-play ytmusic-item-thumbnail-overlay-renderer #background,
    ${CAPA}.pk-play ytmusic-item-thumbnail-overlay-renderer #play-button { opacity: 1 !important; }
  `;
  let capaPlay = null, playTimer = null;
  addEventListener("pointerdown", e => {
    const c = dentro(e, CAPA);
    if (!c) return;
    if (capaPlay && capaPlay !== c) capaPlay.classList.remove("pk-play");
    c.classList.add("pk-play");
    capaPlay = c;
    clearTimeout(playTimer);
    playTimer = setTimeout(() => c.classList.remove("pk-play"), PLAY_MS);
  }, true);

  // 4. Apertar e segurar numa capa ou numa linha de música abre um menu grande: Tocar e os itens
  //    úteis do menu do próprio YouTube Music (Aleatório, Tocar a seguir, Adicionar à fila,
  //    biblioteca, Salvar na playlist). O menu do YouTube Music abre pelo evento contextmenu na capa
  //    (testado), sem aparecer; o menu grande toca no item dele. O menu do Firefox não aparece aí.
  const SEGURAR_MS = 550;
  const SEGURAVEL = CAPA + ", ytmusic-responsive-list-item-renderer";
  const UTEIS = [/^aleatório|^shuffle/i, /^tocar a seguir|^play next/i, /^adicionar à fila|^add to queue/i,
                 /biblioteca|library/i, /^salvar na playlist|^save to playlist/i];
  estilo.textContent += `
    #pk-menu { position: fixed; inset: 0; z-index: 2147483500; background: rgba(0,0,0,0.55);
      display: flex; align-items: center; justify-content: center; touch-action: none; }
    #pk-menu .pk-caixa { background: #212121; border-radius: 16px; padding: 8px 0; width: min(440px, 90vw);
      max-height: calc(100vh - 24px); overflow-y: auto; box-shadow: 0 8px 32px rgba(0,0,0,0.6); }
    #pk-menu .pk-tit { color: #aaa; font: 500 15px/1.3 Roboto, sans-serif; padding: 8px 20px 10px;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    #pk-menu button { display: block; width: 100%; height: 52px; border: none; background: transparent;
      color: #fff; font: 500 18px/1 Roboto, sans-serif; text-align: left; padding: 0 20px; }
    #pk-menu button.pk-toque { background: rgba(255,255,255,0.12); }
    #pk-menu.pk-saindo { opacity: 0; }
  `;
  const menu = document.createElement("div");
  menu.id = "pk-menu";
  let menuArmado = false, menuDown = null, menuTimer = null;
  // O menu some no soltar do dedo, mas fica na frente, invisível, por 450 ms: o clique que vem
  // depois do toque caía na capa de baixo e tocava outra coisa (visto no teste).
  const fecharMenu = () => {
    menu.classList.add("pk-saindo");
    clearTimeout(menuTimer);
    menuTimer = setTimeout(() => menu.remove(), 450);
  };
  function mostrarMenu(titulo, opcoes) {
    menu.replaceChildren();
    const cx = document.createElement("div");
    cx.className = "pk-caixa";
    const t = document.createElement("div");
    t.className = "pk-tit";
    t.textContent = titulo;
    cx.appendChild(t);
    for (const [rotulo, acao] of opcoes) {
      const b = document.createElement("button");
      b.textContent = rotulo;
      b.pkAcao = acao;
      cx.appendChild(b);
    }
    menu.appendChild(cx);
    menuArmado = false;  // o dedo que segurou ainda está na tela: só vale um toque novo
    clearTimeout(menuTimer);
    menu.classList.remove("pk-saindo");
    document.body.appendChild(menu);
  }
  menu.addEventListener("pointerdown", e => {
    menuArmado = true;
    menuDown = [e.pointerId, e.clientX, e.clientY];
    const b = e.target.closest("button");
    if (b) b.classList.add("pk-toque");
  });
  menu.addEventListener("pointerup", e => {
    for (const b of menu.querySelectorAll(".pk-toque")) b.classList.remove("pk-toque");
    const d = menuDown; menuDown = null;
    if (menu.classList.contains("pk-saindo")) return;
    if (!menuArmado || !d || d[0] !== e.pointerId || Math.hypot(e.clientX - d[1], e.clientY - d[2]) > TOQUE_PX) return;
    const b = e.target.closest("button");
    fecharMenu();
    if (b && b.pkAcao) b.pkAcao();
  });
  for (const t of ["click", "touchstart", "touchend", "mousedown", "mouseup", "contextmenu"])
    menu.addEventListener(t, e => { e.stopPropagation(); if (t === "click" || t === "contextmenu") e.preventDefault(); });

  const abrirMenuYT = c => () => {
    const b = c.getBoundingClientRect();
    c.dispatchEvent(new MouseEvent("contextmenu", {bubbles: true, cancelable: true, composed: true,
      clientX: b.x + 20, clientY: b.y + 20, button: 2, view: window}));
  };
  async function abrirMenuCapa(c) {
    const tit = c.querySelector(".title, yt-formatted-string.title, .title-column");
    const titulo = tit ? tit.textContent.trim().replace(/\s+/g, " ") : "";
    const textos = await menuOculto(abrirMenuYT(c), null);
    const opcoes = [];
    const play = c.querySelector("ytmusic-play-button-renderer");
    if (play) opcoes.push(["Tocar", () => clicarComoMouse(play)]);
    for (const re of UTEIS) {
      const txt = textos.find(x => re.test(x));
      if (txt) opcoes.push([txt, () => menuOculto(abrirMenuYT(c), itens => itens.find(el => textoItem(el) === txt))]);
    }
    if (opcoes.length) mostrarMenu(titulo, opcoes);
  }
  let seg = null, engolir = false, engolirTimer = null;
  const pararSeg = () => { if (seg) { clearTimeout(seg.timer); seg = null; } };
  function segurou() {
    seg.disparou = true;
    clearTimeout(seg.timer);
    abrirMenuCapa(seg.c);
  }
  addEventListener("pointerdown", e => {
    pararSeg();
    const c = e.isTrusted && dentro(e, SEGURAVEL);
    if (!c || dentro(e, "#pk-menu, ytmusic-menu-renderer")) return;
    seg = {c, id: e.pointerId, x: e.clientX, y: e.clientY, disparou: false, timer: setTimeout(segurou, SEGURAR_MS)};
  }, true);
  addEventListener("pointermove", e => {
    if (seg && !seg.disparou && e.pointerId === seg.id && Math.hypot(e.clientX - seg.x, e.clientY - seg.y) > TOQUE_PX) pararSeg();
  }, true);
  const soltarSeg = e => {
    if (!seg || e.pointerId !== seg.id) return;
    if (seg.disparou) {  // o toque que segurou não vale como toque na capa
      engolir = true;
      clearTimeout(engolirTimer);
      engolirTimer = setTimeout(() => { engolir = false; }, 1000);
    }
    pararSeg();
  };
  addEventListener("pointerup", soltarSeg, true);
  addEventListener("pointercancel", soltarSeg, true);
  addEventListener("touchend", e => { if (engolir && !dentro(e, "#pk-menu")) { e.preventDefault(); e.stopPropagation(); } }, true);
  addEventListener("click", e => {
    if (engolir && e.isTrusted && !dentro(e, "#pk-menu")) { engolir = false; e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  addEventListener("contextmenu", e => {
    if (!e.isTrusted || !dentro(e, SEGURAVEL)) return;
    e.preventDefault(); e.stopImmediatePropagation();  // sem o menu do Firefox e sem o do YouTube Music
    if (seg && !seg.disparou) segurou();
  }, true);
})();
