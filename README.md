# Viaja Junto — Front-end

Front-end do projeto Viaja Junto, feito com **React + Vite + TypeScript**.

## O que dá para fazer

- Navegar pelos catálogos de destinos e atividades, com busca, filtros e avaliações, mesmo sem login.
- Criar, editar e excluir viagens e montar o roteiro em grupo, com destinos em ordem e atividades por dia.
- Definir o orçamento e acompanhar o planejado, o saldo e o consumo por categoria.
- Registrar as despesas do grupo, dividir entre as pessoas e ver quem deve a quem.
- Convidar pessoas por código, com permissões de edição ou só leitura, e receber avisos das mudanças.
- Avaliar destinos e atividades e ver o perfil, com os carimbos dos países visitados.
- Como administrador, trocar a foto de um destino ou de uma atividade.

O que ficou de fora está em [Limitações conhecidas](docs/ARCHITECTURE.md#limitações-conhecidas).

## Requisitos

- Node.js 22+
- [pnpm](https://pnpm.io) 11 (`corepack enable` já resolve a versão pelo `packageManager`)

## Como rodar com Docker (front + back)

O back-end vem do submodule `backend/` ([ViajaJunto/viaja-junto.server](https://github.com/ViajaJunto/viaja-junto.server)). Clone com os submodules:

```bash
git clone --recurse-submodules https://github.com/viaja-junto-2026/front-viaja-junto.git
# se já clonou sem eles: git submodule update --init
docker compose up --build
```

Sobe PostgreSQL, migrations, API, dados de demonstração e o front. Não precisa configurar nada.

| Serviço | URL                        |
| ------- | -------------------------- |
| Front   | http://localhost:5173      |
| API     | http://localhost:3000/api  |
| Swagger | http://localhost:3000/docs |

Para usar o login real do Google, copie `.env.example` para `.env` e preencha `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` (passo a passo em [docs/SCOPE.md](docs/SCOPE.md#login-com-google)). **Sem isso, só as páginas públicas funcionam pela interface:** home e catálogos.

A viagem de demonstração pertence à conta de demonstração, então não aparece para quem entra com o Google. Para mostrar a colaboração, use duas contas Google no mesmo ambiente: uma cria a viagem e a outra entra pelo código.

### Fotos de demonstração

O serviço `photos` do Docker põe fotos nos 64 destinos e em 352 dos 354 passeios do catálogo. Hotéis e restaurantes, que são inventados pelos dados de demonstração, ficam sem foto.

**Nenhuma imagem é baixada:** o serviço grava nos catálogos o endereço de cada foto no Wikimedia Commons, e o navegador a carrega de lá.

- **Primeira execução:** leva alguns minutos, porque a API aceita um número limitado de alterações por minuto. O app já pode ser usado enquanto isso.
- **Nas próximas vezes**, o que já está certo é pulado.
- **É preciso internet para ver as fotos.** Sem ela, os cards aparecem como os que não têm foto.
- **Para acompanhar:** `docker compose logs -f photos`. Se alguma falhar, `docker compose up photos` tenta de novo.

A lista das fotos está em [`demo-photos/manifest.json`](demo-photos/manifest.json), e a autoria e a licença de cada uma, em [`demo-photos/CREDITS.md`](demo-photos/CREDITS.md). Nenhuma imagem é guardada no repositório nem no computador.

## Como rodar localmente (sem Docker)

```bash
pnpm install
cp .env.example .env   # ajuste VITE_API_URL se necessário
pnpm dev
```

## Scripts

| Comando              | O que faz                         |
| -------------------- | --------------------------------- |
| `pnpm dev`           | Servidor de desenvolvimento       |
| `pnpm build`         | Checagem de tipos + build         |
| `pnpm lint`          | ESLint                            |
| `pnpm format`        | Formata com Prettier              |
| `pnpm format:check`  | Verifica formatação (usado no CI) |
| `pnpm test`          | Testes com Vitest                 |
| `pnpm test:coverage` | Testes com cobertura              |
| `pnpm api:generate`  | Gera os tipos do contrato da API  |

O CI (`.github/workflows/ci.yml`) roda audit, lint, formatação, tipos, testes com cobertura e build a cada push ou PR.

## Estrutura

```
src/
  auth/         sessão do usuário
  components/   componentes de UI reutilizáveis
  hooks/        hooks customizados
  layouts/      layout das telas
  pages/        telas
  routes/       caminhos e tabela de rotas
  services/     camada de acesso à API (isolada do resto do app)
  config/       configuração (env)
  styles/       design tokens (tokens.css)
  types/        tipos compartilhados
  utils/        funções puras compartilhadas
docker/         arquivos de apoio do Docker
scripts/        fotos de demonstração (grava os endereços)
demo-photos/    lista e créditos das fotos de demonstração
docs/           documentação
backend/        submodule do back-end (somente leitura)
```

## Documentação

| Documento                                    | Conteúdo                                              |
| -------------------------------------------- | ----------------------------------------------------- |
| [docs/CONTEXT.md](docs/CONTEXT.md)           | O produto, as regras de negócio e o glossário         |
| [docs/SCOPE.md](docs/SCOPE.md)               | Telas, situação de cada extra e login com Google      |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Arquitetura, bibliotecas, limitações e decisões       |
| [docs/DESIGN.md](docs/DESIGN.md)             | Design system                                         |
| [docs/RULES.md](docs/RULES.md)               | Regras do projeto                                     |
| [docs/AI_USAGE.md](docs/AI_USAGE.md)         | Uso de IA, prompts e o que foi descartado ou revisado |
