# Viaja Junto — Front-end

Front-end do projeto Viaja Junto, feito com **React + Vite + TypeScript**.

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

Para usar o login real do Google, copie `.env.example` para `.env` e preencha `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`.

### Fotos de demonstração

O serviço `photos` do Docker põe no ar as fotos dos 64 destinos e de 352 dos 354 passeios do catálogo. Hotéis e restaurantes, que são inventados pelos dados de demonstração, ficam sem foto.

- **Rode antes de apresentar.** Na primeira vez é preciso ter internet, e o envio leva cerca de 50 minutos, porque a API aceita poucos envios por minuto. O app já pode ser usado enquanto isso, e os destinos vêm primeiro.
- **Nas próximas vezes**, o que já está no ar é pulado. As fotos baixadas também ficam guardadas no computador.
- **Para acompanhar:** `docker compose logs -f photos`. Se alguma falhar, `docker compose up photos` tenta de novo.
- `docker compose down -v` apaga os volumes, e com eles as fotos: a execução seguinte começa do zero.

A lista das fotos está em [`demo-photos/manifest.json`](demo-photos/manifest.json), e a autoria e a licença de cada uma, em [`demo-photos/CREDITS.md`](demo-photos/CREDITS.md). Nenhuma imagem é guardada no repositório.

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

O CI (`.github/workflows/ci.yml`) roda audit, lint, formatação, tipos, testes com cobertura e build a cada push ou PR.

## Estrutura

```
src/
  components/   componentes de UI reutilizáveis
  hooks/        hooks customizados
  pages/        telas
  services/     camada de acesso à API (isolada do resto do app)
  config/       configuração (env)
  styles/       design tokens (tokens.css)
  types/        tipos compartilhados
docs/           documentação (justificativas, mudanças no back-end)
```
