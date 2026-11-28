// Painel touch: sem o aviso "Vídeo pausado. Quer continuar assistindo?" (versão 1.9, 2026-11-28).
// O YouTube Music pausa a música quando ninguém toca na página por um tempo. Ele mede isso pelo
// window._lact (hora do último toque ou tecla). Num painel na parede a música toca horas sem ninguém mexer.
//   1. A cada minuto o script grava a hora atual no _lact da página.
//   2. Se o aviso aparecer mesmo assim, o script toca no "Sim" e, se a música ficou pausada
//      pelo aviso, dá play de novo.
(() => {
  "use strict";
  const pagina = window.wrappedJSObject;
  const marcarPresenca = () => { try { pagina._lact = Date.now(); } catch (e) {} };
  marcarPresenca();
  setInterval(marcarPresenca, 60 * 1000);

  const visivel = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).display !== "none";
  const responderAviso = () => {
    const aviso = document.querySelector("ytmusic-you-there-renderer");
    const janela = aviso && aviso.closest("tp-yt-paper-dialog");
    if (!aviso || !visivel(janela || aviso)) return;
    const sim = aviso.querySelector("yt-button-renderer[dialog-confirm] button, yt-button-renderer button, button");
    if (!sim) return;
    marcarPresenca();
    sim.click();
    console.log("[painel-ytm] aviso de presença respondido", new Date().toLocaleTimeString());
    setTimeout(() => {
      const v = document.querySelector("video");
      if (v && v.paused && !v.ended) v.play().catch(() => {});
    }, 1500);
  };
  setInterval(responderAviso, 2000);
})();
