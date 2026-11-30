import { FAQ } from "./content";
import { ChevronGlyph } from "./Icons";

/**
 * Questions and answers as an accordion built from <details>, so it works with the keyboard and without
 * scripts. They share one `name`, so opening one closes the others in browsers that support it.
 */
export function Faq({ items = FAQ }: { items?: readonly { q: string; a: string }[] }) {
  return (
    <section id="faq" className="ld-section ld-faq-sec" aria-labelledby="faq-title">
      <div className="ld-wrap ld-faq-in">
        <h2 id="faq-title" className="ld-h2">
          Fair questions.
        </h2>
        <div className="ld-faq">
          {items.map((f, i) => (
            <details key={f.q} name="ld-faq" className="ld-faq-item" open={i === 0}>
              <summary>
                <h3>{f.q}</h3>
                <ChevronGlyph />
              </summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
