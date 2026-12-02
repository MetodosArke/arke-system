# Estimativa da composição corporal por foto

Especificação de 02/12/2026, para executar na terça-feira, 08/12/2026. Aguarda a revisão do responsável na abertura do trabalho.

## Objetivo

A leitura por foto deixa de ser só postura e passa a estimar também as medidas do corpo e a composição: o % de gordura, a massa gorda e a massa magra. O objetivo é deixar o acompanhamento mais leve, sem depender de encontro presencial entre o professor ou o mentor e o aluno.

É **estimativa**, e a tela diz isso com todas as letras, como os apps do gênero fazem. A avaliação física continua sendo o número de referência.

**Sucesso:**
- a pessoa tira as fotos no próprio celular e, com altura, peso e sexo, recebe uma faixa de % de gordura, a massa gorda, a massa magra e as medidas estimadas de cintura, quadril e pescoço;
- a foto continua sem sair do celular: só os números ficam gravados;
- antes de qualquer cliente ver o resultado, a regra é calibrada contra a fita métrica (e a bioimpedância, quando houver) no dia de avaliações;
- o resultado aparece no Mapa (prévia e relatório), na pré-consulta e na ficha do mentor.

## Decisões do responsável (02/12/2026)

| Tema | Decisão |
|---|---|
| Composição corporal por foto | Passa a valer, como estimativa. **Supera** a decisão de 01/12/2026 ("só pela avaliação física, nunca por foto"), na especificação da operação do mentor |
| Referência em outros apps | Pode seguir o que os apps fazem (a função, o fluxo). Não copia código, texto, marca nem visual |
| Por quê | Deixar o processo mais leve, sem depender do presencial |
| Quando | Terça-feira, 08/12/2026 |

## O que já existe e não muda

- **A autoleitura postural** no celular (Mapa público e pré-consulta), com as 4 fotos (frente, costas, perfil direito e perfil esquerdo), o timer e o celular apoiado.
- **O leitor no aparelho** (`src/lib/motorPostural.ts`): já devolve os pontos do corpo **e o contorno recortado do fundo** (`outputSegmentationMasks: true`, o campo `mascara`). Hoje só os pontos são usados. Não entra biblioteca nova.
- **A regra "só desenho, sempre":** foto nenhuma é gravada nem sai do celular (`leituraPostural.guarda`).
- **A calibração da postura** (concordo ou não concordo, Visão Master → Calibração da postura).
- **O score não tem nada corporal:** o peso e a gordura continuam fora dele.

## 1. Como a estimativa é calculada (regra pura, no celular)

Arquivo novo `src/lib/composicaoCorporal.ts`, sem React nem Supabase, com teste ao lado.

1. **Entradas:** o contorno e os pontos das fotos de **frente** e de **perfil** (o perfil direito; o esquerdo como reserva), a altura (cm), o peso (kg) e o sexo para a fórmula.
2. **Escala:** a altura informada dividida pela altura do contorno em pixels (do alto da cabeça ao calcanhar). Cada foto tem a sua escala.
3. **Larguras e profundidades:** no contorno, linha a linha:
   - **pescoço:** a menor largura entre o queixo (pontos da boca) e os ombros;
   - **cintura:** a menor largura entre os ombros e o quadril, no terço de baixo;
   - **quadril:** a maior largura na altura dos pontos do quadril.

   A frente dá a largura, e o perfil dá a profundidade, na mesma altura relativa.
4. **Circunferência:** elipse com os dois eixos (largura e profundidade), pela aproximação de Ramanujan.
5. **% de gordura:** a fórmula da Marinha americana, em centímetros:
   - masculino: `495 / (1,0324 − 0,19077 × log10(cintura − pescoço) + 0,15456 × log10(altura)) − 450`;
   - feminino: `495 / (1,29579 − 0,35004 × log10(cintura + quadril − pescoço) + 0,22100 × log10(altura)) − 450`.
6. **Faixa:** o valor central, mais ou menos a margem da versão da regra. A margem começa em 3 pontos percentuais e é ajustada pela calibração. Faixas de exibição arredondadas para inteiros.
7. **Massas:** a massa gorda é o peso vezes o %, e a massa magra é o peso menos a massa gorda. As duas também em faixa.
8. **A versão da regra** (`VERSAO_COMPOSICAO`) vai junto com cada resultado, como na postura.

**Foto que não serve não estima.** Corpo cortado, contorno sem confiança, perfil que não é perfil (pelos pontos dos dois ombros quase sobrepostos) ou valor fora do plausível (cintura menor que o pescoço, % abaixo de 3 ou acima de 60): a tela pede para refazer a foto, com o motivo. Não sai número ruim.

## 2. O que a pessoa informa

- **Altura e peso:** perguntados no passo das fotos. No aluno, vêm preenchidos da última avaliação física ou da pré-consulta, quando houver.
- **Sexo, para a fórmula:** pergunta nova, com o motivo dito na tela ("A fórmula da estimativa é diferente para corpo masculino e feminino"). Ela vale só para a estimativa e fica junto do resultado, e não no cadastro.
- **Roupa:** a orientação das fotos ganha "roupa justa ao corpo, cabelo preso, fundo liso".

