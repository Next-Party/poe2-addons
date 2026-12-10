# Addons do Path of Exile 2

[English](README.md) | **Português** | [Español](README.es.md)

Os addons de Path of Exile 2 que o [NextParty](https://nextpartyapp.com) instala. Este repositório é a fonte: o que roda é o que a CI daqui gera, a partir do commit publicado. Qualquer pessoa pode ler o código, conferir o que cada addon pede ao app e rodar tudo na própria máquina.

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.

Cada addon entrega:

- **a interface**: a página dele, com a configuração, as listas e o histórico. Quem hospeda abre como quiser; no NextParty, em "Abrir addon", numa janela à parte;
- **os painéis do overlay**: o que ele mostra sobre o jogo, dentro da janela transparente do motor do overlay ([Next-Party/overlay](https://github.com/Next-Party/overlay)). A moldura, o arrastar, o tamanho e a opacidade são do motor; o addon só desenha o conteúdo;
- **a página de fundo**: sem tela, aberta e escondida enquanto o addon está instalado. É onde ficam os atalhos e a troca com a sala de voz.

Nenhuma página fala direto com o app: tudo passa pelo host (`shared/host`), pelo protocolo do kit do [Next-Party/overlay](https://github.com/Next-Party/overlay), e cada permissão precisa estar no `manifest.json` do addon.


## Os addons e o que cada um pode ler

| Addon | Páginas | Permissões | O que lê e para onde vai |
| --- | --- | --- | --- |
| [`poe2-cambio`](addons/poe2-cambio/manifest.json): câmbio | interface, fundo, painel "Câmbio" | `shortcuts`, `overlay` | O resumo do câmbio, deste mesmo site (`data/cx`). O atalho só abre e fecha o painel. Nada sai do PC. |
| [`poe2-item`](addons/poe2-item/manifest.json): consulta do item | interface, fundo, painel "Item" | `clipboard.onShortcut`, `shortcuts`, `overlay` | Lê a área de transferência só quando você aperta o atalho, depois de copiar o item no jogo com Ctrl+C. O item fica no PC; a lista de mods perigosos e as últimas consultas também. A busca de equipamento abre no navegador, no site oficial. |
| [`poe2-build`](addons/poe2-build/manifest.json): build da party | interface, fundo, painéis "Party" e "Fase da build" | `overlay`, `game.files` | O código do Path of Building que você cola fica no PC. O `logs/Client.txt` da pasta do jogo, só para saber o nível do personagem. Só o resumo (classe, nível, gemas, itens e números) vai a quem está na mesma sala de voz, e só enquanto você estiver nela. |
| [`poe2-campanha`](addons/poe2-campanha/manifest.json): campanha | interface, fundo, painel "Campanha" | `shortcuts`, `overlay`, `game.files` | As áreas do jogo, deste mesmo site (`data/zones.json`), e o `logs/Client.txt` da pasta do jogo, só para saber em que área você entrou. O passo atual e as suas notas ficam no PC. |
| [`poe2-filtro`](addons/poe2-filtro/manifest.json): filtro da party | interface, fundo | nenhuma | O seu .filter e as suas regras ficam no PC. Só os destaques (nomes de base, cor, som) vão a quem está na mesma sala de voz. O arquivo é baixado; nada é escrito na pasta do jogo. |
| [`poe2-regex`](addons/poe2-regex/manifest.json): regex da busca | interface, fundo, painel "Regex" | `shortcuts`, `overlay` | Nada do jogo. Os regex guardados ficam no PC; o painel copia um para você colar na busca do jogo com Ctrl+V. |
| [`poe2-craft`](addons/poe2-craft/manifest.json): simulador de craft | interface | nenhuma | Os mods e as bases, deste mesmo site (`data/crafting.json`). Nada sai do PC. |
| [`poe2-instill`](addons/poe2-instill/manifest.json): Instill | interface | nenhuma | As receitas, deste mesmo site (`data/instill.json`). As emoções que você digita ficam no PC. |
| [`poe2-servicos`](addons/poe2-servicos/manifest.json): serviços | interface, fundo, painel "Serviços" | `shortcuts`, `overlay` | Os seus anúncios e o nome do personagem ficam no PC. Só os anúncios vão a quem está na mesma sala de voz, e só enquanto você estiver nela. O whisper é copiado para você colar no chat do jogo. |

O que cada permissão quer dizer (a lista é fechada, e o app nega o que não está no manifesto):

| Permissão | O que faz |
| --- | --- |
| `clipboard.onShortcut` | Lê a área de transferência só quando você aperta o atalho do addon. |
| `shortcuts` | Recebe os atalhos do addon: o app lê a tecla e avisa o addon. Nunca manda tecla. |
| `overlay` | Põe os painéis do addon na janela transparente sobre o jogo. |
| `game.files` | Lê, na pasta do jogo, só os arquivos que o manifesto declara (a campanha: `logs/Client.txt`). É leitura de arquivo: o jogo não é aberto nem tocado. |


## O que nenhum addon faz

Seguindo a política de ferramentas de terceiros da Grinding Gear Games:

- não lê a memória do jogo; dos arquivos dele, só a campanha lê o `Client.txt`, o log que o jogo grava;
- não injeta código no jogo;
- não manda tecla nem clique ao jogo: o Ctrl+C é você quem aperta;
- não lê a tela do jogo;
- não dispara nada sozinho no jogo, por relógio, por arquivo ou por tela;
- não usa endereços do site da GGG que não estão na documentação de desenvolvedor dela (a busca de trade é aberta no seu navegador, como você faria à mão);
- não pede nem guarda senha, cookie ou sessão do site da GGG.

Os addons são grátis e ficam fora de qualquer plano pago: a GGG não permite que o conteúdo dela gere receita. A GGG não aprova ferramentas uma a uma; leia a política dela antes de usar. O uso é por sua conta e risco.


## De onde vêm os dados

- **Câmbio**: a API pública da Currency Exchange da GGG (`web.poecdn.com/api/currency-exchange/poe2/<hora>`), sem token. Ela não libera chamada direta do navegador e cada hora tem uns 700 KB, então o serviço daqui (`server/cx-sync.ts`) guarda 8 dias de horas e escreve um resumo por liga em `data/cx`. O valor de cada item é a média do que foi trocado de fato (o volume de um lado sobre o do outro), em Exalted Orb, nas últimas 6 horas; os pares sem Exalted entram pelo valor do Divine e do Chaos.
- **Nomes dos itens e áreas da campanha**: o [RePoE](https://github.com/repoe-fork/repoe-fork), que publica os dados do jogo em JSON (`npm run data` gera `public/data/items.json` e `zones.json`). Os nomes oficiais das áreas e dos chefes em português e espanhol saem do cliente do jogo (`npm run names`, com o jogo fechado; grava `scripts/game-names.json`).
- **Mods e bases do craft**: também do RePoE (`public/data/crafting.json`). Os mods de waystone também (`public/data/waystones.json`), cada um com o menor trecho de texto que só ele tem, para o regex da busca. O jogo não publica o peso dos mods, então o simulador dá a mesma chance a todo mod que cabe.
- **Mapa da área**: os desenhos do [Exile-UI](https://github.com/Lailloken/Exile-UI) (licença MIT, ver [NOTICE.md](NOTICE.md)), copiados para `public/layouts` com `npm run layouts`.

## O site
A raiz do site (poe2.nextpartyapp.com) é o catálogo dos addons, e `/<id>/` é o guia de cada um, com um teste do addon rodando no navegador, dentro do motor do overlay de verdade (overlay.nextpartyapp.com): o guia faz o papel do NextParty (`shared/catalog/demo-host.ts`) e responde com exemplos. O HTML sai pronto no build, do `jogo.json`, dos manifestos e do `GUIA.md` de cada addon (`shared/catalog/render.ts`). No teste, as páginas do addon abrem com `?demo=1`: guardam no `sessionStorage` da aba (não no `localStorage`) e os botões fazem o papel das teclas e do item copiado.


## Rodar na sua máquina

Precisa do Node 24.

```sh
npm install
npm run data     # nomes dos itens e áreas
npm run cx       # baixa as horas do câmbio (a primeira vez leva uns minutos) e escreve public/data/cx
npm run dev      # o site em http://localhost:5181; a lista das páginas de cada addon em /dev.html
npm run check    # lint, tipos, testes, manifestos, permissões, cores e build
```

O `npm run dev` liga um host de exemplo (`shared/dev-host.ts`). Abra a página de fundo de um addon numa aba e o painel ou a interface em outra: elas se falam como fariam pelo host. A lista tem botões que mandam um item de exemplo como se você tivesse copiado no jogo e apertado o atalho, e o código de uma build de exemplo do Path of Building. Para ver a party, abra as páginas também com `?user=u-bruno` (outra pessoa na sala de voz). Num painel, `?preview=1` mostra o exemplo da prévia; `?lang=en` e `?lang=es` trocam o idioma.

No build (`npm run build`, em `dist/`), cada addon vira uma pasta com as páginas e o `manifest.json`, e os dados ficam em `dist/data`. No servidor, `node server/cx-sync.ts --watch` com `CX_OUT` apontando para a pasta `data` servida reescreve o câmbio a cada hora (`CX_STATE` guarda as horas). `VITE_HOST_ORIGINS` (origens separadas por vírgula) no build fixa quem pode hospedar as páginas.

O kit vem do Next-Party/overlay, copiado em `vendor/overlay-kit` e preso a um commit. O tema `poe2` está em `vendor/overlay-kit/temas/poe2` e ainda precisa entrar no Next-Party/overlay.


## Como o repositório está organizado

- `addons/<id>/`: um addon por pasta, com `manifest.json`, as páginas (`interface.html`, um `.html` por painel e `background.html`) e o código em `src/`;
- `shared/`: o que mais de um addon usa: o host (`shared/host`, o mesmo do repositório do EVE), os textos em três idiomas (`shared/i18n`), os componentes (`shared/ui`, `shared/components`), as bibliotecas do PoE2 (`shared/lib/poe2-*`: o leitor do item copiado, o câmbio e os dados) e os nomes dos tons da interface (`shared/theme`), tirados do tema do overlay;
- `server/`: o serviço do câmbio;
- `scripts/`: as conferências da CI e o `poe2-data.ts`;
- `vendor/overlay-kit/`: o kit dos addons (manifesto, protocolo, o SDK das páginas) e o tema `poe2`.

Cor escrita só no tema do overlay (`vendor/overlay-kit/temas/poe2`); `shared/theme/poe2.css` só dá nome aos tons a partir dele, e o resto usa as variáveis.


## Addon novo entra por PR

1. Crie `addons/<id>/` com o `manifest.json`, as páginas e o código. Use só `shared/` e o próprio addon: um addon não importa outro.
   Junto, o guia do site: o `index.html` (copie o de outro addon) e o `GUIA.md` (para que serve, como usar, perguntas frequentes). Os atalhos e o "o que ele acessa" saem do manifesto (`access`).
2. Declare no manifesto só as permissões que o código usa.
3. A CI confere: lint, tipos, testes, o manifesto, que cada função do host usada tem a permissão declarada (`scripts/check-permissions.ts`), que não há cor fora do tema e que o build passa.
4. A equipe revisa. Depois do merge, o addon aparece sozinho na lista do NextParty.

Achou um problema? Escreva para social@nextpartyapp.com.


## Licença

O nosso código está sob a [licença MIT](LICENSE). Ela não cobre nomes, imagens e dados do Path of Exile 2, que são da Grinding Gear Games. Path of Exile é marca da Grinding Gear Games.
