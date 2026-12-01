A [Calibração do leitor de postura](/superadmin/calibracao) mostra quanto o leitor automático concorda com o profissional, para a equipe técnica ajustar as faixas de cada achado.

## De onde vêm os números

Na revisão de qualquer Leitura Postural gravada (a do aluno, a do visitante no balcão e a do avaliado no dia de avaliações), cada achado tem dois botões, **Concordo** e **Não concordo**, e um comentário opcional. O voto guarda só a leitura, o achado, a versão da regra, o veredito, o comentário e quem conferiu: sem foto e sem pontos novos. Dá para mudar o voto; apagar, não.

## O que a tela mostra

Por achado e por versão da regra: quantas leituras tiveram o achado, quantas foram conferidas, quantas concordam, a porcentagem de concordância e os últimos comentários. Sem nome de ninguém.

Concordância baixa num achado pede revisar a faixa dele numa versão nova da regra (`src/lib/leituraPostural.ts`). A versão nova começa do zero na tabela, ao lado da anterior, para comparar.
