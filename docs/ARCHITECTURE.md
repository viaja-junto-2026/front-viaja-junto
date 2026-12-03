# Arquitetura

> Documento vivo: atualizar sempre que uma decisão de arquitetura mudar.

## Visão geral

SPA em React que consome a API do back-end (T2, submodule em `backend/`). Todo acesso ao back fica isolado em uma camada de serviços. Front e back sobem juntos com `docker compose up`.

## Stack e bibliotecas

Parte das ferramentas (pnpm, ESLint, Prettier, Vitest e o pipeline de CI) foi reaproveitada de um projeto anterior do grupo (AGES 2), porque já conhecemos a configuração e ela já foi validada.

| Biblioteca                                                 | Para que serve                   | Por que escolhemos                                                                                                                                                                                              |
| ---------------------------------------------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| React, Vite, TypeScript                                    | Base do projeto                  | Exigidos pelo enunciado. O Vite dá build e HMR rápidos; o TS evita erros de contrato com a API.                                                                                                                 |
| Tailwind CSS v4                                            | Estilos                          | Os tokens ficam em um único bloco `@theme`, e as classes são geradas a partir dele (ver "Design tokens").                                                                                                       |
| pnpm                                                       | Gerenciador de pacotes           | Instalação rápida, lockfile estrito (`--frozen-lockfile`) e `pnpm audit` usado no CI.                                                                                                                           |
| ESLint, typescript-eslint, plugins de React                | Lint                             | Padrão do ecossistema. Também aplica a regra que proíbe valores soltos de estilo.                                                                                                                               |
| Prettier, eslint-config-prettier                           | Formatação                       | Formatação única para o time, sem conflito com o ESLint.                                                                                                                                                        |
| Vitest, Testing Library, jsdom, `@vitest/coverage-v8`      | Testes e cobertura               | Vitest usa a mesma config do Vite. Testing Library testa pelo comportamento do usuário. Cobertura mínima de 70%.                                                                                                |
| `@fontsource` (DM Serif Display, Plus Jakarta Sans, Inter) | Fontes da interface              | Fontes do design system hospedadas no projeto: sem requisição ao Google Fonts, funcionam offline e no Docker.                                                                                                   |
| lucide-react                                               | Ícones                           | Traço limpo e arredondado que combina com o design, com os ícones de viagem necessários, tipado e importado ícone a ícone (bundle leve).                                                                        |
| jiti                                                       | Ler `eslint.config.ts`           | Permite a configuração do ESLint em TypeScript, sem nenhum arquivo JS no projeto.                                                                                                                               |
| globals                                                    | Variáveis globais no ESLint      | Lista pronta das globais do navegador, para o lint não acusar `window` e `document` como indefinidos.                                                                                                           |
| nginx                                                      | Servir o build no Docker         | Imagem pequena e fallback para rotas da SPA.                                                                                                                                                                    |
| openapi-typescript                                         | Gerar tipos do contrato          | Gera só tipos (sem código em runtime) a partir do OpenAPI do back-end, então o TS acusa qualquer divergência.                                                                                                   |
| openapi-fetch                                              | Cliente HTTP tipado              | Cliente leve (sobre `fetch`) que usa os tipos gerados; não adiciona dependências pesadas.                                                                                                                       |
| react-router                                               | Rotas e navegação                | Padrão de mercado para SPAs em React: rotas aninhadas (layout compartilhado), links com item ativo (`aria-current`), rota de erro e roteador em memória para testar a navegação.                                |
| clsx                                                       | Juntar classes condicionais      | Minúscula (menos de 1 KB) e sem dependências. Evita montar strings de classe na mão.                                                                                                                            |
| class-variance-authority (cva)                             | Variantes dos componentes        | Declara as variantes (`primary`, `secondary`...) em um objeto tipado: o TypeScript acusa variante inexistente e o estilo de cada uma fica num lugar só.                                                         |
| @tanstack/react-query                                      | Busca de dados, cache e mutações | Cache, `refetch`, estados de carregamento e erro e invalidação depois de criar, editar ou excluir já vêm prontos (ver "Tratamento de erro, carregamento e estado vazio"). Alternativa descartada: hook próprio. |

Não usamos `tailwind-merge`: os componentes não sobrescrevem classes uns dos outros, e as escalas de design estão fechadas pelos tokens, então não há conflito de classes a resolver.

Bibliotecas que ainda vamos adicionar devem ser registradas nesta tabela com a justificativa.

## Estrutura de pastas

