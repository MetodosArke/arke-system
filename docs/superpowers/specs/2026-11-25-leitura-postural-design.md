# Leitura Postural ARKE: triagem de postura por foto

Rascunho de especificação, 25/11/2026. É a segunda peça da primeira etapa da nossa versão do EcoMQV, depois do Mapeamento ARKE (`https://claude.ai/artifact/T8EYNfxaQEWR51C4SdUtjb`). A referência de produto é a "Consulta 3D" do EcoMQV, com desenho, regras e textos próprios.

## Objetivo

O professor tira quatro fotos do aluno com o celular. Em menos de um minuto, recebe os achados de postura com o ângulo de cada um, em duas linguagens: a técnica, para a equipe, e a simples, para o aluno. Ele confere, salva junto da avaliação física e, aos 90 dias, compara com a leitura anterior.

**Sucesso:**
- A foto é lida no aparelho, e nada vai para um serviço externo.
- O mesmo protocolo de foto dá o mesmo resultado, dentro de ±2°.
- Nenhum achado vira diagnóstico sem a conferência do professor.

## A base técnica, conferida na fonte

O MediaPipe Pose Landmarker, do Google, na versão para navegador (`@mediapipe/tasks-vision`). Do model card oficial (BlazePose GHUM 3D, 16/04/2021):

- **Licença:** "Apache License, Version 2.0", para o modelo e para o código. Uso comercial permitido. Não há chave, cota nem cobrança, porque roda no aparelho.
- **Usos previstos:** "Fitness and repetition counting" e "3D pose measurements (angles / distances)".
- **Fora do escopo:** mais de uma pessoa na imagem, a pessoa a mais de 4 m, a cabeça fora do quadro, medida de profundidade em escala real, vigilância e identificação.
- **Ética:** "not intended for human life-critical decisions". Por isso o resultado é **triagem**: o professor confere, e o texto nunca diz "diagnóstico".
- **Precisão** (pontos corretos, PCK@0.2): modelo leve 87,0%, completo 91,8%, pesado 94,2%. A anotação humana fica em 97,5%. Pele tipo 1 e o público feminino ficam um pouco abaixo.
- **A coordenada de profundidade não é métrica.** Só usamos ângulos 2D no plano de cada foto.

**Escolha do modelo:** o **completo** (6 MB). O pesado (26 MB) ganha 2,4 pontos de precisão, mas pesa demais para baixar pelo 4G no salão. Isso fica para rever com os primeiros casos.

## Escopo

- **Nesta entrega:** quatro fotos paradas (frente, costas, perfil direito, perfil esquerdo); as medidas, os achados e os textos; a revisão e a gravação; a visão do aluno; a comparação entre duas leituras.
- **Fora:**
  - vídeo de movimento, como o agachamento, que é a fase 2 e usa o mesmo motor quadro a quadro;
  - circunferências e gordura por foto: a coleta para calibrar começa já, e a liberação vem na fase 1b, com o erro medido (seção "Medidas estimadas");
  - mover os pontos à mão.

## O fluxo

1. **Entrada.** Na ficha do aluno, em **Avaliação física → Leitura postural**. Lança quem já lança avaliação física hoje. Com o Método, o mentor lança pela mentoria, e a academia continua lançando e vendo, a mesma regra da avaliação física.
2. **Protocolo na tela,** antes da primeira foto:
   - roupa justa ou de treino, descalço;
   - fundo liso;
   - a pessoa a 2,5 a 3 m, com o celular na altura do quadril e na vertical;
   - o corpo inteiro no quadro, com folga em cima e embaixo.
3. **As quatro fotos.** Usam o `<input type="file" accept="image/*" capture="environment">`, a câmera do próprio aparelho, sem pedir permissão pelo código. Cada foto passa por uma checagem logo depois:
   - **uma pessoa só,** com os pontos usados visíveis acima de 0,7;
   - **o corpo inteiro com margem:** cabeça e calcanhares dentro do quadro;
   - **a vista certa:** na de frente, o nariz e os dois ombros aparecem; na de perfil, um ombro tampa o outro;
   - se falhar, aparece o motivo ("os pés ficaram fora da foto") e o botão para tirar de novo.
