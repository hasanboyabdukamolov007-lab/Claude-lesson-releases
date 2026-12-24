import type { Block } from "@/lib/content-schema";
import { Icon } from "./Icon";
import { CodeBlock } from "./Code";

/**
 * Text with inline code: a short run between backticks (`npm i`, `.env`, `stop_reason`) is shown in monospace.
 * Lesson and question text use it for file names, commands and field names inside a sentence.
 */
export function Rich({ text }: { text: string }) {
  if (!text.includes("`")) return <>{text}</>;
  const parts = text.split(/`([^`\n]{1,120})`/);
  return (
    <>
      {parts.map((p, i) => (i % 2 ? <code key={i}>{p}</code> : p))}
    </>
  );
}

/** Labels the blocks need; copy/copied/code are for code panels and fall back to English. */
export type L = { bad: string; good: string; tip: string; copy?: string; copied?: string; code?: string };

export function BlockView({ b, l }: { b: Block; l: L }) {
  switch (b.type) {
    case "heading":
      return <h3><Rich text={b.text} /></h3>;
    case "paragraph":
      return <p><Rich text={b.text} /></p>;
    case "list":
      return (
        <ul>
          {b.items.map((x, i) => (
            <li key={i}><Rich text={x} /></li>
          ))}
        </ul>
      );
    case "compare":
      return (
        <div className="cmp">
          <div className="bad">
            <em>
              <Icon name="x" size={18} />
              {l.bad}
            </em>
            <p>{b.weak}</p>
          </div>
          <div className="good">
            <em>
              <Icon name="check" size={18} />
              {l.good}
            </em>
            <p>{b.strong}</p>
          </div>
        </div>
      );
    case "tip":
      return (
        <div className="tip">
          <span className="tip-ic">
            <Icon name="bulb" />
          </span>
          <div>
            <em>{l.tip}</em>
            <p><Rich text={b.text} /></p>
          </div>
        </div>
      );
    case "diagram":
      return (
        <figure>
          {b.layout === "flow" ? (
            <ol className="frow">
              {b.items.map((it, i) => (
                <li className="fb" key={i}>
                  <span className="fn" aria-hidden="true">
                    {i + 1}
                  </span>
                  <b>{it.title}</b>
                  <span>{it.note}</span>
                </li>
              ))}
            </ol>
          ) : (
            <div className="grid">
              {b.items.map((it, i) => (
                <div className="gb" key={i}>
                  <b>{it.title}</b>
                  <span>{it.note}</span>
                </div>
              ))}
            </div>
          )}
        </figure>
      );
    case "code":
      return <CodeBlock code={b.code} lang={b.lang} file={b.file} caption={b.caption} s={l} />;
    case "video":
      return (
        <figure>
          <video controls preload="metadata" src={b.src} title={b.title}>
            {b.captions && <track kind="captions" src={b.captions} default />}
          </video>
          <figcaption>{b.title}</figcaption>
        </figure>
      );
  }
}

/** Plain text of a block, for narration. */
export function blockText(b: Block): string {
  switch (b.type) {
    case "heading":
    case "paragraph":
    case "tip":
      return b.text;
    case "list":
      return b.items.join(". ");
    case "compare":
      return `${b.weak}. ${b.strong}`;
    case "diagram":
      return b.items.map((i) => `${i.title}: ${i.note}`).join(". ");
    case "video":
      return b.title;
    case "code":
      // Code is read on screen, not aloud: narration names it and its caption.
      return [b.file, b.caption].filter(Boolean).join(". ");
  }
}