```
src/
  auth/         sessão do usuário (AuthProvider, useAuth, RequireAuth)
  components/   componentes de UI reutilizáveis
    ui/         componentes base do design system (Button, Input, Card, Modal...)
    layout/     barra superior (AppBar), barra inferior (BottomNav) e itens de navegação
    feedback/   estados de carregamento, erro e vazio (Spinner, LoadingSkeleton, ErrorState, EmptyState, QueryState)
  hooks/        hooks de dados (usePaginatedQuery, useApiMutation) e hooks das telas
  layouts/      layouts de tela (AppLayout: barra superior, conteúdo e barra inferior)
  pages/        telas (uma página por rota; as seções de uma tela ficam em uma pasta própria, como `pages/home/`)
  routes/       caminhos (paths.ts) e tabela de rotas (routes.tsx)
  services/     camada de acesso à API (única que fala com o back)
  config/       configuração (env.ts lê as variáveis de ambiente)
  styles/       design tokens (tokens.css)
  types/        tipos compartilhados
  utils/        funções puras compartilhadas (format, labels, errorMessages, getInitials...)
  test/         setup dos testes
docker/         arquivos de apoio do Docker (nginx.conf, compose.photos.yml)
scripts/        scripts de apoio (demo-photos: fotos de demonstração)
demo-photos/    lista e créditos das fotos de demonstração (sem imagens)
docs/           documentação
backend/        submodule do back-end (somente leitura)
```

## Rotas e layout

- **Caminhos:** `src/routes/paths.ts` é o único lugar com os caminhos. Use `paths.trips`, `paths.tripDetails(id)` etc. para links e redirects; nunca escreva a URL na mão.
- **Tabela de rotas:** `src/routes/routes.tsx`. `/login` e `/auth/callback` ficam fora do layout principal; todas as outras ficam dentro do `AppLayout`.
- **Layout (`AppLayout`):** barra superior (`AppBar`) + conteúdo (`max-w-content`, margens de 16, 24 e 32 px) + barra inferior (`BottomNav`). No desktop (a partir de `lg`) aparece o menu na barra superior; no celular o menu vira a barra inferior fixa.
- **Erros:** uma rota que quebra mostra o `ErrorPage` dentro do layout, sem perder a navegação. Endereço inexistente mostra o `NotFoundPage`.
- **Como adicionar uma tela:** crie a página em `src/pages/`, acrescente a rota em `routes.tsx` e, se o caminho for novo, em `paths.ts`.
- **Testes de navegação:** use `createMemoryRouter(routes, { initialEntries: [...] })` (ver `src/routes/routes.test.tsx`).

## Autenticação

O login é só com Google (ver `docs/SCOPE.md`). Esta base cuida da sessão; as telas de login e de retorno usam as peças abaixo.

