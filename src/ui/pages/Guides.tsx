import { kindById } from '../../../content/kinds';
import { GUIDES, guideDocId, guideOfKind, kindAnchor } from '../../../content/theory';
import { AREAS } from '../../../content/topics';
import { DocSearch } from '../components/DocSearch';
import { DocView } from '../components/DocView';
import { href } from '../router';

const trainingHref = (kind: string): string => {
  const k = kindById(kind);
  return k ? href('allenamento', k.lesson, kind) : href('allenamento');
};

function GuidesIndex() {
  return (
    <section class="theory">
      <h1>Guide «da zero»</h1>
      <p class="lead">
        Procedure passo-passo per ogni tipologia di esercizio generato, con un esempio svolto i cui
        numeri sono verificati dagli stessi motori che correggono le domande.
      </p>
      <DocSearch />
      {AREAS.map((area) => {
        const guides = GUIDES.filter((g) => g.area === area.id);
        if (guides.length === 0) return null;
        return (
          <section key={area.id} class="doc-group" aria-labelledby={`garea-${area.id}`}>
            <h2 id={`garea-${area.id}`}>{area.label}</h2>
            <ul class="doc-list">
              {guides.map((g) => (
                <li key={g.id}>
                  <a href={href('guide', g.id)}>
                    <strong>{g.title}</strong>
                  </a>
                  <ul class="kind-links small">
                    {g.kinds.map((k) => (
                      <li key={k}>
                        <a href={href('guide', g.id, kindAnchor(k))}>{kindById(k)?.label ?? k}</a>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </section>
  );
}

export function Guides(props: { params: string[] }) {
  let [id = '', anchor = ''] = props.params;
  // Alias: #/guide/<tipologia> (es. sched.rr) → guida della famiglia, sezione della tipologia.
  const byKind = id.includes('.') ? guideOfKind(id) : undefined;
  if (byKind) {
    anchor = byKind.anchor;
    id = byKind.guide.id;
  }
  if (!id) return <GuidesIndex />;
  const guide = GUIDES.find((g) => g.id === id);
  if (!guide)
    return (
      <section class="notice" role="alert">
        <h1>Guida non trovata</h1>
        <p>
          <a href={href('guide')}>Torna all’elenco delle guide</a>
        </p>
      </section>
    );
  return (
    <article class="theory">
      <nav class="breadcrumb small" aria-label="Percorso">
        <a href={href('guide')}>Guide</a> › {guide.title}
      </nav>
      <DocView doc={guideDocId(id)} anchor={anchor} tocHref={(a) => href('guide', id, a)} />
      <aside class="doc-related" aria-label="Allenamento collegato">
        <h2>Allenati su queste tipologie</h2>
        <ul>
          {guide.kinds.map((k) => (
            <li key={k}>
              <a href={trainingHref(k)}>{kindById(k)?.label ?? k}</a>{' '}
              <span class="muted small">(Lez. {kindById(k)?.lesson})</span>
            </li>
          ))}
        </ul>
      </aside>
    </article>
  );
}
