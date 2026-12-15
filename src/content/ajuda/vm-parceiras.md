Em [Academias parceiras](/superadmin/parceiras) mora o Módulo Parceiro: a academia de bairro recebe um **dia de avaliações** da ArkeFit, cada avaliado vira lead da pessoa física no [Pipeline](/superadmin/comercial), e o indicado que compra o Método rende à academia uma **comissão recorrente**.

## Personal como parceiro

A parceira também pode ser um **personal** (pessoa física, com CPF): cadastre em **Nova parceira** com o nome dele em **Academia ou personal**. Para receber pelo split, ele conecta a conta própria no Asaas de pessoa física (CPF e data de nascimento) na ficha da organização; sem conta, recebe pelo repasse mensal por PIX, com chave CPF. Para indicar, crie um dia de avaliações para ele (a data é a do início) e mande o link: o link não vence, e quem responder pelo link entra como indicado dele. O personal emite o recibo da comissão, e não a nota.

## Parceiras (área Comercial)

**Nova parceira** cria a organização parceira (sem mensalidade B2B, sem alunos, sem implantação) e convida o responsável como gestor. Ele entra no mesmo painel das academias e vê só os indicados, os ganhos e os dias de avaliação; o resto do menu aparece com cadeado e leva à vitrine do plano.

Cada parceira mostra os dias, os indicados, quantos aderiram e, em amarelo, o que falta para ela receber: comissão não definida, split sem carteira, repasse sem chave PIX ou parceria parada.

## Comissão e recebimento (só o Sócio)

O botão **Comissão e recebimento** define:

- a **comissão**: a porcentagem de cada mensalidade do Método do indicado (vazia: não recebe). Fica travada na assinatura de cada indicado, como o repasse do Método;
- **como ela recebe**: pelo **split** (a conta própria no Asaas; a carteira se conecta na ficha da organização, como a de qualquer academia) ou pelo **repasse mensal por PIX** (a chave PIX da conta dela).

Tudo vai à Auditoria, com só os 4 últimos caracteres da chave. Sem carteira, a assinatura sai sem o split e não há comissão retroativa. Sem chave, a comissão acumula e a transferência não sai.

Para parar a parceria, mude o status da organização na ficha: as comissões novas param (no split, a assinatura já criada no Asaas segue com o split até ser trocada).

## Dias de avaliação (área Comercial)

**Marcar** cria o dia com a parceira, a data e o local. Cada dia tem um link próprio (`/#/mapa/arkefit-metodo-online?dia=<código>`), com **Copiar link** e **Mostrar QR Code**: no dia, as pessoas ainda não são leads, então a equipe mostra o QR em tela cheia, e cada uma lê com o próprio celular e responde o Mapa ali.

Quem responde pelo link do dia vira lead da pessoa física, com o canal **Academia parceira** e o nome dela no detalhe, e entra na Ronda da ArkeFit. O aceite do Mapa no dia tem uma linha a mais: a academia verá só o nome, a data da avaliação e se a pessoa aderiu ao Método. Depois do Mapa, a própria página oferece a **leitura da postura** pelo celular da pessoa, com o timer de 10 segundos; no dia, alguém da equipe pode tirar as fotos com o celular dela. As fotos não saem do celular. Ao terminar, a pessoa vê a prévia (o Índice de Equilíbrio, a Roda e os achados), e o relatório completo vai pela ArkeFit na conversa de retorno. A **Leitura Postural** também se faz pelo botão do cartão do lead no Pipeline, sem foto.

Na venda (o lead ganho), o aluno do Método direto fica ligado à parceira, e a assinatura dele sai com a comissão.

## Repasses do mês (só o Sócio)

Todo dia 10 (ajustável em Configurações, `dia_repasse_parceira`), a rotina soma, por parceira de repasse, as comissões confirmadas antes do mês corrente, menos os estornos de meses já pagos, mais o saldo devedor anterior, e cria o repasse **aguardando a conferência**. A rotina nunca transfere.

Em cada repasse, confira o detalhe (indicado, mensalidade, porcentagem, valor) e a chave PIX. **Autorizar transferência** mostra de novo o valor e o destino; ao confirmar, o servidor reconta o valor, trava o destino, grava quem autorizou e cria a transferência PIX no Asaas, da conta da ArkeFit. Um repasse só tem uma transferência viva: um segundo clique é recusado. Quando o Asaas avisa que caiu, fica **Pago**; se falhar, volta para a conferência. **Segurar** pede o motivo, que a parceira vê.