- **Token:** guardado em `localStorage` junto com o horário de expiração (`expires_in`), em `src/services/session.ts`. Assim a sessão sobrevive a recarregar a página, mas um token expirado nunca é usado. O token dura cerca de 1 hora e o React escapa o conteúdo por padrão (não usamos `dangerouslySetInnerHTML`), o que reduz o risco de XSS roubar o token. O token nunca vai para logs nem para a URL depois do login.
- **Chamadas:** o `apiClient` tem um middleware que envia `Authorization: Bearer <token>` quando há sessão. Se a API responde **401**, a sessão é descartada e a interface é avisada.
- **Estado:** `AuthProvider` (em `App.tsx`) expõe `useAuth()` com `status` (`loading`, `authenticated` ou `unauthenticated`), `user`, `signIn(token, expiresInSeconds)` e `signOut()`. Com token guardado, o provider confirma o usuário em `GET /auth/me` antes de liberar o app.
- **Roteiro:** o `useTripRoute` busca as paradas e uma lista de atividades por parada (a API não filtra por viagem). Os nomes e fotos vêm do catálogo, com uma busca por item (mesmo que repetido) e cache de 10 minutos. As horas das atividades são mostradas como a API guarda (UTC), sem converter o fuso.
- **Coerência do roteiro (`utils/schedule.ts`):** o back-end só confere se as datas cabem na viagem e se o início da atividade cai na estadia. O app **bloqueia** o mesmo lugar no mesmo dia e horário, o mesmo destino com as mesmas datas e mudanças de datas (do destino ou da viagem) que deixariam itens de fora, porque depois disso a API recusa qualquer edição neles. Ele **avisa**, sem bloquear, sobre choque de horário (a hospedagem não conta), atividade que termina depois da saída e destinos com datas cruzadas, e **marca** no roteiro o que já está incoerente. Como o `backend/` é somente leitura, essas regras valem só no app: chamadas diretas à API ou duas pessoas salvando ao mesmo tempo não são barradas.
- **Hospedagem:** em vez da duração, o formulário pede **Entrada** e **Saída**. A API não tem data de saída, então o app guarda as noites em `durationMinutes` (cada noite vale 24 h) e o roteiro mostra "3 noites, saída em …". Como a API limita a duração a uma semana, são no máximo **7 noites por registro**. O custo é o da estadia toda, por pessoa.
- **Orçamento (`services/budgets.ts` e `useBudget`):** os valores vêm prontos de `GET /trips/{id}/budget/summary`. Como o resumo não traz o id do orçamento e `GET /budgets` não filtra por viagem, o id é procurado nas páginas da lista só na hora de salvar ou excluir. Mudanças no roteiro e na viagem pedem o resumo de novo (`hooks/budgetKeys.ts`). A API aceita totais de qualquer tamanho, então o formulário limita a 999.999.999,99.
- **Valores digitados (`utils/money.ts`):** aceitam o jeito brasileiro (`17.000` e `1.250,50`) e o ponto como decimal (`99.9`).
- **Despesas (`services/expenses.ts`, `useExpenses` e `utils/expenses.ts`):** a API guarda cada valor na **menor unidade da moeda** (R$ 90,00 é `9000`; no iene, 1.250 já são 1.250 ienes). `money.ts` converte (`parseMinorUnits`, `toMinorUnits`), usando as casas da moeda (`minorDigits`), e `formatCurrencyFromMinor` mostra. O formulário (`ExpenseDialog`) guarda tudo como texto, e `checkExpenseForm` confere e monta o pedido: valor, taxa de câmbio **só** para moeda diferente da viagem (a API recusa taxa na moeda da viagem) e a divisão só com as pessoas escolhidas. A **data** da despesa precisa ser um dia da viagem: o calendário bloqueia os outros dias, a data começa em hoje (ou no dia da viagem mais perto de hoje) e o formulário recusa uma data de fora, inclusive numa despesa que se edita. A API não confere isso; vale só no app. Nos valores combinados, a soma precisa fechar o total, e o formulário diz quanto falta ou passou. Quem divide e quem pagou vêm de `useTripMembers`; quem já saiu da viagem aparece como "Ex-participante" na despesa que se edita, para a API explicar o que está errado. Registrar, alterar ou excluir refaz a lista, o resumo e o orçamento, que passou a mostrar o gasto (`spent`). Quem deve a quem vem pronto de `GET /trips/{id}/expenses/summary`; o valor "cerca de R$ ..." de uma despesa em outra moeda é uma aproximação feita no app. A API não deixa apagar a descrição nem a data de uma despesa (um campo vazio mantém o valor antigo), e não há rota para dar baixa em uma dívida.
- **Colaboração:** `GET /trip-members` traz só o `userId` e não inclui quem criou a viagem. O `useTripMembers` coloca o criador primeiro (a partir de `trip.createdBy`) e busca cada nome em `GET /users/{id}`, com cache. Por isso não foi preciso mudar o back-end. Essa rota também devolve o e-mail: o `getUserName` fica só com o nome. A API recusa o código com espaços ou minúsculas, então o app o normaliza antes de enviar (`utils/inviteCode.ts`).
- **Avaliações (`services/ownReviews.ts` e `useOwnReview`):** destino e atividade usam rotas diferentes com o mesmo formato, escolhidas pelo `ReviewTarget`. A API não tem "minha avaliação" nem filtro por autor, então a do usuário é procurada nas páginas da lista pelo `userId`. Depois de publicar, editar ou excluir, são buscados de novo a página do item, os catálogos, os destaques da home e o cache do roteiro. Quem decide o 403 (destino sem viagem concluída) e o 409 (avaliação repetida) é a API; o app só explica. O app nunca envia a nota vazia, que faz a API responder 500.
- **Avisos (`services/notifications.ts` e `useNotifications`):** a API avisa as pessoas da viagem sobre mudanças feitas por outra; quem fez não recebe. Não há envio na hora, então o contador é conferido ao trocar de página, ao voltar para a janela e a cada minuto, e a lista ao abrir e a cada minuto. O aviso traz o tipo, o nome de quem fez e o da viagem, mas não o do destino ou da atividade: as frases ficam em `utils/notifications.ts`. Quem foi removido não recebe o link da viagem, nem no aviso da remoção nem nos anteriores da mesma página. A hora do aviso usa o fuso de quem vê (`formatDateTime`).
- **Perfil:** a API não guarda foto, então o passaporte usa as iniciais. Só o nome é editável (`PATCH /users/{id}`); o e-mail vem da conta Google. Depois de salvar, o `updateUser` do `AuthProvider` atualiza a sessão e o cache do nome nos membros. Os carimbos vêm de `GET /users/me/visited-countries` (viagens concluídas). O FR11 pede os países em um **mapa**: os carimbos mostram os países, mas não são um mapa, que pediria uma biblioteca nova. A exclusão de conta não entrou.
- **Formulários:** viagem, destino e atividade usam o `useFormFields`: validação local, erros 422 em cada campo (que somem quando o campo muda) e foco no primeiro erro.
- **Rolagem:** o `AppLayout` usa o `ScrollRestoration`. Uma página nova abre no topo e o "voltar" retoma a posição; em endereços abertos direto a posição é guardada por caminho (`getKey`). Quem só troca filtros na URL usa `preventScrollReset`.
- **Rotas privadas:** `RequireAuth` envolve as rotas que exigem login (`/trips*`, `/join`, `/notifications` e `/profile`). Se a sessão não puder ser confirmada por falha de rede ou do servidor, o token é mantido e a guarda mostra o erro com "Tentar de novo". Se a sessão **expirar** (a API responde 401), a guarda leva direto para o login, com o aviso e a página guardada para voltar. Para quem ainda não entrou, a página continua dentro do layout (a barra e a aba ativa ficam visíveis) e mostra o aviso "Entre para continuar" com o botão Entrar. Ao clicar, o botão guarda a página pedida com `saveRedirectTarget` e leva para `/login`; depois do login, a tela de retorno lê o destino com `consumeRedirectTarget`. Só caminhos internos são aceitos, para ninguém ser levado a outro site.
- **Sair:** `signOut()` chama `POST /auth/logout` (invalida os tokens do usuário em todos os dispositivos) e descarta o token mesmo que a chamada falhe.
- **Testes:** use `AuthContext.Provider` com `makeAuthValue()` (em `src/test/auth.ts`) para simular usuário logado, visitante ou carregando.

