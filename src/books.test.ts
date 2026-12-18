import { afterEach, describe, expect, test } from "bun:test";
import { coverWorks } from "./books.ts";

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
