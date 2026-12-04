import { GUIDES, SCHEDE } from '../../../content/theory';
import { AREAS } from '../../../content/topics';
import { DocSearch } from '../components/DocSearch';
import { DocView } from '../components/DocView';
import { href } from '../router';

function TheoryIndex() {
  return (
    <section class="theory">
      <h1>Teoria</h1>
      <p class="lead">
        Una scheda di sintesi per ogni lezione, con convenzioni d’esame ed errori tipici. Per gli
        esercizi numerici ci sono le <a href={href('guide')}>guide «da zero»</a>; il formulario è
        nel menu in alto.
      </p>
      <DocSearch />
      {AREAS.map((area) => {
        const schede = SCHEDE.filter((s) => s.area === area.id);
        if (schede.length === 0) return null;
        return (
          <section key={area.id} class="doc-group" aria-labelledby={`area-${area.id}`}>
            <h2 id={`area-${area.id}`}>{area.label}</h2>
            <ul class="doc-list">
              {schede.map((s) => (
                <li key={s.id}>
                  <a href={href('teoria', s.id)}>
                    <span class="badge">Lez. {s.lesson}</span> {s.title}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </section>
  );
}

export function Theory(props: { params: string[] }) {
  const [id, anchor = ''] = props.params;
  if (!id) return <TheoryIndex />;
  const i = SCHEDE.findIndex((s) => s.id === id);
  const scheda = SCHEDE[i];
  if (!scheda)
    return (
      <section class="notice" role="alert">
        <h1>Scheda non trovata</h1>
        <p>
          <a href={href('teoria')}>Torna all’indice della teoria</a>
        </p>
      </section>
    );
  const prev = SCHEDE[i - 1];
  const next = SCHEDE[i + 1];
  const guides = GUIDES.filter((g) => g.area === scheda.area);
  return (
    <article class="theory">
      <nav class="breadcrumb small" aria-label="Percorso">
        <a href={href('teoria')}>Teoria</a> › Lez. {scheda.lesson}
      </nav>
      <DocView doc={id} anchor={anchor} tocHref={(a) => href('teoria', id, a)} />
      {guides.length > 0 && (
        <aside class="doc-related" aria-label="Guide collegate">
          <h2>Guide dell’area</h2>
          <ul>
            {guides.map((g) => (
              <li key={g.id}>
                <a href={href('guide', g.id)}>{g.title}</a>
              </li>
            ))}
          </ul>
        </aside>
      )}
      <nav class="doc-pager toolbar" aria-label="Schede vicine">
        {prev && (
          <a class="btn" href={href('teoria', prev.id)}>
            ← Lez. {prev.lesson}
          </a>
        )}
        <span class="spacer" />
        {next && (
          <a class="btn" href={href('teoria', next.id)}>
            Lez. {next.lesson} →
          </a>
        )}
      </nav>
    </article>
  );
}