## Camada de API

Todo acesso ao back-end fica em `src/services/`. Ela é gerada a partir do contrato OpenAPI:

- `src/services/openapi.json`: cópia do contrato, gerada pelo script `openapi:generate` do back-end (`npm run openapi:generate`). Como o back-end não vai mudar e o submodule fixa a versão, a cópia fica no repositório.
- `src/services/generated/schema.ts`: tipos gerados pelo `pnpm api:generate`. Não editar à mão; fica fora do lint, da formatação e da cobertura.
- `src/services/apiClient.ts`: único cliente HTTP (`openapi-fetch`), com a URL vinda de `VITE_API_URL`.
- Funções de serviço (uma por recurso) usam o `apiClient` e devolvem o resultado com `unwrap(...)`, que lança um `ApiError` quando a API falha. Hooks e telas chamam apenas essas funções, nunca o `fetch`.
- O CI roda `pnpm api:generate` e falha se os tipos gerados estiverem desatualizados.
- `VITE_API_URL` é só a origem (`http://localhost:3000`): as rotas do contrato já incluem o prefixo `/api`.

Para atualizar o contrato, se o back-end mudar: gerar um novo `openapi.json`, copiar para `src/services/` e rodar `pnpm api:generate`.

## App instalável (PWA)

O app tem um **manifesto** (`public/manifest.webmanifest`), então o navegador oferece instalá-lo na tela inicial, e ele abre em tela cheia, sem a barra do navegador.

- **Manifesto:** `id`, nome, descrição em pt-BR, `start_url` e `scope` em `/`, `display: standalone` e as cores da marca (`theme_color` em bordô e fundo branco). A cor de `theme_color` é a mesma da tag `<meta name="theme-color">` do `index.html`, que pinta a barra do celular.
- **Ícones** (`public/icons/`), feitos a partir de `src/assets/logo-vj.png`, com fundo branco: `icon-192.png` e `icon-512.png`, `icon-maskable-512.png` (logo menor, para o sistema recortar as bordas sem cortar o desenho) e `apple-touch-icon.png` (iOS).
- **Sem service worker, de propósito:** ele guardaria arquivos no aparelho, e uma versão antiga do app poderia continuar aparecendo depois de uma atualização. O app instala, mas **não funciona offline**.
- **Só em endereço seguro:** o navegador oferece instalar em `https` ou em `localhost`. Abrir pelo IP do computador (`http://192.168...`) não mostra a opção.
- **Como conferir:** no Chrome, F12, aba **Application**, item **Manifest**: mostra os dados, os ícones e se o app pode ser instalado. O teste `src/config/manifest.test.ts` confere o manifesto, os ícones e a ligação com o `index.html`.

## Design tokens e estilos

Cores, fontes, estilos de texto, raios, sombras e breakpoints ficam somente em `src/styles/tokens.css` (bloco `@theme`). As escalas padrão do Tailwind estão desativadas, então só existe o que foi definido ali. O ESLint bloqueia valores arbitrários (`w-[137px]`, `bg-[#fff]`) e cores hexadecimais soltas. As escolhas visuais (paleta, tipografia, layout responsivo e componentes) estão documentadas em [DESIGN.md](DESIGN.md).

## Componentes e hooks

Os componentes base do design system ficam em `src/components/ui/`. Cada tela monta a interface com eles, sem repetir estilos.

