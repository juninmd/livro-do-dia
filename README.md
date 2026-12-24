<div align="center">

# 📚 livro-do-dia

**Bot de Telegram que indica um livro por dia, com capa, sinopse, aprendizados, curiosidades e link de compra.**<br/>
60 livros de partida em português, um rodízio que só repete quando a lista acaba e um catálogo que cresce sozinho.

[![CI](https://img.shields.io/github/actions/workflow/status/juninmd/livro-do-dia/ci.yml?branch=main&style=for-the-badge&label=CI)](https://github.com/juninmd/livro-do-dia/actions/workflows/ci.yml)
[![Bun](https://img.shields.io/badge/Bun-1-f9f1e1?style=for-the-badge&logo=bun&logoColor=black)](https://bun.sh)
[![Telegram Bot API](https://img.shields.io/badge/Telegram-Bot_API-26a5e4?style=for-the-badge&logo=telegram&logoColor=white)](https://core.telegram.org/bots/api)

[O que chega](#o-que-chega-no-telegram) · [Começar](#começar) · [Comandos](#comandos) · [Como funciona](#como-funciona) · [Configuração](#configuração) · [Limitações](#limitações)

<br/>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/screenshots/home-dark.png" />
  <img src=".github/assets/screenshots/home-light.png" alt="Post do dia em duas mensagens: a capa de Meditações com título, autor e ficha, e o texto com sinopse, aprendizados, curiosidades, frase e links" width="860" />
</picture>

<sub>As duas mensagens que o bot enviou num teste, desenhadas a partir do conteúdo real do envio. A capa, a ficha da edição e o texto da IA são de exemplo.</sub>

</div>

> **Coloque o bot num canal e ele publica todo dia às 8h.** O nicho é fixo: mentalidade, disciplina, hábitos, dinheiro, estoicismo e negócios. Roda com Bun e SQLite, sem servidor de banco para instalar.

## Por que usar

- **Não repete à toa.** Um livro só volta depois que todos os outros saíram.
- **Não inventa livro.** Toda sugestão da IA precisa existir na Open Library ou no Google Books antes de entrar no catálogo.
- **Não deixa o canal vazio.** Sem IA, sai a sinopse da editora. Sem capa, sai só o texto. Se o Telegram recusar a formatação, o bot reenvia o texto puro.
- **Curiosidade é sobre o texto do livro.** O prompt proíbe vendas, prêmios e biografia, que é onde modelos pequenos mais erram.

## O que chega no Telegram

Quando a capa existe, a primeira mensagem é a foto com título, autor, ficha e a frase de impacto. Sinopse, aprendizados, curiosidades e links vão na segunda. Se tudo couber nos 1.024 caracteres da legenda, vai uma mensagem só.

<details>
<summary>O mesmo post no terminal, com <code>bun run preview</code></summary>

<img src=".github/assets/screenshots/preview.png" alt="Terminal com bun run preview: URL da capa e o post completo em Markdown" width="720" />

</details>

## Começar

Você precisa do [Bun](https://bun.sh). Para ver o post do dia no terminal, sem enviar nada e sem token:

```bash
git clone https://github.com/juninmd/livro-do-dia.git
cd livro-do-dia
bun install
bun run preview
```

Para publicar, crie um bot no [BotFather](https://t.me/BotFather), coloque-o como administrador do canal e preencha `TELEGRAM_BOT_TOKEN` e `TELEGRAM_CHAT_IDS`. Para o texto da IA, troque também as três variáveis `OPENAI_*` pelas suas:

```bash
cp .env.example .env
bun run post
```

> [!WARNING]
> O `.env.example` traz `NODE_TLS_REJECT_UNAUTHORIZED=0`, que desliga a verificação de TLS do processo inteiro. Apague a linha, a menos que você use um endpoint de IA local com certificado próprio.

### Docker

```bash
docker build -t livro-do-dia .
docker run --rm --env-file .env -v livro-do-dia-data:/data livro-do-dia
```

O container publica uma vez e termina: agende com cron ou CronJob. Ele sai com código 1 quando nenhum chat recebeu o post. O volume em `/data` guarda o catálogo e o histórico; sem ele, o rodízio recomeça a cada execução.

## Comandos

| Comando | O que faz |
|---|---|
| `bun run preview` | Monta e imprime o post do dia. Não envia nem gasta o livro. |
| `bun run post` | Procura livros novos, publica e termina. |
| `bun run start` | Fica ligado e publica no horário de `CRON_POST`. |
| `bun run dev` | O mesmo que `post`: **publica de verdade** se o token estiver no `.env`. |
| `bun run src/index.ts --discover` | Só procura livros novos, até 5 por vez. |
| `bun run src/index.ts --prune` | Tira do catálogo traduções e edições repetidas da mesma obra. |

## Como funciona

```mermaid
flowchart LR
  C["config/catalog.ts<br/>60 livros"] --> DB[("db.ts<br/>SQLite")]
  D["discover.ts<br/>IA sugere, API confirma"] --> DB
  DB -->|"nextBook()"| P["post.ts<br/>buildPost()"]
  G["books.ts<br/>Google Books e Open Library"] --> P
  A["ai.ts<br/>sinopse, aprendizados, curiosidades"] --> P
  P --> L["deliver.ts<br/>capa + legenda, ou só texto"]
  L --> T["telegram.ts<br/>todos os chats"]
  T -->|"entregue: markPosted()"| DB
```

O livro só sai da fila depois que ao menos um chat recebe o post. O detalhe do rodízio, da descoberta e do que acontece quando cada peça falha está em [docs/como-funciona.md](docs/como-funciona.md).

## Configuração

O Bun lê o `.env` sozinho.

| Variável | Padrão | Para quê |
|---|---|---|
| `TELEGRAM_BOT_TOKEN` | vazio | Token do bot |
| `TELEGRAM_CHAT_IDS` | vazio | Chats ou canais, separados por vírgula. `TELEGRAM_CHAT_ID` também vale. |
| `CRON_POST` | `0 8 * * *` | Horário do `bun run start`, sempre em `America/Sao_Paulo` |
| `DB_PATH` | `./data/store.db` | Arquivo do SQLite (`/data/store.db` no Docker) |
| `AMAZON_ASSOCIATE_TAG` | vazio | Tag de afiliado do link de compra |
| `AI_PROVIDER` | `openai` | `openai`, `anthropic`, `google` ou `ollama` |
| `AI_TIMEOUT_MS` | `120000` | Limite de cada chamada de IA |
| `OPENAI_BASE_URL`, `OPENAI_API_KEY`, `OPENAI_MODEL` | API da OpenAI, vazio, `gpt-4o-mini` | Qualquer endpoint compatível com OpenAI, como o LiteLLM |
| `OLLAMA_BASE_URL`, `OLLAMA_MODEL` | `http://localhost:11434/v1`, `llama3.2` | Ollama local |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | vazio, `claude-haiku-4-5-20251001` | Anthropic |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | vazio, `gemini-2.5-flash` | Google |

Sem chave de IA o bot funciona, com o post reduzido e sem livros novos.

## Desenvolver

```bash
bun install            # dependências
bun run preview        # vê o post sem enviar
bun run test           # testes, ao lado do código em src/*.test.ts
bun run typecheck      # tsc --noEmit
bunx biome check .     # confere formato e lint, como no CI
bun run lint           # o mesmo, corrigindo os arquivos
```

Commits em inglês no formato convencional (`fix(books): ...`). As regras para quem mexe no código, pessoas ou agentes, estão no [AGENTS.md](AGENTS.md).

## Segurança e privacidade

O token e o banco ficam na sua máquina. Título, autor e trecho da descrição da editora vão para o endpoint de IA; título e autor, para o Google Books e a Open Library; o post pronto, para o Telegram.

## Limitações

- O link de compra é uma busca na Amazon por título e autor, não a página do livro: o código muda a cada edição.
- O texto é gerado por IA e pode errar. As travas cobrem a existência do livro, não cada frase.
- Google Books e Open Library limitam quem usa sem chave. Num dia ruim o post pode sair sem capa.
- O fuso é fixo em `America/Sao_Paulo`.

## Licença

O repositório ainda não tem um arquivo de licença.
