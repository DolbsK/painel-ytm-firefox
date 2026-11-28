# painel-ytm-firefox

Extensão do Firefox para usar o YouTube Music numa tela touch pequena (feita para 1024x600, num painel de parede com Raspberry Pi 5). Ela mexe só na página `music.youtube.com` e não envia nenhum dado para fora dela.

## O que ela faz

- **Vídeo em miniatura:** você arrasta o vídeo com o dedo. Dois toques trocam entre pequeno e grande. O X esconde o vídeo e a música continua. Lugar e tamanho ficam no `localStorage` da página.
- **Barra de baixo para o dedo:** mostra Gostei, Salvar na playlist, Tela cheia e ⋮. O nome da música fica mais largo. Tocar no nome abre a playlist da música.
- **Carregando:** uma bolinha gira enquanto a página trava depois de um toque (o YouTube Music para de 3 a 4 s num Raspberry Pi).
- **Apertar e segurar** numa capa ou numa música abre um menu grande com Tocar, Aleatório, fila, biblioteca e playlist.
- **Voltar** devolve a página na mesma rolagem.
- **Busca sem perder o Início:** em tela estreita o YouTube Music põe a caixa de busca por cima do ☰ e do logo. A extensão põe a caixa ao lado deles. Tocar no logo volta ao Início.
- **Sem o aviso "Vídeo pausado. Quer continuar assistindo?":** a cada minuto a extensão renova o `window._lact` (hora do último toque que o YouTube Music usa). Se o aviso aparecer mesmo assim, ela toca no "Sim".

O YouTube Music cancela cliques depois de um toque de dedo, como proteção contra clique fantasma. Os botões da extensão contornam isso. Os comentários do `miniplayer.js` explicam como.

## Instalar

A extensão não é assinada pela Mozilla. Há dois caminhos.

**Teste rápido (some ao fechar o Firefox):**
1. Abra `about:debugging#/runtime/this-firefox`.
2. Clique em "Carregar extensão temporária" e escolha o `manifest.json`.

**Fixa, num Firefox que aceita extensão sem assinatura na pasta do sistema** (o Firefox do Raspberry Pi OS aceita, porque é compilado com `--with-unsigned-addon-scopes=app,system`):
1. Gere o `.xpi`:
   ```sh
   zip painel-ytm@dolbsk.xpi manifest.json miniplayer.js presenca.js
   ```
2. Copie o arquivo para `/usr/share/mozilla/extensions/{ec8030f7-c20a-464f-9b0e-13a3a9e97384}/`.
3. No `user.js` do perfil, ligue a leitura dessa pasta:
   ```js
   user_pref("extensions.enabledScopes", 13);
   user_pref("extensions.startupScanScopes", 8);
   user_pref("extensions.autoDisableScopes", 0);
   ```
4. Reinicie o Firefox.

Para atualizar: suba a versão no `manifest.json`, gere o `.xpi` de novo, copie e reinicie o Firefox.

## Limites

- A extensão depende de nomes internos da página do YouTube Music (`ytmusic-player`, `ytmusic-miniplayer`, `ytmusic-you-there-renderer`). Uma mudança do YouTube pode quebrar uma parte dela.
- O painel original também usa um `userContent.css` próprio, que fica fora deste repositório. Sem ele, a tela do player continua mostrando o vídeo.
- Não abra o Firefox com `--remote-debugging-port` para o uso do dia a dia. Com a porta, o `navigator.webdriver` fica `true` e o YouTube corta o áudio depois de 60 a 70 s de cada faixa.

Projeto independente, sem ligação com o YouTube ou o Google.

## Licença

MIT. Veja [LICENSE](LICENSE).