4. **Leitura.** A imagem é reduzida no aparelho (`reduzirImagem`). O modelo roda em modo `IMAGE` e devolve 33 pontos normalizados.
5. **Medidas e achados** saem da regra pura, descrita na seção seguinte.
6. **Revisão.** Cada foto aparece com os pontos e as linhas desenhados por cima, num canvas. Abaixo, a lista de achados. O professor pode descartar um achado ("a camiseta larga atrapalhou") ou refazer uma vista. Escreve uma observação, se quiser, e salva.
7. **O aluno vê** em **Evolução**: os achados na linguagem dele, a imagem dos pontos e, a partir da segunda leitura, a comparação.

## As medidas (regra pura em `src/lib/leituraPostural.ts`)

Entram os pontos normalizados de cada vista, com a correção de proporção da imagem, e uma versão da regra (`versao_regra`, por exemplo `"1"`). Saem medidas em graus ou em porcentagem da altura do tronco, já classificadas.

| Vista | Medida | Como se calcula | Faixas iniciais (leve / moderado / acentuado) |
|---|---|---|---|
| Frente e costas | Desnível dos ombros | Ângulo da linha entre os ombros com a horizontal | 2–4° / 4–7° / acima de 7° |
| Frente e costas | Desnível do quadril | Ângulo da linha entre os quadris com a horizontal | 2–4° / 4–7° / acima de 7° |
| Frente | Inclinação da cabeça | Ângulo da linha entre as orelhas (ou os olhos) com a horizontal | 3–6° / 6–10° / acima de 10° |
| Frente e costas | Desvio lateral do tronco | Distância horizontal entre o meio dos ombros e o meio do quadril, em % da altura do tronco | 3–6% / 6–10% / acima de 10% |
| Frente | Alinhamento dos joelhos (cada lado) | Desvio do ângulo quadril–joelho–tornozelo em relação a 180°, para dentro ou para fora | 5–10° / 10–15° / acima de 15° |
| Perfil (cada lado) | Cabeça à frente | Ângulo da linha orelha–ombro com a vertical | 15–25° / 25–35° / acima de 35° |
| Perfil (cada lado) | Ombro à frente | Distância horizontal entre o ombro e a linha quadril–tornozelo, em % da altura do tronco | 5–10% / 10–15% / acima de 15% |
| Perfil (cada lado) | Joelho estendido demais | Ângulo quadril–joelho–tornozelo além de 180° | 5–10° / acima de 10° / — |

- **As faixas são valores iniciais.** Ficam numa tabela da regra, com versão, para a equipe técnica (Jean) calibrar com os primeiros casos. Mudou a faixa, muda a versão; a leitura antiga guarda a versão com que foi feita.
- Abaixo da faixa leve, a medida fica "dentro do esperado" e não vira achado.
- Ponto com visibilidade abaixo de 0,7 deixa a medida como **"não medida"**, e o motivo aparece. Nunca vira zero.
- Frente e costas medem as mesmas coisas. Se as duas divergem em mais de 3°, a medida sai com o aviso "conferir", e não como achado.

## Os textos

Cada medida tem dois textos, por modelo, sem IA, com o valor e o lado:

| Medida | Para a equipe | Para o aluno |
|---|---|---|
| Cabeça à frente | Anteriorização da cabeça, 22° (leve), lado direito | Sua cabeça fica um pouco à frente da linha dos ombros. Vamos trabalhar o fortalecimento do pescoço e das costas. |
| Desnível dos ombros | Ombro esquerdo 5° mais baixo (moderado) | Um dos seus ombros fica um pouco mais baixo que o outro. É comum, e o treino ajuda a equilibrar. |
| Alinhamento dos joelhos | Valgo de joelho direito, 11° (moderado) | Seu joelho direito tende a ir para dentro. Vamos cuidar disso nos exercícios de perna. |

- O texto do aluno nunca diz "diagnóstico", "lesão" ou "problema". Ele termina com o que o treino faz por aquilo.
- O rodapé da leitura diz: "Triagem feita por foto, conferida pelo seu professor. Não substitui avaliação médica ou fisioterapêutica."

## Os dados

### `leituras_posturais`