| Componente                                                                                                    | Uso                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`                                                                                                      | Variantes `primary`, `secondary`, `compact`, `danger` (com lixeira), `solid`, `outline` e `light`; `loading`, `leftIcon`, `disabled` e `fullWidth` |
| `Input`, `Textarea`, `Select`                                                                                 | Rótulo, texto de ajuda e `error` (ícone + mensagem, `aria-invalid` e `aria-describedby`)                                                           |
| `Card`, `CardCompact`, `CardTitle`                                                                            | Conteúdo principal e itens repetidos; `interactive` para card clicável                                                                             |
| `Chip`                                                                                                        | Filtros e categorias (`selected`)                                                                                                                  |
| `TripCard`, `TripStatusBadge`, `TicketPerforation`                                                            | Viagem em forma de cartão de embarque, selo do status com ícone e picote compartilhado com o login                                                 |
| `Avatar`, `AvatarGroup`                                                                                       | Iniciais e avatares empilhados com "+N"                                                                                                            |
| `Alert`                                                                                                       | `success`, `warning`, `error` e `info`, sempre com ícone e texto                                                                                   |
| `Tabs`, `ProgressBar`                                                                                         | Abas com painéis e teclado; barra de progresso com `role="progressbar"`                                                                            |
| `Modal`, `ConfirmDialog`                                                                                      | Janela com foco preso, Esc e rolagem travada; confirmação de ação destrutiva                                                                       |
| `ButtonLink`, `TextLink`                                                                                      | Link com a aparência de botão e link de texto com seta ("Ver todas")                                                                               |
| `IconButton`, `IconButtonLink`                                                                                | Botão ou link só com ícone (`brand`, `surface`, `ghost`), com `label` obrigatório                                                                  |
| `IconCircle`, `SectionHeader`                                                                                 | Ícone em círculo tingido e cabeçalho de faixa (título e ações)                                                                                     |
| `Carousel`                                                                                                    | Faixa horizontal com `scroll-snap`; setas só no desktop                                                                                            |
| `FloatingCard`                                                                                                | Card que flutua sobre uma foto, com sombra ampla                                                                                                   |
| `Pagination`, `FilterPanel`                                                                                   | Navegação entre páginas e caixa de busca e filtros das listas                                                                                      |
| `PageMessage`, `BackLink`, `ExternalTextLink`                                                                 | Mensagem de página inteira (não encontrado, erro), link de voltar e link externo                                                                   |
| `Tag`, `CoverPhoto`, `BrandLogo`                                                                              | Selo de categoria, foto de capa com fallback e o logo                                                                                              |
| `SectionTitle`, `PromoBanner`, `Container`, `SiteFooter`                                                      | Peças das telas em faixas de largura total (home)                                                                                                  |
| `PageBanner`, `AuthShell`                                                                                     | Topo das listas e moldura do login                                                                                                                 |
| `TicketCard`, `CurvedEdge`, `CompassDivider`                                                                  | Cartão de embarque do login, curva ao lado da foto e filete dos títulos                                                                            |
| `FlightRoute`                                                                                                 | Rota tracejada nas laterais do título das listas                                                                                                   |
| `DisplayTitle`, `LocationLine`, `Postcard`, `DetailHero`                                                      | Topo das páginas de detalhe: título, localização, cartão-postal e caixa de números                                                                 |
| `StatFilter`                                                                                                  | Filtro com a quantidade de itens em cada opção                                                                                                     |
| `ItineraryStop`, `ItineraryActivity`, `StatPanel`                                                             | Roteiro da viagem (paradas e atividades) e resumo na caixa marrom                                                                                  |
| `StopDialogs`, `ActivityDialogs`, `CatalogPicker`                                                             | Janelas para adicionar, editar e excluir destino e atividade, com busca no catálogo                                                                |
| `OptionList`, `FormActions`                                                                                   | Lista de resultados para escolher e botões dos formulários em janela                                                                               |
| `PhotoGrid`                                                                                                   | Grade dos cards de foto: dois por linha no celular, três no desktop                                                                                |
| `SwipeList`                                                                                                   | Lista que passa para o lado no celular e vira grade em telas maiores                                                                               |
| `DatePicker`, `Calendar`                                                                                      | Campo de data com calendário próprio, sem biblioteca extra (contas em `utils/calendar.ts`)                                                         |
| `TripForm`, `DeleteTripSection`                                                                               | Formulário de criar e editar viagem, e exclusão com confirmação                                                                                    |
| `BandOverlap`                                                                                                 | Faz o fundo do topo continuar até a metade do bloco seguinte                                                                                       |
| `DestinationShowcaseCard`, `FlushCard`                                                                        | Card de destino (home e catálogo) e card sem respiro interno, para itens com foto                                                                  |
| `ActivityCard`, `ExperienceCard`, `RatingStars`                                                               | Cards de atividade (catálogo e home) e nota em estrelas                                                                                            |
| `BudgetSummaryCard`, `CategoryBreakdown`, `BudgetDialog`                                                      | Aba de orçamento: resumo, consumo por categoria e janela do total                                                                                  |
| `ExpenseSummaryCard`, `ExpenseRow`, `ExpenseDialog`                                                           | Aba de despesas: quem deve a quem, cada despesa e a janela de registro e edição                                                                    |
| `Checkbox`                                                                                                    | Caixa de seleção com rótulo e área de toque de 44 px                                                                                               |
| `InviteCodeCard`, `MemberRow`, `JoinTripForm`, `JoinTripDialog`                                               | Colaboração: código de convite, lista de membros e entrada por código                                                                              |
| `ReviewComposer`, `ReviewForm`, `RatingInput`, `OwnReviewCard`, `ReviewList`, `SignInToReview`, `ReviewsLink` | Avaliar, editar, excluir e ler avaliações                                                                                                          |
| `NotificationItem`, `CountBadge`                                                                              | Aviso da lista e contador de não lidos                                                                                                             |
| `PassportCard`, `StampCollection`, `NameDialog`                                                               | Perfil: página de identificação, carimbos e edição do nome                                                                                         |
| `IconTile`, `WarningList`                                                                                     | Ícone em quadrado Rubi e lista de avisos do roteiro                                                                                                |

- **Como compor estilos:** `cva` declara as variantes e `clsx` junta classes condicionais. Só entram classes geradas pelos tokens (o ESLint barra valores arbitrários). O lint também **proíbe `<button>`, `<input>`, `<select>` e `<textarea>` fora de `src/components/ui/`**: use os componentes.
- **Acessibilidade:** elementos semânticos (`button`, `label`, `dialog`), foco visível por teclado (`focusRing`, em `ui/focus.ts`) e o estado nunca depende só da cor.
- **Ícones:** `lucide-react`, com `aria-hidden="true"` quando decorativos.
- **Modal:** feito sem biblioteca (poucas linhas) para não depender de um pacote só para prender o foco. Sempre use `ConfirmDialog` antes de excluir ou remover algo.
- **Regra:** use os componentes existentes ou crie um novo em `src/components/`. Nada de botão, campo, card ou aviso montado "solto" na página (regra 7 do `RULES.md`).
- **Hooks:** a pasta `src/hooks/` tem os hooks de dados (próxima seção).

## Tratamento de erro, carregamento e estado vazio

Toda tela que busca dados precisa tratar **carregando, erro e vazio**. Os blocos prontos ficam em `src/components/feedback/`:

| Componente        | Uso                                                                                 |
| ----------------- | ----------------------------------------------------------------------------------- |
| `LoadingSkeleton` | Forma do conteúdo enquanto carrega (`text`, `card` ou `list`)                       |
| `Spinner`         | Indicador pequeno, para ações (salvar, enviar)                                      |
| `ErrorState`      | Mensagem em pt-BR e botão "Tentar de novo" (`onRetry`)                              |
| `EmptyState`      | Ícone, uma frase e o botão da ação ("Você ainda não tem viagens. Crie a primeira!") |
| `QueryState`      | Escolhe entre carregando, erro, vazio e conteúdo, nessa ordem                       |

**Por que TanStack Query e não um hook próprio (`useAsync`)?** O hook próprio é pequeno, mas cada tela acabaria reescrevendo cache, nova tentativa, refazer a lista depois de uma mutação e evitar chamadas repetidas, com risco de erro. A biblioteca já faz isso, é padrão de mercado e custa cerca de 13 KB (gzip). O hook próprio só ganharia em tamanho.

**Peças:**

- `src/services/queryClient.ts`: cliente de cache do app (dados frescos por 30 s, 1 nova tentativa, sem refazer ao voltar para a janela). O `QueryClientProvider` está em `App.tsx`.
- `useQuery` (da própria biblioteca): busca um item ou uma lista simples.
- `usePaginatedQuery`: lista com `page`, `limit` e filtros, no formato `{ data, meta }` da API. Mudar filtro ou `limit` volta para a página 1, e a página anterior fica na tela enquanto a nova carrega.
- `useApiMutation`: criar, editar ou excluir; ao dar certo, refaz as buscas de `invalidateKeys`. O erro fica em `error` e `isError`.
- Funções de serviço (`src/services/`) devem **lançar erro** quando a API falhar, para os hooks perceberem: use `unwrap`, que lança o `ApiError`. Passe `error` ao `QueryState` para a mensagem sair em português.

**Exemplo de uma tela de lista:**

```tsx
function TripsPage() {
  const trips = usePaginatedQuery({
    queryKey: ['trips'],
    queryFn: ({ page, limit, status }) => getTrips({ page, limit, status }), // serviço
  })

  return (
    <QueryState
      isLoading={trips.isLoading}
      isError={trips.isError}
      isEmpty={trips.isEmpty}
      onRetry={trips.refetch}
      loading={<LoadingSkeleton variant="card" />}
      empty={
        <EmptyState
          icon={Plane}
          title="Você ainda não tem viagens. Crie a primeira!"
          action={<Button onClick={goToNewTrip}>Nova viagem</Button>}
        />
      }
    >
      {trips.items.map((trip) => (
        <TripCard key={trip.id} trip={trip} />
      ))}
    </QueryState>
  )
}

