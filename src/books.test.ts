import { afterEach, describe, expect, test } from "bun:test";
import { coverWorks, fetchBookMeta } from "./books.ts";

const realFetch = globalThis.fetch;
const headers = (type: string) => ({ headers: { "content-type": type } });

afterEach(() => {
  globalThis.fetch = realFetch;
});

describe("coverWorks", () => {
  test("aceita imagem com mais de 3 KB sem baixar o corpo inteiro", async () => {
    let pulls = 0;
    let cancelled = false;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (++pulls > 100) return controller.close();
        controller.enqueue(new Uint8Array(1000));
      },
      cancel() {
        cancelled = true;
      },
    });
    globalThis.fetch = (async () =>
      new Response(stream, headers("image/jpeg"))) as unknown as typeof fetch;

    expect(await coverWorks("https://capa")).toBe(true);
    expect(cancelled).toBe(true);
    expect(pulls).toBeLessThan(10);
  });

  test("rejeita GIF pequeno de 1px e imagem no limite exato", async () => {
    globalThis.fetch = (async () =>
      new Response(new Uint8Array(43), headers("image/gif"))) as unknown as typeof fetch;
    expect(await coverWorks("https://capa")).toBe(false);

    globalThis.fetch = (async () =>
      new Response(
        new Uint8Array(3000),
        headers("image/jpeg"),
      )) as unknown as typeof fetch;
    expect(await coverWorks("https://capa")).toBe(false);
  });

  test("rejeita resposta não-imagem, erro HTTP e URL vazia", async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls++;
      return new Response("html", headers("text/html"));
    }) as unknown as typeof fetch;
    expect(await coverWorks("https://capa")).toBe(false);

    globalThis.fetch = (async () =>
      new Response(new Uint8Array(5000), {
        status: 500,
        ...headers("image/jpeg"),
      })) as unknown as typeof fetch;
    expect(await coverWorks("https://capa")).toBe(false);

    expect(await coverWorks("")).toBe(false);
    expect(calls).toBe(1);
  });
});

describe("fetchBookMeta", () => {
  const volume = (title: string, authors?: string[], extra = {}) => ({
    volumeInfo: {
      title,
      authors,
      language: "pt",
      description: "d".repeat(200),
      imageLinks: { thumbnail: "http://capa.test/x.jpg?zoom=1" },
      ...extra,
    },
  });
  /** Responde a mesma lista em todas as tentativas de busca. */
  const reply = (...items: unknown[]) => {
    globalThis.fetch = (async () => Response.json({ items })) as unknown as typeof fetch;
  };

  test("não usa outro livro só porque está em português e tem capa", async () => {
    reply(volume("Guia Fictício de Jardinagem", ["Autora Inventada"]));
    expect(await fetchBookMeta("12 Meses para 1 Milhão", "Ryan Daniel Moran")).toBeNull();
  });

  test("não usa livro homônimo de outro autor", async () => {
    reply(volume("Maestria", ["Autora Inventada"]));
    expect(await fetchBookMeta("Maestria", "Robert Greene")).toBeNull();
  });

  test("prefere o livro certo sem capa a um parecido com capa", async () => {
    reply(
      volume("Maestria Culinária", ["Autora Inventada"]),
      volume("Maestria", ["Robert Greene"], { language: "en", imageLinks: undefined }),
    );
    expect((await fetchBookMeta("Maestria", "Robert Greene"))?.authors).toBe(
      "Robert Greene",
    );
  });

  test("aceita edição com título decorado, autor abreviado ou autor ausente", async () => {
    reply(
      volume("Sapiens (Nova edição)", ["Yuval N. Harari"], {
        subtitle: "Uma breve história da humanidade",
      }),
    );
    const wanted = "Sapiens: Uma Breve História da Humanidade";
    expect((await fetchBookMeta(wanted, "Yuval Noah Harari"))?.authors).toBe(
      "Yuval N. Harari",
    );

    reply(volume("Mindset", undefined));
    expect(
      (await fetchBookMeta("Mindset: A Nova Psicologia do Sucesso", "Carol S. Dweck"))
        ?.title,
    ).toBe("Mindset");
  });
});