## 3. Onde aparece

| Lugar | O quê |
|---|---|
| Mapa público, prévia na hora | A faixa de % de gordura e as massas, com o selo "estimativa por foto". **Só depois da calibração** (seção 5) |
| Relatório do Mapa (PDF) | Na seção de medidas: as estimadas por foto, separadas das medidas da avaliação física, cada uma com a origem |
| Pré-consulta (Método) | A autoleitura opcional passa a trazer também a composição |
| Ficha do mentor | A estimativa com a data, a origem e a evolução entre leituras |
| Comparativo de 90 dias | Fica o lugar. O comparativo em si é a etapa 2 do mentor |

O aluno do Free e a academia continuam com a avaliação física dela, sem mudança nesta entrega.

## 4. Os dados

- **Na leitura postural** (`leituras_posturais`), que já guarda os pontos, já mora no lead ou no aluno e já segue as regras de quem lê: coluna nova `estimativa_corporal jsonb` (as medidas estimadas, o %, a faixa, as massas, a altura, o peso, o sexo da fórmula e a versão da regra). Sem foto e sem contorno.
- **A gravação** segue o mesmo caminho de hoje: pela função `mapa-publico` no link público, e pela RPC da pré-consulta no app.
- **A saída do aluno** já apaga as leituras posturais. Nada a mudar, só conferir na guarda.

## 5. A calibração, antes de mostrar a cliente

- **Interruptor** em `plataforma_config` (`estimativa_corporal_visivel`, com faixa): desligado, a estimativa é calculada e gravada, mas **só a equipe da ArkeFit vê**, na calibração. Ligado, aparece para a pessoa.
- **No dia de avaliações:** a equipe mede com fita o pescoço, a cintura e o quadril (e lança o % da bioimpedância, se a parceira tiver o aparelho), ao lado da estimativa, pelo mesmo fluxo do "concordo ou não concordo". Tabela nova `conferencias_corporais`: a leitura, as medidas da fita, o % da bioimpedância (opcional), quem conferiu e a versão da regra.
- **Na Visão Master → Calibração:** o erro médio de cada medida e do %, por versão da regra, com o número de conferências.
- **Quando ligar:** com pelo menos 50 conferências e erro médio de até 3 cm na cintura e de até 3,5 pontos no % contra a bioimpedância. É o Jean quem ajusta a regra (versão nova), e o responsável quem liga.

## 6. Privacidade e texto

- **É dado de saúde.** Entra uma linha no aceite do Mapa e no termo de saúde: "estimativa das medidas e da composição do corpo, calculada no seu celular a partir das fotos; a foto não sai do aparelho". A versão nova do texto e o hash entram na migration, depois de o texto estar no ar.
- **Menor de idade:** o Mapa público já recusa. No app, a autoleitura do menor segue a trava da saúde (aceite do responsável).
- **Como se apresenta:** sempre "estimativa por foto", sempre em faixa, com a frase "não substitui a avaliação física". Sem ranking e sem comparação com outras pessoas. A estimativa não entra no score.
- **Central de Ajuda:** os artigos do Mapa, da autoleitura e da Mentoria.

## Fora desta entrega

- **Modelo de IA na nuvem ou foto enviada a terceiro:** não. A conta é toda no celular.
- **Corpo em 3D, foto de antes e depois e comparativo visual:** não. O comparativo é a etapa 2 do mentor.
- **A estimativa no painel da academia:** depois, se fizer sentido.

## Testes e prova

- **Regra pura** (`composicaoCorporal.test.ts`):
  - a escala;
  - a elipse;
  - as duas fórmulas, conferidas com valores calculados à mão;
  - a faixa e as massas;
  - cada recusa de foto ruim;
  - um contorno sintético (retângulos e elipses desenhados na máscara) com medidas conhecidas.
- **Guarda:** a foto e o contorno não são gravados nem enviados (a `leituraPostural.guarda` ganha os campos novos).
- **Banco, em transação desfeita:**
  - a gravação pelo link e pela pré-consulta;
  - a parceira não lê;
  - a recepção não lê;
  - o interruptor desligado esconde da pessoa.
- **Tela,** no computador e no celular:
  - o passo da altura, do peso e do sexo;
  - a prévia com o selo;
  - o relatório com as duas origens;
  - a calibração.
- **No celular de verdade:** uma pessoa real, com a fita métrica ao lado. É a primeira linha da calibração.
- **Defeito plantado** para ver um teste falhar.

## Ordem de execução (terça, 08/12)

1. A regra pura e os testes, com o contorno sintético.
2. O passo novo na autoleitura (altura, peso, sexo, orientação da roupa) e o cálculo no celular, com o resultado visível só à equipe.
3. O banco: a coluna, a tabela da conferência, o interruptor e a linha do termo (as migrations num pedido só de autorização, com a prévia).
4. A calibração na Visão Master e o lançamento da fita no dia de avaliações.
5. A prévia, o relatório e a ficha do mentor, atrás do interruptor.
6. A Central de Ajuda, o registro e a prova.