// Excluir e refazer a lista:
const remove = useApiMutation({ mutationFn: deleteTrip, invalidateKeys: [['trips']] })
```

**Testes:** use `createQueryWrapper()` (em `src/test/query.tsx`) como `wrapper` do `render` ou `renderHook`. Ele cria um cache sem nova tentativa, para o erro aparecer na hora.

## Formatação e erros da API

Valores e mensagens padronizados, para todas as telas mostrarem a mesma coisa. Nunca formate na mão (`toFixed`, `toLocaleString` solto) nem escreva mensagens de erro de API na tela.

**Formatação** (`src/utils/format.ts`, seguindo o `DESIGN.md`):

| Função                                 | Exemplo                                                                                                       |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `formatCurrency(1250)`                 | `R$ 1.250,00` (orçamento e custo de atividade vêm em valor decimal)                                           |
| `formatCurrencyFromCents(125000)`      | `R$ 1.250,00` (**despesas** vêm em centavos)                                                                  |
| `formatCurrencyFromMinor(9000, moeda)` | `R$ 90,00` (usa as casas da moeda: 1250 ienes são `JP¥ 1.250`)                                                |
| `formatDate('2027-03-12')`             | `12 mar. 2027`                                                                                                |
| `formatDateRange(início, fim)`         | `12 de mar. – 2 de abr. de 2027` (mesmo mês: `12 – 20 de mar. de 2027`; anos diferentes mostram os dois anos) |
| `formatPercent(62)`                    | `62 %`                                                                                                        |
| `nightsBetween(início, fim)`           | número de noites (nunca negativo)                                                                             |
| `daysUntil(data)`                      | dias até a data (`0` é hoje, negativo é passado)                                                              |

As datas da API são dias de calendário e são tratadas em UTC, para o dia não mudar com o fuso do navegador. Uma data inválida vira `—`. Mostre valores com `numeric-*` e a classe `tabular`.

**Nomes de domínio** (`src/utils/labels.ts`): `tripStatusLabels`, `destinationCategoryLabels`, `activityTypeLabels` e `memberRoleLabels` traduzem os valores da API (`BEACH`, `PLANNING`, `VIEWER`...) para a interface. O `TripStatusBadge` já usa `tripStatusLabels`.

**Erros da API:**

- `ApiError` (`src/services/apiError.ts`) tem `status`, `message` (para quem desenvolve) e `issues`. Em um 422, `issues` e `fieldErrors` trazem um item por campo, com o texto em português, prontos para o formulário: `error.fieldErrors.name` vira "deve ter pelo menos 2 caracteres".
- `unwrap(await apiClient.GET(...))` devolve os dados ou lança o `ApiError`. Toda função de serviço deve terminar assim.
- `getErrorMessage(error)` (`src/utils/errorMessages.ts`) devolve a mensagem em português para o usuário: 401, 403, 404, 409, 422 (listando os campos), 429, erro do servidor e falha de rede (o `fetch` lança `TypeError`).

```ts
// serviço
export async function getTrip(id: string) {
  return unwrap(await apiClient.GET('/api/trips/{id}', { params: { path: { id } } }))
}

