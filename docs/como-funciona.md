# Como o livro-do-dia funciona

Detalhes que não cabem no [README](../README.md).

## O formato do post

`buildPost()` (`src/post.ts`) monta sempre a mesma estrutura:

```text
📚 *Livro do Dia* — <data no fuso America/Sao_Paulo>
*<título>*
✍️ <autores>
_<categoria> • <ano> • <páginas> • <editora>_

💥 <frase de impacto>

📖 *Sinopse*
<2 a 3 frases>

🧠 *O que você leva do livro*
• <4 a 6 aprendizados>

💡 *Curiosidades*
• <2 a 4 curiosidades sobre o texto do livro>

❝ _<frase ou ideia-chave>_ ❞

🎯 *Para quem é:* <uma frase>

🛒 [Comprar na Amazon](<busca por título + autor>)
📄 [Buscar versão PDF](<a mesma busca, com "PDF">)
```

Seção sem conteúdo não aparece. O Telegram limita a legenda a 1.024 caracteres: se o texto inteiro couber, ele é a legenda; se não, a foto leva o cabeçalho e o resto vai numa segunda mensagem (`layoutPost()`, `src/deliver.ts`).

## O rodízio

O SQLite tem uma tabela `books`:

| Coluna | Papel |
|---|---|
| `slug` | `título-autor` normalizado, chave primária |
| `title`, `author`, `category` | dados do catálogo, atualizados a cada início |
| `posted_at` | data da última publicação; decide a vez |
| `rounds` | quantas vezes saiu; decide qual edição fica no `--prune` |
| `work_key` | identidade da obra na Open Library |

`nextBook()` escolhe um livro inédito. Quando não há, escolhe o que está há mais tempo sem aparecer e desempata pelo `slug`. Um livro novo sai uma vez e vai para o fim da fila.

`syncCatalog()` roda a cada início: insere os livros que faltam e atualiza título, autor e categoria, sem mexer no histórico.

## A descoberta de livros

`discover()` (`src/discover.ts`) roda antes do post e acrescenta no máximo 5 livros por execução:

1. **Sugestão da IA.** O modelo recebe os últimos 40 títulos e sugere 8 diferentes, em linhas `Título | Autor | Categoria`. Modelos pequenos erram JSON e acertam esse formato.
2. **Busca por assunto.** Se a cota não fechar, o bot consulta o Google Books e, quando ele limita, a Open Library. Uma segunda chamada de IA descarta ficção, infantil e biografia sem lição prática e ajusta o título para a edição brasileira.

Nada entra sem confirmação numa das duas APIs.

*Atomic Habits* e *Hábitos Atômicos* têm a mesma chave de obra na Open Library (`/works/OL…W`), então não entram duas vezes. Livros antigos sem chave são resolvidos aos poucos: 12 por `discover`, 200 por `--prune`.

## Quando algo falha

| Falha | O que acontece |
|---|---|
| IA devolve JSON quebrado | Pede de novo uma vez |
| IA fora ou sem chave | Post com a sinopse da editora (até 600 caracteres); nenhum livro novo entra |
| Google Books com limite (429) | Usa a Open Library, com uma repetição após 2 s |
| Capa ausente, quebrada ou com menos de 3.000 bytes | Post só em texto. A Open Library devolve um GIF de 1 pixel quando não tem a capa. |
| Telegram recusa a formatação | Reenvia o mesmo trecho em texto puro |
| Telegram recusa a foto | Manda o post completo em texto |
| Um dos chats falha | Os outros recebem normalmente e o livro conta como publicado |
| Nenhum chat recebe | O livro continua na fila e a execução única sai com código 1 |
| Sem token ou sem chat | O post é impresso no terminal, mas **o livro conta como publicado**. Para testar, use `preview`. |

A descoberta e o post são independentes: se a primeira falha, o erro vai para o log e o post sai.
