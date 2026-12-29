# scyther-web

SPA do Scyther: cadastro, login, upload de vídeos, progresso em tempo real e download (React, Vite, TypeScript e TanStack Query).

O design está na seção 5.9 do [design](https://github.com/scyther-cutter/scyther-docs/blob/main/docs/superpowers/specs/2026-11-18-scyther-hackathon-design.md).

## Desenvolvimento

Requer Bun 1.5 ou mais novo.

```sh
bun install
bun run dev
```

O app sobe em `http://localhost:5173`. O Vite repassa `/auth`, `/me`, `/videos`, `/docs` e `/health` para a API em `http://localhost:3000` (mude com `API_URL`).

## Verificações

```sh
bun lint
bun fmt
bun check
bun test
```

Lint, formatação e checagem de tipos são os embutidos no Bun, configurados no `bunfig.toml`.

## Imagem

nginx sem root na porta 8080, servindo os arquivos estáticos.

A imagem não faz proxy para a API: o navegador chama caminhos relativos e o ingress separa o que é da API. Por isso as telas não podem usar rotas que começam com um dos caminhos acima.