// formulário: erro por campo e mensagem geral
const create = useApiMutation({ mutationFn: createTrip })
const fieldErrors = create.error instanceof ApiError ? create.error.fieldErrors : {}
// <Input label="Nome" error={fieldErrors.name} />
// {create.isError && <Alert variant="error">{getErrorMessage(create.error)}</Alert>}
```

## Exemplo de tela: a Home

A Home (`src/pages/HomePage.tsx`) é a tela de referência para quem for criar as outras. Ela junta todas as peças acima:

- **Service:** `listTopDestinations` (`src/services/destinations.ts`) usa o `apiClient` e `unwrap`.
- **Hook:** `useTopDestinations` (`src/hooks/useTopDestinations.ts`) é um `useQuery` com a chave e a função do service.
- **Seções em uma pasta própria** (`src/pages/home/`): `HomeHero`, `HomeFeatures` e `TopDestinationsSection`. A página só as monta.
- **Estados:** `TopDestinationsSection` mostra carregando (`LoadingSkeleton`), erro com "Tentar de novo" e vazio (`EmptyState`) usando o `QueryState`, e o conteúdo em uma grade de `DestinationShowcaseCard`.
- **Componentes, não estilos soltos:** botões e links via `ButtonLink` e `TextLink`, cards via `Card` e `FlushCard`.
- **Testes:** `HomePage.test.tsx` cobre cada estado, mockando só o service com `vi.mock`.

Pontos de atenção:

- A foto do hero é `src/assets/hero-tokyo.webp`.
- `GET /api/destination-catalog/top` só lista destinos que já têm avaliação. No catálogo de demonstração ainda não há nenhuma, então a faixa mostra o estado vazio até alguém concluir uma viagem e avaliar um destino. Os dados de demonstração do back-end só trazem a foto de Londres; as demais vêm do serviço `photos` (ver **Docker e CI**). Sem foto, o card usa o bege com o ícone.

## Limitações conhecidas

O back-end não foi alterado: o submodule é o do repositório original.

- **Marcar dívida como paga:** o app mostra quem deve a quem, mas não dá baixa, porque a API não tem a rota.
- **Países visitados (FR11):** aparecem como carimbos no perfil, sem mapa.
- **Conta e foto de perfil:** não há exclusão de conta, e a API não guarda foto.
- **Busca no Google Places:** não é usada; as atividades vêm do catálogo (passo opcional do happy path).
- **Coerência do roteiro:** as regras de horários e datas valem só no app (ver "Autenticação", item do `utils/schedule.ts`).
- **Privacidade:** `GET /users/{id}` devolve o e-mail a qualquer pessoa logada. O app guarda só o nome, mas a limitação é da API.
- **Avisos:** não há envio na hora; o app consulta a API de tempos em tempos.
- **Créditos das fotos:** o app não os mostra junto da imagem; estão em `demo-photos/CREDITS.md`.
- **Fotos sem internet:** vêm direto do Wikimedia Commons, então não aparecem offline.

## Testes

- **Unitários e de componente:** Vitest + Testing Library. Mocks são permitidos apenas nos testes; a aplicação em si sempre usa o back-end real.
- **Cobertura mínima de 70%** (statements, branches, functions e lines). O `pnpm test:coverage` falha abaixo disso, e o CI também.

## Docker e CI

- **Docker:** o `docker-compose.yml` da raiz inclui o compose do back-end (submodule) e adiciona o front. `docker compose up --build` sobe Postgres, migrations, API e front, com dados de demonstração.
- **Fotos de demonstração:** o serviço `photos` (`scripts/demo-photos/`, Node sem dependências) lê `demo-photos/manifest.json` e grava o endereço de cada foto no Wikimedia Commons no campo `photoUrl` do destino ou da atividade (`PATCH` dos catálogos), com o acesso da conta de demonstração, que é administradora. **Nenhuma imagem é baixada nem enviada**, e o back-end não é alterado. Quem já aponta para o endereço certo é pulado, e quem tem outra foto que ainda abre (uma enviada pelo app) também, para ela não ser sobrescrita. O `docker/compose.photos.yml` liga a persistência do S3 emulado, para as fotos enviadas sobreviverem a `down` e `up`. Destinos e atividades vão ao mesmo tempo, já que a API conta o limite de cada rota à parte (60 alterações por minuto), e o serviço respeita o `Retry-After`. As fotos dependem de internet e do Wikimedia; sem eles, o card usa o desenho de quem não tem foto. A versão anterior baixava e enviava cada arquivo, o que levava cerca de 50 minutos pelo limite de envios.
  - As fotos são de domínio público, CC0, CC BY ou CC BY-SA; autoria e licença estão em `demo-photos/CREDITS.md`. O app não mostra o crédito junto da imagem, porque a API não guarda esse dado. As imagens não entram no repositório.
- **Foto enviada pelo app (`AdminPhotoButton`, `services/catalogPhotos.ts`):** nas páginas de destino e de atividade, quem é **administrador** vê "Trocar foto" e envia JPEG, PNG ou WebP de até 5 MB por `PUT .../photo`. Contas do Google nascem comuns; para promover uma no banco local: `docker exec viajajunto-postgres psql -U postgres -d viajajunto -c "UPDATE \"user\" SET role = 'ADMIN' WHERE email = 'pessoa@exemplo.com';"` (o papel é lido a cada pedido).
- **CI** (`.github/workflows/ci.yml`), a cada push e PR para `main`, `develop` e `deploy`:
  - `CI audit`: `pnpm audit` das dependências (também roda todo dia).
  - `CI quality`: lint, formatação, tipos, testes com cobertura e build.
  - `CI docker`: valida o compose e faz o build da imagem do front.
- `main` e `develop` são protegidas: PR com 1 aprovação e checks do CI obrigatórios.

## Decisões

| Data       | Decisão                                          | Motivo                                                                                            |
| ---------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| 2026-11-17 | Tailwind v4 com tokens em `@theme`               | Tokens centralizados e verificáveis por lint                                                      |
| 2026-11-17 | Mocks só em testes; app usa o back-end real      | Requisito do professor                                                                            |
| 2026-11-17 | Cobertura mínima de 70%                          | Requisito do professor                                                                            |
| 2026-11-17 | openapi-typescript + openapi-fetch               | Só tipos gerados; serviços e hooks são nossos                                                     |
| 2026-11-18 | Paleta rubi, bordô e rosa antigo sobre bege      | Identidade visual escolhida pelo grupo (DESIGN.md)                                                |
| 2026-11-18 | Fontes hospedadas com `@fontsource`              | Sem dependência do Google Fonts em tempo de execução                                              |
| 2026-11-18 | Ícones com `lucide-react`                        | Estilo combina com o design; ícones de viagem cobertos                                            |
| 2026-11-18 | Rotas com react-router e um layout compartilhado | Navegação única e responsiva; cada tela só preenche a sua página                                  |
| 2026-11-18 | Token da sessão em localStorage com expiração    | Sessão sobrevive ao recarregar e nunca usa token vencido; risco de XSS reduzido pelo React        |
| 2026-11-18 | Componentes com `cva` + `clsx`, modal próprio    | Variantes tipadas, sem `tailwind-merge` e sem biblioteca só para o modal                          |
| 2026-11-18 | TanStack Query para buscas e mutações            | Cache, refetch e invalidação prontos; evita cada tela reescrever isso                             |
| 2026-11-18 | `ApiError` + `unwrap` e textos de erro em pt-BR  | Toda tela mostra as mesmas mensagens; 422 devolve o erro por campo                                |
| 2026-11-27 | Botões e campos só em `components/ui`, com lint  | Interface consistente, sem controle montado à mão na página                                       |
| 2026-11-27 | Calendário e lista suspensa próprios             | Mesmo visual em todos os navegadores, sem biblioteca extra                                        |
| 2026-11-27 | Regras de coerência do roteiro no app            | O back-end é somente leitura e não barra itens repetidos ou fora das datas                        |
| 2026-12-01 | Despesas na menor unidade da moeda               | É como a API guarda; evita erro de arredondamento e funciona para moedas sem centavos             |
| 2026-11-29 | Sem a página "Avaliações" no menu                | Não é pedida pelos requisitos; avaliar fica na página do destino ou da atividade                  |
| 2026-11-30 | Fotos de demonstração por um serviço do Docker   | Demo com fotos sem alterar o back-end nem guardar imagens no repositório                          |
| 2026-12-03 | Fotos de demonstração só por endereço            | Primeira execução em minutos, sem baixar nem guardar imagens; passa a exigir internet para vê-las |
