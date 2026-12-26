import { afterAll, beforeEach, expect, setSystemTime, test } from "bun:test";
import { env } from "./config/env.ts";

env.dbPath = ":memory:";
const { db, markPosted, nextBook, syncCatalog } = await import("./db.ts");
// Estes testes apagam a tabela: nunca podem rodar no banco de verdade.
if (db.filename !== ":memory:") throw new Error(`banco inesperado: ${db.filename}`);

const DAY = 24 * 60 * 60 * 1000;
let day = 0;

const book = (title: string) => ({ title, author: "Autor", category: "Teste" });

/** Publica o livro do dia por `days` dias seguidos e devolve os títulos. */
function postFor(days: number): string[] {
  return Array.from({ length: days }, () => {
    setSystemTime(new Date(Date.UTC(2026, 0, 1) + day++ * DAY));
    const today = nextBook();
    if (!today) throw new Error("catálogo vazio");
    markPosted(today.slug);
    return today.title;
  });
}

beforeEach(() => {
  db.exec("DELETE FROM books");
  day = 0;
  syncCatalog([book("A"), book("B"), book("C")]);
});

afterAll(() => {
  setSystemTime();
});

test("livro novo entra na frente uma vez e volta para o fim da fila", () => {
  postFor(9); // três voltas completas
  syncCatalog([book("Novo")]);

  expect(postFor(5)).toEqual(["Novo", "A", "B", "C", "Novo"]);
});

test("todo inédito sai antes de qualquer repetição", () => {
  postFor(4);
  syncCatalog([book("Novo 1"), book("Novo 2")]);

  expect(postFor(5)).toEqual(["Novo 1", "Novo 2", "B", "C", "A"]);
});
