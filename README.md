[English](README.en.md)

<img src="public/icon.png" width="64" alt="Logo do Arsenal">

# Arsenal: planejador de skins e preços de CS2

Monte seu inventário de CS2, compare preços e veja quanto falta investir depois de descontar as skins que você já tem.

![Simulador com as dez pistolas, a Glock-18 do inventário e o progresso por categoria](docs/img/home.png)

## Funcionalidades

As imagens usam um perfil fictício e preços de demonstração.

### Simulador guiado

Escolha uma arma, selecione a skin e o desgaste e volte à grade para continuar. Você pode manter o modelo padrão, usar uma skin do inventário ou pular a arma. Para facas, luvas e armas compartilhadas, escolha uma skin por lado ou use a mesma em CT e TR pagando uma vez.

![Escolha de uma Glock-18 no Simulador, da grade até a inclusão no plano](docs/img/fluxo.gif)

### Agentes, adesivos e outros itens

Escolha um agente para CT e outro para TR, ou mantenha os modelos padrão. Em **Outros itens**, consulte adesivos, caixas, cápsulas, chaveiros, patches, kits de música, grafites, pins e passes. Filtre adesivos por acabamento, equipe, jogador, campeonato, cápsula e preço, e defina quantas unidades quer de cada item.

![Escolha de agente para os lados CT e TR](docs/img/agentes.png)

### Comparação de mercados e versões

Compare Steam, Buff163, CSFloat e Skinport por desgaste ou alterne entre Normal, StatTrak™ e Souvenir quando disponíveis. O menor preço válido aparece em verde. Um preço acima do dobro ou abaixo da metade da mediana dos outros mercados recebe o aviso **fora da curva** e fica fora da disputa pelo menor preço.

![Glock-18 Block-18 alternando entre os quatro mercados e as três versões](docs/img/comparar.gif)

[Abrir tabela de mercados](docs/img/precos-mercados.png) · [Abrir tabela de versões](docs/img/precos-versoes.png)

### Inventário público da Steam

Cole o link do perfil ou do inventário, o ID personalizado ou o SteamID64 e confira a prévia antes de confirmar. Em **Incluir na cotação**, escolha quais grupos entram no total e na fila de consultas. A busca e o filtro de exibição alteram apenas o que aparece na tela.

![Inventário com skins marcadas para cotação e caixas e grafites desmarcados](docs/img/inventario.png)

### O Plano

O total desejado inclui todas as escolhas, e **Falta comprar** desconta o que já existe no inventário com a mesma skin, versão e desgaste. Nos itens com quantidade, o plano cobra só as unidades que faltam. O saldo reservado e o valor líquido de vendas previstas reduzem o aporte, sem executar transações. Em **Cópia do plano**, baixe ou importe um JSON com escolhas, preços manuais e saldo e revise as mudanças antes de substituir o plano.

![Orçamento de quatro skins com uma já disponível, saldo e previsão de venda](docs/img/plano.png)

### Atualizar tudo

Escolha se quer atualizar mercados, plano e inventário e abra a fila para conferir a origem de cada item. A fila reúne nomes repetidos, ignora itens padrão ou sem mercado e, por padrão, pula cotações de menos de 24 horas. O app atualiza os mercados primeiro, espera cinco segundos entre consultas Steam e preserva os resultados se a Steam bloquear a fila.

![Prévia da fila com a contagem e o tempo diminuindo ao desmarcar o inventário](docs/img/atualizar.gif)

[Abrir fila expandida](docs/img/atualizar-tudo.png)

### Idiomas e moedas

Use português, inglês ou espanhol e escolha a moeda pelo botão no cabeçalho. O modo automático tenta o país público do perfil e depois a região do navegador, sem pedir GPS. O app consulta o câmbio na primeira abertura e usa reais até receber as taxas.

<img src="docs/img/celular.png" width="320" alt="O Plano em uma tela de 390 pixels com idioma português e preços em reais">

## Como usar

Você precisa do Windows 10 ou 11 de 64 bits. O Node.js já vem no pacote.

