import { afterEach, expect, test } from "bun:test";
import { env } from "./config/env.ts";

env.dbPath = ":memory:"; // antes de carregar db.ts, para não tocar no banco local
const { discover } = await import("./discover.ts");

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

/** A IA responde estas linhas e a Open Library confirma todos os livros. */
function suggest(...lines: string[]) {
  let id = 0;
  globalThis.fetch = (async (input: string | URL) => {
    const url = String(input);
    if (url.includes("/chat/completions")) {
      return Response.json({ choices: [{ message: { content: lines.join("\n") } }] });
    }
    const q = new URL(url).searchParams.get("q") ?? "";
    id++;
    return Response.json({
      docs: [{ title: q, author_name: [q], cover_i: id, key: `/works/OL${id}W` }],
    });
  }) as unknown as typeof fetch;
}

test("tira o marcador de lista da IA sem comer o número do título", async () => {
  suggest(
    "30 Dias de Foco Exemplar | Autora Inventada | Hábitos",
    "1% Mais Forte por Semana | Escritor Fictício | Mentalidade",
    "3. 48 Lições do Mercado | Pessoa Imaginária | Dinheiro",
    "4) Rotina de Ferro | Nome Qualquer | Disciplina",
    "- 1.000 Pequenos Passos | Alguém Fulano | Mentalidade",
  );

  expect((await discover(5)).map((b) => b.title)).toEqual([
    "30 Dias de Foco Exemplar",
    "1% Mais Forte por Semana",
    "48 Lições do Mercado",
    "Rotina de Ferro",
    "1.000 Pequenos Passos",
  ]);
});
