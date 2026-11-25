A [Prospecção](/superadmin/prospeccao) é onde a equipe comercial acompanha a busca de academias novas. O trabalho pesado fica no **Prime**, o sistema da Icon Prime: a base de academias, as ligações da **Roberta** (a assistente de voz que liga para as academias) e o WhatsApp oficial da ArkeFit, com a IA que conversa com quem aceitou. A tela mostra e opera tudo pelo Prime; a base não fica guardada no ArkeFit.

O primeiro contato é sempre a ligação. O WhatsApp só entra depois que a academia aceita, porque essa é a regra da Meta e porque o disparo frio derruba o número.

## Resumo

Um cartão por situação da base: livre (ainda não foi para a fila), na fila, não atendeu, caixa postal, WhatsApp enviado, retornar, aceitou, sem interesse e número errado. Embaixo, os últimos avisos que o Prime mandou: cada resultado de ligação, cada mensagem no WhatsApp, contato novo, conversa passada para a equipe e horário marcado. Os avisos ficam 12 meses.

Quando alguém aceita na ligação ou manda mensagem no WhatsApp, os Sócios e o Comercial recebem um aviso no celular, com o primeiro nome e a academia, sem o telefone nem o texto.

## Base

A lista das academias, com filtros de situação, segmento, cidade e CNPJ, e **Carregar mais** no fim. Toque numa academia para ver o CNPJ, as tentativas, quando retornar e a anotação da Roberta sobre cada ligação.

## Aceites

Quem aceitou na ligação. Ao abrir, aparece a conversa do WhatsApp, com quem falou em cada mensagem: o contato, a IA ou a equipe.

- O campo de resposta só aparece com a **janela de 24 horas aberta**, contada da última mensagem do contato. Fechada, aparece o aviso para esperar ele responder: pela regra da Meta, fora da janela não se manda texto livre.
- Ao responder, a conversa passa para a equipe e a IA para nela.
- **Abrir conversa no Atendimento** leva a mesma conversa para o Prime completo, na tela Atendimento.

## Importar

Sobe o CSV do garimpo (`academias-brasil-<data>.csv`) para a base do Prime.

1. Escolha o arquivo. Ele é lido no navegador; nada sai do computador antes do envio.
2. Filtre por UF e cidade. Comece por um recorte pequeno. Por padrão, as redes e franquias ficam de fora, porque o sistema delas vem da franqueadora. As academias sem telefone ficam sempre de fora.
3. Confira a prévia, dê um nome à base (por exemplo, "Academias Sorocaba 2026-11") e toque em **Subir ao Prime**. O envio vai em lotes de 1000, com a barra de progresso.
4. No fim aparecem as novas, as que já estavam na base (o CNPJ repetido não duplica) e as recusadas, com o motivo.

O telefone que vai para a Roberta é o primeiro celular da academia, porque ela pede o WhatsApp no mesmo número. Sem celular, vai o telefone fixo.

## Atendimento

O [Atendimento](/superadmin/atendimento) é o próprio Prime, com a marca da ArkeFit, aberto dentro do ArkeFit: a caixa de conversas do WhatsApp, os contatos e o resto do Prime, sem outro login. Ele entra como o dono da ArkeFit no Prime.

- O link de entrada vale 2 minutos e uma vez só, e a tela pede um novo a cada vez que abre.
- Se o Prime pedir login ou mostrar que o link venceu, toque em **Entrar de novo**, no alto.
- O microfone é pedido só pelo Prime, para o áudio da caixa.

## Quem vê

Os Sócios e o nível **Comercial**, com a verificação em duas etapas. A chave do Prime fica só no servidor.
