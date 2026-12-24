import type { Block } from "@/lib/content-schema";
import { Icon } from "./Icon";

type L = { bad: string; good: string; tip: string };

export function BlockView({ b, l }: { b: Block; l: L }) {
  switch (b.type) {
    case "heading":
      return <h3>{b.text}</h3>;
    case "paragraph":
      return <p>{b.text}</p>;
    case "list":
      return (
        <ul>
          {b.items.map((x, i) => (
            <li key={i}>{x}</li>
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
            <p>{b.text}</p>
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
