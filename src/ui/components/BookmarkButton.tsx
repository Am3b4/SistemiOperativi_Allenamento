import type { Question } from '../../engine/question';
import { useBookmarks } from '../bookmarks';
import { showToast } from '../toast';

/** Interruttore «Preferito» per un quesito (banca o generato). */
export function BookmarkButton(props: { q: Pick<Question, 'id' | 'kind' | 'lesson'> }) {
  const [list, toggle] = useBookmarks();
  const { id, kind, lesson } = props.q;
  const on = list.some((b) => b.id === id);
  return (
    <button
      type="button"
      class={`btn bookmark${on ? ' on' : ''}`}
      aria-pressed={on}
      title={on ? 'Togli dai preferiti' : 'Aggiungi ai preferiti'}
      onClick={() => {
        toggle({ id, kind, lesson, ts: Date.now() });
        showToast(on ? 'Tolto dai preferiti' : 'Aggiunto ai preferiti');
      }}
    >
      <span aria-hidden="true">{on ? '★ ' : '☆ '}</span>
      Preferito
    </button>
  );
}