1. Baixe o [Arsenal-windows-x64.zip](https://github.com/KZA86/CS-ARSENAL/releases/latest/download/Arsenal-windows-x64.zip).
2. Extraia todos os arquivos para uma pasta sua, como Documentos.
3. Abra `Arsenal.exe`, o arquivo com o "A" verde. O Arsenal abre no navegador.

O `Arsenal.exe` não tem assinatura digital, então o Windows pode mostrar um aviso na primeira vez: clique em **Mais informações** e em **Executar assim mesmo**. O código dele está em [scripts/Arsenal.cs](scripts/Arsenal.cs).

Sincronize um inventário público ou escolha **Continuar sem sincronizar**. A escolha fica salva e o botão de perfil reabre a janela.

Na primeira abertura, **Cotação indisponível** aparece enquanto faltam dados. Sem internet, use preços manuais e cotações já salvas. Novas consultas exigem conexão. Totais com itens sem preço aparecem como parciais.

Para fechar o Arsenal, feche a janela **Arsenal - servidor local**, que fica minimizada na barra de tarefas.

### Atualizar sem perder o plano

1. Feche o Arsenal pela janela **Arsenal - servidor local**.
2. Baixe e extraia a versão nova em outra pasta.
3. Copie a pasta `local` da versão antiga para dentro da nova, antes de abrir. Se já abriu a nova, feche-a e substitua a `local` dela.
4. Abra o `Arsenal.exe` da pasta nova. Apague a antiga só depois de conferir o plano.

### Usar o código-fonte

Instale o Node.js 26 com npm, execute na pasta do projeto e acesse [http://127.0.0.1:4178/](http://127.0.0.1:4178/).

```sh
npm install
npm start
```

Com o Node.js instalado, o `Arsenal.exe` também funciona na pasta do código. Para gerar o pacote da Release em `dist/`, rode `node scripts/package.cjs`, que usa só o que já está em commit.

## Privacidade

O servidor aceita apenas conexões do próprio computador. O banco SQLite fica em `local/`, fora do Git. Para fazer backup, pare o servidor e copie essa pasta. Compartilhe apenas os arquivos versionados.

O Arsenal só lê inventários públicos. O identificador informado vai à Steam para a sincronização e as miniaturas externas são solicitadas aos servidores de imagens. As demais consultas externas buscam preços e câmbio. O plano, o saldo e as vendas previstas ficam no computador.

## Fontes de dados

- [ByMykel CSGO-API](https://github.com/ByMykel/CSGO-API) fornece o catálogo. Para atualizar agentes, adesivos e outros itens, rode `node scripts/items.cjs`. A avaliação usa o nome de mercado da Steam e não soma valores de float, padrão, fase ou adesivos aplicados.
- [CSGOTrader](https://csgotrader.app/prices/) fornece os arquivos de referência em USD. O servidor tenta atualizá-los ao abrir, no máximo uma vez a cada 24 horas, ou sob demanda. Se uma fonte falhar ou trouxer dados mais antigos, o app conserva a última versão válida dela. Consulte os termos da fonte antes de reutilizar os dados.
- [Mercado da Steam](https://steamcommunity.com/market/) fornece menor anúncio, mediana e volume quando disponíveis, sujeitos aos [termos da Steam](https://store.steampowered.com/subscriber_agreement/) e limites de consulta. Uma cotação individual recebe um alerta após sete dias. A prioridade é preço manual, cotação individual e mercado de referência, nessa ordem.
- [ExchangeRate-API](https://www.exchangerate-api.com/) fornece o câmbio com [atribuição e cache local](https://www.exchangerate-api.com/docs/free). Os códigos territoriais vêm do [Unicode CLDR](CLDR-LICENSE.txt). Preços de mercado ficam em USD e são convertidos na exibição. Saldo, vendas, cotações individuais e preços manuais ficam em centavos de real.

| Mercado | Referência |
| --- | --- |
| [Steam](https://prices.csgotrader.app/latest/steam.json) | Primeira média disponível entre 24 h, 7, 30 e 90 dias |
| [Buff163](https://prices.csgotrader.app/latest/buff163.json) | Menor anúncio |
| [CSFloat](https://prices.csgotrader.app/latest/csfloat.json) | Menor anúncio ou preço de referência |
| [Skinport](https://prices.csgotrader.app/latest/skinport.json) | Menor anúncio ou preço sugerido |

O saldo Steam não pode ser sacado. Os outros mercados cobram taxas próprias, então os valores servem como referência.

## Testes

Após `npm install`, execute `npm test` e `npm run test:ui`. A interface usa Chrome, Playwright e SQLite em memória nas portas 49387, 49388 e 49389. Para recriar as imagens e os GIFs nos dois idiomas, rode `npm install --no-save sharp` e depois `npm run screenshots`. O script usa a porta 49482, dados fictícios e mercados offline.

## Licença

O código do Arsenal está sob a [licença MIT](LICENSE). O catálogo segue a [licença do ByMykel CSGO-API](https://github.com/ByMykel/CSGO-API#license). As miniaturas e os emblemas CT e TR pertencem à Steam/Valve e ficam fora da licença MIT do Arsenal. O app baixa os preços e o câmbio durante o uso. Os arquivos desses provedores não são distribuídos no repositório. O pacote para Windows inclui o Node.js, com a licença dele em `NODE-LICENSE.txt`.