| Coluna | Tipo | Nota |
|---|---|---|
| `id` | uuid | |
| `organization_id` | uuid | RLS |
| `aluno_id` | uuid | |
| `avaliacao_id` | uuid nulo | a avaliação física da mesma data, quando houver |
| `feita_por` | uuid | |
| `feita_em` | timestamptz | |
| `versao_regra` | text | |
| `medidas` | jsonb | por vista: valor, faixa e situação (`medida`, `nao_medida`, `conferir`) |
| `achados` | jsonb | os achados que o professor manteve, com os dois textos |
| `descartados` | jsonb | os que ele tirou, para calibrar a regra |
| `pontos` | jsonb | os 33 pontos normalizados por vista, para redesenhar e recalcular; **sem a imagem** |
| `silhueta` | jsonb nulo | larguras e profundidades medidas em cada local, em pixels e em cm, para a calibração da fase 1b; só números |
| `observacao` | text nulo | |
| `fotos_guardadas` | boolean | |

- O RLS segue o de `avaliacoes_fisicas`: lê a equipe da academia que lê a avaliação; lê o aluno, a dele; lê o mentor, quando o aluno é do Método. Uma regra por operação. Inclui quem lança avaliação. Não se edita depois de salvo, nem pela API: corrige-se com uma leitura nova. A exclusão vai só pela saída do aluno.
- **A recepção não lê,** porque é saúde, mesma regra da anamnese.
- Os pontos guardados deixam recalcular as leituras antigas quando a regra mudar.

### Fotos: por padrão, não ficam

- **Sem autorização, a foto não sai do aparelho.** Ficam os pontos, as medidas e a imagem redesenhada a partir dos pontos.
- **Com a autorização do aluno**, as fotos ficam para comparar antes e depois:
  - um propósito novo de consentimento, "fotos da avaliação postural", versionado, com a linha do hash na migration;
  - o aluno autoriza pelo app, ou pelo termo na hora;
  - o rosto é borrado no aparelho antes do envio, pela região dos pontos do rosto;
  - um bucket privado `avaliacao-postural`, no caminho `org/aluno/leitura/vista.jpg`, com a imagem reduzida;
  - a saída do aluno apaga a pasta (`arquivosDoAluno.ts`);
  - revogar a autorização apaga as fotos e mantém as medidas.
- **Aluno menor:** segue a trava de sempre (`exigir_liberacao_consentimento`), para a leitura e para as fotos.

## A comparação

Duas leituras do mesmo aluno, lado a lado, medida por medida:
- variação de até 2° (ou 2% do tronco) conta como **igual**, por causa do ruído de medida;
- acima disso, **melhorou** ou **piorou**, com o valor ("a cabeça voltou 6°");
- só comparam medidas feitas nas duas leituras.

A tela do aluno mostra só o que melhorou e o que ficou igual. O que piorou aparece para a equipe, com sugestão de conversa.

## Medidas estimadas (fase 1b): circunferências e gordura por foto

As circunferências só podem ser liberadas depois de medirmos o erro. A coleta dos dados para isso começa já na fase 1.

**Como se estima sem câmera de profundidade:**
1. **Silhueta:** o mesmo modelo devolve a máscara do corpo (`outputSegmentationMasks: true`), sem biblioteca nova.
2. **Escala:** a altura do aluno, já gravada na avaliação física (`altura_cm`), dá quantos pixels valem um centímetro em cada foto. Sem altura, não há estimativa.
3. **Largura e profundidade:** em alturas definidas pelos pontos (pescoço, cintura, quadril, coxa, braço), mede-se a largura da silhueta na foto de frente e a profundidade na de perfil.
4. **Circunferência:** a seção do corpo é tratada como uma elipse, pela fórmula de Ramanujan, e corrigida por um coeficiente de cada local, que vem da calibração.
5. **Gordura estimada:** pescoço, cintura, quadril e altura entram na fórmula da Marinha dos EUA (US Navy), conhecida e publicada. Sai sempre como "estimada".

**Protocolo mais rígido para essas fotos:** roupa bem justa, braços levemente afastados do corpo na foto de frente (para a silhueta não juntar braço e tronco), distância marcada no chão e celular na altura do quadril. A imagem passa pela checagem automática.

