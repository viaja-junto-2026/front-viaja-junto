# Uso de IA

Resumo de como a IA foi usada neste front-end. Cada PR também tem a seção "Uso de IA".

## Ferramenta e papel

**Claude (Claude Code)**, com a skill de design de interface `frontend-design`. Foi usado para ler os requisitos e o contrato da API, gerar código, testes e documentação, conferir telas no navegador contra o back-end real e preparar commits e PRs.

As decisões foram de uma pessoa: o que fazer, a aprovação visual, a autorização de commits e o merge de cada PR. As regras que a IA precisava seguir estão em [RULES.md](RULES.md) (idioma, design tokens, componentes, back-end somente leitura, commits só com autorização).

Este resumo vem do histórico das conversas das tarefas de telas, fotos, despesas, PWA e documentação.

## Prompts relevantes

O que mais usamos, tela por tela:

> Atualize a develop, crie uma branch a partir da develop e comece a fazer esta issue: `https://github.com/viaja-junto-2026/front-viaja-junto/issues/44`

## O que pedimos para ajustar

| Pedido                                               | O que mudou                                                           |
| ---------------------------------------------------- | --------------------------------------------------------------------- |
| A home estava boa, o resto não seguia o mesmo visual | Barra superior branca, caixas marrons e mesmo padrão nas outras telas |
| Seguir o projeto nos ícones do orçamento             | Ícones brancos em quadrados vermelhos de cantos arredondados          |
| Cards desalinhados no celular                        | Altura fixa, com o espaço da nota reservado                           |
| Barra de rolagem pesada                              | Barra fina e discreta                                                 |
| Roteiro aceitava itens repetidos e incoerentes       | Bloqueios e avisos no app (`utils/schedule.ts`)                       |
| Telas de avaliação e perfil muito simples            | Cartão-postal no topo dos detalhes e perfil em forma de passaporte    |
| Despesa com data fora da viagem                      | Calendário e formulário limitados aos dias da viagem                  |

## Descartado ou revisado manualmente

| O quê                                   | Por quê                                                                                                                                 |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Download e envio das fotos pelo Docker  | Funcionava, mas a primeira execução levava cerca de 50 minutos. Trocado por gravar só o endereço da foto                                |
| Fotos escolhidas pela busca automática  | Vieram erradas (um carro para Bruxelas, um mural para o Cristo Redentor). A lista foi refeita e revisada por uma pessoa antes de entrar |
| Página "Avaliações" no menu             | Não era exigida pelos requisitos nem pelo happy path                                                                                    |
| Linha de letras de passaporte no perfil | Parecia erro na tela                                                                                                                    |

## O que aprendemos

- **Teste automático passando não bastou.** O calendário das despesas quebrava no app, porque a API manda a data com hora e os testes da IA usavam só o dia. O erro só apareceu no teste no navegador.
- **A IA precisa ser conferida.** Ela errou uma estimativa de tempo (40 minutos em vez de 50) e deixou o passo de envio de foto do happy path fora das limitações até perguntarmos.
- **Pedidos curtos e com a issue funcionaram melhor**, porque a issue já trazia rotas, critérios de aceite e o que não fazer.
