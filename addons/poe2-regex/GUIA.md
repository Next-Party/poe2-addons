## Para que serve

Achar o item certo no baú ou no vendedor sem escrever regex à mão. Você marca o que o item precisa ter (vida, resistências, velocidade de movimento, atributos, dano, nível, raridade, tipo de item) e o mínimo de cada um, e o addon monta o texto mais curto que a busca do jogo aceita.

## Como usar

1. Na interface do addon, marque os termos e o mínimo de cada um. **Precisa de todos** ou **Basta um** muda como eles se juntam; o círculo cortado ao lado de um termo diz que o item não pode ter aquilo.
2. Dê um nome e guarde o regex.
3. No jogo, abra o baú ou o vendedor e aperte **Alt+F5**: o painel **Regex** aparece com os seus guardados. Clique num deles para copiar.
4. Clique na busca do jogo (Ctrl+F) e cole com **Ctrl+V**.

## Waystones

A aba **Waystones** monta a busca para a aba de mapas do baú: tier mínimo e máximo, os números do waystone (quantidade, raridade, tamanho dos grupos), raridade, corrompido ou não, e os mods que você quer ou não quer. Cada mod vira o menor trecho de texto que só ele tem, para caber no limite de caracteres da busca.

## Tablets e relíquias

As abas **Tablets** (os tablets do Atlas) e **Relíquias** (as do Trial of the Sekhemas) listam os mods que podem nascer neles. Marque em verde os que você quer (todos ou basta um) e em vermelho os que o item não pode ter.

> Os regex guardados ficam neste computador. O addon não lê nada do jogo: você copia e cola.

## Perguntas frequentes

### Por que o texto fica tão curto?

A busca do jogo tem limite de caracteres. O addon usa o menor pedaço de texto que só aquele mod tem, para caber mais termos.

### Funciona no vendedor?

Sim. A mesma busca vale no baú e na janela do vendedor.
