# scyther-web

SPA do Scyther: cadastro, login, upload de vídeos, progresso em tempo real e download (React, Vite, TypeScript, TanStack Router e Query, React Hook Form, Zod, Tailwind).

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
- Um vídeo em `PENDING_UPLOAD` que esta aba não transmite aparece como "Envio interrompido", nunca como "Enviando". O filtro "Envio interrompido" também deixa de fora os envios em andamento.
- A miniatura vem de `/api/videos/:id/thumbnail` só em `COMPLETED`. Antes disso, os vídeos enviados nesta aba mostram um quadro tirado pelo navegador, e os demais mostram um ícone.
- As consultas não são repetidas sozinhas quando falham: a tela mostra o erro com "Tentar de novo". Quando a rede volta, elas são refeitas.

## Ações

| Ação | Quando aparece |
|---|---|
| Baixar | `COMPLETED`, até o `expiresAt` |
| Reprocessar | `COMPLETED` ou `FAILED`, até o `expiresAt`. Não aparece em falha por `SIZE_MISMATCH`, porque o original foi apagado |
| Excluir | Todos, menos `QUEUED`, `PROCESSING` e os envios em andamento nesta aba, que têm Cancelar |

- Baixar e Reprocessar somem quando o prazo passa com a tela aberta, mesmo antes de a API marcar `EXPIRED`.
- Quando a API recusa (404, 409 ou 410), o app mostra o motivo que ela deu e consulta os vídeos de novo. A explicação continua na tela mesmo que o vídeo saia da lista. Um 404 ao excluir conta como excluído.
- Enquanto a API não responde, o diálogo de reprocessar ou excluir não fecha, para a resposta não se perder.
- O download é um link para `/api/videos/:id/download`, que redireciona para o S3. Ao clicar, o app primeiro pede o link sem seguir o redirecionamento, para saber se a API recusa, e depois o abre num `iframe` oculto. Aberto direto na página, ele dispararia o aviso de saída durante um envio, e uma recusa seria salva como arquivo. O zip vai do S3 para o disco, sem passar pela memória da página.

## Envio

O navegador manda o arquivo em partes direto ao S3. Quem cuida disso é o `UploadManager` (`src/uploads/upload-manager.ts`), que vive no contexto do router, fora das telas, e por isso sobrevive à troca de rota e à tela de login.

- São aceitos arquivos de vídeo de até 2 GB. Quando o navegador não informa o tipo, como em muitos `.mkv`, ele é deduzido da extensão.
- Dois vídeos transmitem por vez, com três partes cada, o que dá as seis conexões por host do HTTP/1.1.
- Uma parte que falha tem três novas tentativas, com espera de 1, 5 e 15 s. Depois disso aparece "Tentar de novo", que só manda as partes que faltam. A criação do vídeo não é repetida sozinha, porque poderia criar dois. A exceção é a rede cair no meio dela: o envio retoma quando a rede volta, e, se a API já tinha criado o vídeo, sobra um "Envio interrompido".
- Sem rede, o envio pausa, e as falhas causadas pela queda não contam como tentativa.
- As URLs das partes valem 15 min. Faltando menos de 1 min, ou se o S3 responder 403, o app pede URLs novas para as partes que faltam. Um 404 do S3 significa que o upload acabou, e o arquivo precisa ser enviado de novo.
- Antes de cada chamada à API, o gerenciador consulta `/api/me`. Se a sessão venceu, ele espera o login, enquanto as partes seguem para o S3. Se a sessão é de outra pessoa, mesmo que ela tenha entrado em outra aba, os envios são descartados sem chamar a API.
- Sair da conta descarta os envios sem excluir os vídeos: eles aparecem como "Envio interrompido" até a API marcá-los como `ABANDONED`.

O S3 precisa liberar `PUT` para a origem do front e expor o `ETag` no CORS. O ambiente local libera só `http://localhost:5173`.

## Tempo real

Enquanto há sessão, o `LiveVideos` (`src/videos/live-videos.ts`) mantém uma conexão `EventSource` em `/api/videos/events`. Ela fecha ao sair, ou quando a sessão vence.

| Evento | O que o app faz |
|---|---|
| `ready` | Descarta o progresso guardado e consulta os vídeos de novo, porque o que mudou antes dele não chega pela conexão. A API manda em seguida o progresso atual dos vídeos ativos |
| `status` | Atualiza o vídeo na hora e recarrega a lista, no máximo uma vez por segundo. Com filtro, o vídeo que deixou de combinar some |
| `progress` | Move a barra e o corte da miniatura, sem consultar a API. É ignorado se o vídeo não está em `PROCESSING` |

- Quando um vídeo sai de `PROCESSING`, o progresso dele é descartado. Assim, um reprocessamento não começa com a barra da execução anterior.
- O corte só aparece nos vídeos enviados nesta aba, porque os outros não têm miniatura antes de `COMPLETED`.
- Sem conexão, uma faixa avisa no topo do painel e as barras de processamento ficam em cinza. Vale para a rede do navegador e para a API fora do ar. As barras de envio só param sem rede, porque os arquivos vão direto para o S3. Quando a rede volta, o app reconecta na hora, e o `ready` traz o que mudou nesse meio-tempo.
- O navegador reconecta sozinho quando a rede cai, mas desiste quando a resposta não é 200, como num 502 durante um deploy. Nesse caso o app consulta `/api/me`: com 401, mostra a sessão expirada; senão, abre outra conexão depois de 1 s, dobrando a espera até 30 s.

## Acessibilidade

- Tudo funciona pelo teclado, com foco visível. Ao fechar um diálogo, o foco volta para o que o abriu ou, se isso saiu da tela, para o diálogo que continua aberto ou para a lista de vídeos.
- Cada mudança de status é anunciada a leitores de tela com o nome do vídeo, mesmo que o filtro o tire da lista. A queda e a volta da conexão também são.
- Os anúncios passam pelo `useAnnounce` (`src/ui/announcements.tsx`). O `Announcer` que os lê existe no painel e em cada diálogo, porque um diálogo aberto esconde do leitor de tela o resto da página.
- `prefers-reduced-motion` desliga todas as animações e transições.
- As telas funcionam a partir de 360 px de largura.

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

### E2E

O Playwright roda dois cenários contra o compose completo: cadastrar, enviar, concluir e baixar; e enviar um arquivo inválido e ver a falha. Precisa do `scyther-chart`, da `scyther-api`, do `scyther-worker` e do `scyther-notification` clonados ao lado. Não roda no CI, que não tem a stack.

```sh
docker compose -f ../scyther-chart/compose.full.yaml --profile api --profile web up -d --build web worker notification
bunx playwright install chromium --no-shell
bun run test:e2e
```

- O front precisa estar em `http://localhost:5173`, a única origem que o S3 local libera. Outro endereço vai em `WEB_URL`, com o CORS do bucket ajustado.
- Cada execução cria contas novas, que ficam no banco local.
- Quando um cenário falha, o trace fica em `test-results`.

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
