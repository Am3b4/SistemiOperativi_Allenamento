import { href } from '../router';

export function NotFound() {
  return (
    <>
      <h1>Pagina non trovata</h1>
      <p>
        L’indirizzo non corrisponde a nessuna sezione. <a href={href('home')}>Torna alla home</a>.
      </p>
    </>
  );
}
