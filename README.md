# scyther-web

SPA do Scyther: cadastro, login, upload de vídeos, progresso em tempo real e download (React, Vite, TypeScript, TanStack Router e Query, React Hook Form, Zod, Tailwind).

Por enquanto, dá para criar conta, entrar, sair e ver os vídeos com o estado de cada um. O envio, o progresso ao vivo e as ações (baixar, reprocessar e excluir) vêm nas próximas fatias.

O design está em [2026-12-29-scyther-web-design.md](https://github.com/scyther-cutter/scyther-docs/blob/main/docs/superpowers/specs/2026-12-29-scyther-web-design.md).

## Desenvolvimento

Requer Bun 1.5 ou mais novo e a API no ar (`docker compose up --build api` no `scyther-api`).

```sh
bun install
bun run dev
```

O app sobe em `http://localhost:5173`. A API é `http://localhost:3000`; mude com `API_URL`.

## Prefixo `/api`

As rotas do front e da API colidem em `/videos`. O navegador chama a API em `/api/...`, e quem serve o front remove o prefixo e repassa: o Vite no desenvolvimento e o nginx na imagem. As rotas da API não mudam.

Só `/api/auth`, `/api/me` e `/api/videos` são repassados. Qualquer outro caminho sob `/api` responde 404, para `/metrics` e `/ready` não ficarem públicos.

## Cliente da API

`src/api/client.ts` é tipado pelo OpenAPI da API. Uma resposta de erro vira uma exceção `ApiError`, com `status`, `code` e `message`. Sem conexão ou com um erro que não veio da API, como um 502 do nginx, o `code` é `UNAVAILABLE`.

Quando a API mudar, regenere `src/api/schema.d.ts` com ela no ar:

```sh
bun run sync-api
```

O CI não confere se o arquivo está em dia, porque precisaria da API.

## Sessão

A sessão é um cookie `HttpOnly` que a API grava no login. O front não guarda token nem data de expiração: quem está logado é a resposta de `GET /api/me`, consultada ao abrir o app e depois de cada login.

- As telas do painel exigem sessão. Sem ela, o endereço vai para `/login?redirect=<caminho>`, e o login volta para lá. Só caminhos internos são aceitos no `redirect`.
- Um 401 em qualquer chamada feita com a sessão aberta limpa os dados em cache e mostra o login com "Sua sessão expirou", sem recarregar a página. Quem faz isso é o `watchSessionExpiry` (`src/auth/session.ts`), que observa o cliente da API e por isso cobre também chamadas fora do TanStack Query. Um 401 atrasado de uma sessão anterior é ignorado.

## Vídeos

- O painel lista os vídeos em páginas de 20, com "Carregar mais" e filtro por status. O detalhe em `/videos/:id` abre sobre o painel e consulta o vídeo pelo `id`, porque o do link pode não estar nas páginas carregadas. Um `id` malformado, que a API recusa com 422, também aparece como "Vídeo não encontrado".
- Um vídeo em `PENDING_UPLOAD` aparece como "Envio interrompido", nunca como "Enviando", porque nenhuma aba transmite arquivos ainda.
- A miniatura vem de `/api/videos/:id/thumbnail` só em `COMPLETED`. Nos outros status, ou se ela não carregar, aparece um ícone.
- As consultas não são repetidas sozinhas quando falham: a tela mostra o erro com "Tentar de novo". Quando a rede volta, elas são refeitas.

## Verificações

```sh
bun lint
bun fmt
bun check
bun test
```

Lint, formatação e checagem de tipos são os embutidos no Bun, configurados no `bunfig.toml`.

O proxy é testado na imagem real, com raiz somente leitura e uma API simulada. Precisa de Docker:

```sh
docker build -t scyther-web:local .
bun run test:image
```

## Imagem

nginx sem root na porta 8080, servindo os arquivos estáticos e repassando `/api`.

- `API_URL` é obrigatória: o endereço da API sem barra no fim, como `http://api:3000`. Sem ela, o nginx não sobe.
- A configuração é o template `default.conf.template`, preenchido na subida em `/etc/nginx/conf.d`. Com raiz somente leitura, esse diretório e o `/tmp` precisam de um volume gravável.
- O nginx resolve o nome da API só ao subir. Se o endereço IP dela mudar, reinicie o contêiner. No Kubernetes isso não acontece, porque o IP do Service é fixo.
- O `X-Forwarded-For` do ingress é repassado como veio, porque a API lê o último endereço para o limite de tentativas do login. Sem o header, vai o IP da conexão.
- Os buffers do proxy são de 16 KB porque a URL assinada do download leva o nome do vídeo e pode passar dos 4 KB do padrão.

## Créditos

Scyther e Pokémon são marcas da Nintendo, Creatures Inc. e GAME FREAK inc. A arte em `src/assets` (`scyther.png` e o recorte `logo.png`) é a oficial do personagem e pertence a esses detentores. Este é um projeto acadêmico, sem fins comerciais e sem vínculo com eles.

As fontes Sora e Inter são distribuídas sob a SIL Open Font License 1.1.
