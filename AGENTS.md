# AGENTS.md

Telegram bot that posts one book a day. One Bun process, SQLite, no server. Behavior in detail: [docs/como-funciona.md](docs/como-funciona.md).

## Commands

```bash
bun install --frozen-lockfile
bun run preview      # build and print today's post; sends nothing, changes no rotation
bun run test         # bun test src
bun run typecheck    # tsc --noEmit
bunx biome check .   # what CI runs; `bun run lint` is the same with --write
```

CI (`ci.yml`) runs typecheck, `biome check` and tests. Run the three before opening a PR.

`bun run dev`, `bun run post` and `bun run start` publish to the real channel when `.env` has a token. Use `preview` to try a change.

## Map

| File | Owns |
|---|---|
| `src/index.ts` | flags: `--post`, `--loop`, `--preview`, `--discover`, `--prune` |
| `src/post.ts` | AI prompt, `buildPost()`, `postDaily()` |
| `src/deliver.ts` | split between photo caption (1,024 characters) and second message |
| `src/telegram.ts` | Bot API calls, fallback from Markdown to plain text |
| `src/books.ts` | Google Books and Open Library metadata, cover check |
| `src/discover.ts` | catalog growth, validation, deduplication by work key |
| `src/db.ts` | SQLite schema, `nextBook()` rotation, `markPosted()` |
| `src/ai.ts` | providers, tolerant JSON parsing |
| `src/config/` | fixed catalog and environment variables |

## Rules

- Text the reader sees is Brazilian Portuguese; commits are English, conventional (`fix(books): ...`).
- The post layout is fixed. Change it only with tests and update `docs/como-funciona.md`.
- No AI-suggested book enters the catalog without a hit in Open Library or Google Books.
- Curiosities are about the book's text. Never allow sales, prizes or biography in the prompt.
- A book leaves the queue only after at least one chat received it.
- New environment variables go in `.env.example` and in the README table. Never commit `.env`.

## Traps

- Importing `src/db.ts` opens `DB_PATH` and creates the file. In tests set `env.dbPath = ":memory:"` before a dynamic import.
- Tests must not reach the network: replace `globalThis.fetch` and restore it in `afterEach`.
- Markdown is Telegram's legacy mode: no escaping inside bold or italic, so `esc()` removes the markers.
- Open Library returns nothing to clients without an identifiable `User-Agent`; keep `OPEN_LIBRARY_UA`.
- `NODE_TLS_REJECT_UNAUTHORIZED=0` in `.env.example` disables TLS checks for the whole process. Development only.
- `evo-agent` uses the same Telegram bot. Check it before adding polling, a webhook or commands here.

<!-- base-actions-main-policy -->
## GitHub Actions — padrão obrigatório (@main)

- Referencie as actions internas sempre pelo branch, nunca por SHA:
  - `uses: juninmd/base-actions/<action>@main`
  - `uses: juninmd/base-actions/.github/workflows/<arquivo>.yml@main`
- Não fixe `@<sha>` em `juninmd/base-actions`: a atualização é centralizada no
  `main` e passa a valer no próximo run.
- PRs cujos checks não iniciam por billing/spending limit são mesclados pelo bot central
  `juninmd/base-actions/.github/workflows/auto-merge-billing-blocked.yml`.
  Para impedir o merge automático de um PR, aplique a label `do-not-merge`.
