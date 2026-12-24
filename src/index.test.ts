import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "livro-do-dia-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

// nenhuma chamada sai da máquina: IA e APIs de livros fora, Telegram controlado pelo teste
const preload = join(dir, "offline.ts");
writeFileSync(
  preload,
  `const now = (fn: () => void) => queueMicrotask(fn);
globalThis.setTimeout = now as unknown as typeof setTimeout;
globalThis.fetch = (async (url: unknown) => {
  if (!String(url).includes("api.telegram.org")) throw new Error("offline");
  return new Response("{}", { status: Number(process.env.TELEGRAM_STATUS) });
}) as unknown as typeof fetch;
`,
);

async function run(args: string[], telegramStatus: number) {
  const proc = Bun.spawn(
    [process.execPath, "--preload", preload, join(import.meta.dir, "index.ts"), ...args],
    {
      cwd: dir,
      env: {
        PATH: process.env.PATH,
        DB_PATH: join(dir, `${crypto.randomUUID()}.db`),
        TELEGRAM_BOT_TOKEN: "teste",
        TELEGRAM_CHAT_IDS: "1",
        TELEGRAM_STATUS: String(telegramStatus),
      },
      stdout: "ignore",
      stderr: "ignore",
    },
  );
  return proc.exited;
}

describe("código de saída", () => {
  test("nenhum chat recebeu o post: sai com 1", async () => {
    expect(await run(["--post"], 403)).toBe(1);
    expect(await run([], 403)).toBe(1);
  });

  test("post entregue: sai com 0", async () => {
    expect(await run(["--post"], 200)).toBe(0);
    expect(await run([], 200)).toBe(0);
  });

  test("preview não depende do Telegram: sai com 0", async () => {
    expect(await run(["--preview"], 403)).toBe(0);
  });
});