**A calibração, que é o que falta para liberar:**
- **Desde a fase 1:** a cada leitura com a máscara disponível, gravamos as larguras e profundidades medidas em pixels e em centímetros (só números) junto dos pontos. Quando o professor também mede com a fita na mesma avaliação, as colunas `perim_*` de `avaliacoes_fisicas` dão o valor real. Cada avaliação vira um par de calibração, sem trabalho extra.
- **Com 50 ou mais pares** (por exemplo, a equipe da Ponto Alto e os primeiros alunos), ajustamos os coeficientes de cada local e medimos o erro.
- **Só libera o local que tiver erro aceitável:** proposta de até ±3 cm na cintura e no quadril. O erro observado aparece na tela ("estimativa por foto, erro observado de ±2,4 cm em 63 avaliações"), como manda a regra de resultado não ser promessa. A fita continua sendo a referência, e o professor pode trocar o número estimado pelo medido.

**O que não fazemos:**
- profundidade real pelo sensor LiDAR, que o navegador não acessa e só existe no app nativo de alguns iPhones;
- serviço externo de escaneamento corporal, que é pago e manda a foto para fora do país, contra a regra de dados de saúde.

## Engenharia

- **Pacote:** a biblioteca e o modelo são carregados só na tela da leitura (`paginaPreguicosa` mais um `import()` dinâmico). O `pacoteInicial.guarda` continua sem a biblioteca no pacote inicial.
- **Arquivos do modelo no nosso domínio:** o `.task` (modelo completo) e o WASM ficam em `public/modelos/pose/`, com a versão no nome e cache de 1 ano. Nada vem de CDN.
- **CSP:** o `script-src` ganha `'wasm-unsafe-eval'`, que o WASM exige. O `cabecalhos.guarda` atualiza a lista exata, e o `docs/SEGURANCA.md` registra o motivo.
- **Componente de terceiro:** o MediaPipe entra na lista de componentes abertos do `docs/SEGURANCA.md`. Não é suboperador, porque não recebe dado.
- **Desempenho:** em modo `IMAGE`, sem GPU, a leitura leva menos de 1 s por foto num aparelho médio. Se não houver WebGL, a CPU resolve.

## Erros

- **Modelo não carregou** (sem internet na primeira vez): a mensagem pede para conectar e tentar de novo, e nada é salvo pela metade.
- **Foto fora do protocolo:** o motivo aparece e a pessoa tira de novo.
- **Aparelho sem suporte a WASM:** a mensagem pede para usar outro aparelho. A avaliação digitada continua funcionando.
- **Falha na gravação:** `<ErroAoCarregar>` e `mensagemDeErroEdge()`, como sempre. As fotos não são enviadas antes de a leitura gravar.

## Testes e prova

1. **Regra pura** com conjuntos de pontos sintéticos:
   - postura reta, sem achados;
   - ombro 5° mais baixo, moderado;
   - cabeça a 30° à frente, moderado;
   - joelho a 12° para dentro, moderado;
   - ponto invisível, "não medida";
   - frente e costas divergentes, "conferir";
   - comparação dentro de ±2°, "igual".
2. **Guardas:**
   - o modelo e o WASM vêm do nosso domínio, sem CDN;
   - a biblioteca fica fora do pacote inicial;
   - o CSP exato tem `'wasm-unsafe-eval'`;
   - o texto do aluno não usa "diagnóstico", "lesão" nem "problema".
3. **Banco, em transação desfeita:**
   - a recepção não lê;
   - o aluno lê a dele;
   - o mentor lê a do aluno do Método;
   - ninguém edita;
   - o menor sem liberação é recusado.
4. **Tela na Ponto Alto,** no celular, com fotos reais de uma pessoa da equipe. Cada vista é tirada duas vezes para medir a repetição (meta: ±2°).
5. **Defeito plantado,** por exemplo uma faixa trocada, para ver o teste falhar.

## Documentação na entrega

- Artigo da Central de Ajuda, "Leitura postural por foto", com o protocolo das fotos; e `npm run ajuda:indice`.
- `docs/SEGURANCA.md`: o CSP e o componente aberto.
- O texto do consentimento das fotos, com versão e hash.
- O registro em `docs/registro/`, com a linha "Conferido".

## Em aberto, para o Jean e a equipe técnica

- As faixas iniciais de cada medida.
- Se entram mais medidas na fase 1: pés para dentro ou para fora, e rotação do tronco, que o modelo mede pior em foto.
- O texto de cada achado na linguagem do aluno.
