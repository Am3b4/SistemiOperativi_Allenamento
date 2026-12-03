import { href, type RouteId } from '../router';

const CARDS: { route: RouteId; title: string; text: string }[] = [
  {
    route: 'allenamento',
    title: 'Allenamento',
    text: 'Teoria ed esercizi generati per lezione e tipologia, corretti subito.',
  },
  {
    route: 'simulazione',
    title: 'Simulazione',
    text: '48 domande in 30 minuti, +2 / 0 / −1, voto come all’appello.',
  },
  {
    route: 'teoria',
    title: 'Teoria',
    text: 'Schede sintetiche di riferimento, formule ed esempi svolti.',
  },
];

export function Home() {
  return (
    <>
      <h1>Allenamento Sistemi Operativi</h1>
      <p class="lead">
        Preparazione offline allo scritto di Sistemi Operativi: allenamento per lezione, simulazione
        cronometrata, ripasso spaziato e schede di teoria essenziali.
      </p>
      <ul class="cards">
        {CARDS.map((c) => (
          <li key={c.route}>
            <a class="card" href={href(c.route)}>
              <strong>{c.title}</strong>
              <span>{c.text}</span>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}
