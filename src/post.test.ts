import { afterEach, describe, expect, test } from "bun:test";
import { env } from "./config/env.ts";

env.dbPath = ":memory:";
const { buildPost } = await import("./post.ts");

const book = {
  slug: "meditacoes-marco-aurelio",
  title: "Meditações",
  author: "Marco Aurélio",
  category: "Estoicismo",
  posted_at: null,
  rounds: 0,
  work_key: null,
};

const COMPLETE = JSON.stringify({
  tituloOriginal: "Meditações",
  tagline: "Notas para viver melhor.",
  sinopse: "Anotações pessoais de Marco Aurélio.",
  resumo: ["Separe o que depende de você."],
  curiosidades: ["O primeiro livro é uma lista de agradecimentos."],
  frase: "Tudo passa.",
  paraQuem: "quem quer uma ideia por dia.",
});
const CUT = COMPLETE.slice(0, COMPLETE.indexOf("O primeiro livro"));

describe("buildPost com IA", () => {
  const realFetch = globalThis.fetch;
  let asked = 0;

  /** Responde a IA na ordem dada; as APIs de livros devolvem sempre o mesmo volume. */
  function mockAi(answers: string[]) {
    asked = 0;
    globalThis.fetch = (async (url: unknown) => {
      if (String(url).includes("/chat/completions")) {
        const content = answers[Math.min(asked++, answers.length - 1)];
        return Response.json({ choices: [{ message: { content } }] });
      }
      const volumeInfo = {
        title: book.title,
        authors: [book.author],
        language: "pt",
        description: "Descrição da editora.",
      };
      return Response.json({ items: [{ volumeInfo }] });
    }) as unknown as typeof fetch;
  }

  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  test("JSON cortado na primeira resposta: pede de novo e o post sai completo", async () => {
    mockAi([CUT, COMPLETE]);
    const { full } = await buildPost(book);
    expect(asked).toBe(2);
    expect(full).toContain("O que você leva do livro");
    expect(full).toContain("Curiosidades");
  });

  test("resposta boa de primeira: uma chamada só", async () => {
    mockAi([COMPLETE]);
    await buildPost(book);
    expect(asked).toBe(1);
  });

  test("IA errou as duas vezes: post reduzido com a descrição da editora", async () => {
    mockAi([CUT]);
    const { full } = await buildPost(book);
    expect(asked).toBe(2);
    expect(full).toContain("Descrição da editora.");
    expect(full).not.toContain("Curiosidades");
  });
});
