## Para que serve

Mostrar a sua build para a party e ver a de cada um, sem mandar print nem link. Você cola o código do Path of Building, e quem está na mesma sala de voz do NextParty vê o resumo: classe, nível, gemas, itens e números (vida, escudo, mana, Spirit, dano, armadura, evasão e resistências).

## Como usar

1. No Path of Building, use **Share** (ou **Export**) para copiar o código da build.
2. Na interface do addon, cole o código e clique em **Usar e mostrar à party**.
3. Entre numa sala de voz com a party. No jogo, o painel **Party** mostra a build de cada um.

## Fase da build

Os guias (Maxroll, Mobalytics, o próprio Path of Building) guardam no código uma árvore, um conjunto de gemas e um de itens para cada fase, com o nível no título: "Level 1-12", "Act 2", "Endgame". O addon lê todos e, pelo nível do seu personagem, mostra o que usar agora.

- **O nível vem do log do jogo**: o addon lê o **Client.txt**, que o próprio jogo grava, e vê a linha de quando o personagem sobe de nível. É só leitura do arquivo: o jogo não é aberto nem tocado. Sem o app, ou antes do primeiro nível, dá para digitar o nível na interface.
- **O que mudar na árvore**: ao chegar numa fase nova, o painel diz os notáveis e keystones a pegar e a tirar desde a árvore da fase anterior, com o nome da árvore oficial, e quantas passivas pequenas mudam.
- **Aviso de fase nova**: quando o nível chega numa fase nova, o painel **Fase da build** avisa sobre o jogo e toca um som.
- Na interface, a lista de todas as fases mostra a faixa de nível que o addon entendeu de cada título.

## Árvore e planejador do jogo

- **Ver a árvore**: a árvore de passivas da build, com os dados oficiais da Grinding Gear Games. Arraste para mover e use a roda do mouse para aproximar.
- **Abrir no site oficial**: leva a mesma árvore ao visualizador do site do jogo.
- **Baixar para o planejador do jogo**: gera o arquivo `.build` do planejador de builds do próprio jogo. Ponha na pasta `Documents/My Games/Path of Exile 2/BuildPlanner` e o jogo carrega sozinho.

> O código colado fica neste computador. Só o resumo vai para quem está na sala de voz, e só enquanto você estiver nela.

## Perguntas frequentes

### Funciona com o Path of Building do Path of Exile 1?

Não. O código precisa ser do Path of Building do Path of Exile 2.

### Quem vê a minha build?

Só quem está na mesma sala de voz com você, enquanto você está nela. Saiu da sala, sumiu da party.
