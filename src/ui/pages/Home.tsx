import { useEffect, useState } from 'preact/hooks';
import { href, type RouteId } from '../router';

type SummaryComp = typeof import('../components/HomeSummary').HomeSummary;
let cachedSummary: SummaryComp | null = null;

const CARDS: { route: RouteId; params?: string[]; title: string; text: string }[] = [
  {
    route: 'allenamento',
    title: 'Allenamento',
    text: 'Teoria ed esercizi generati per lezione e tipologia, corretti subito.',
  },
  {
    route: 'allenamento',
    params: ['sprint'],
    title: 'Sprint lampo',
    text: '10 domande veloci sulle tue 3 tipologie più deboli.',
  },
  {
    route: 'simulazione',
    title: 'Simulazione',
    text: '48 domande a 5 opzioni in 50 minuti, +2 / 0 / −1, voto come all’appello.',
  },
  {
    route: 'ripasso',
    title: 'Ripasso',
    text: 'Gli errori tornano dopo 1, 3, 7 e 14 giorni finché non li hai imparati.',
  },
  {
    route: 'teoria',
    title: 'Teoria',
    text: 'Schede sintetiche di riferimento, formule ed esempi svolti.',
  },
  {
    route: 'guide',
    title: 'Guide «da zero»',
    text: 'Procedure passo-passo per ogni famiglia di esercizi, con esempi verificati.',
  },
  {
    route: 'statistiche',
    title: 'Statistiche',
    text: 'Prontezza d’esame, punti deboli, heatmap 120 giorni e backup JSON.',
  },
  {
    route: 'preferiti',
    title: 'Preferiti',
    text: 'Le domande salvate con ☆ da rivedere prima dell’appello.',
  },
];

export function Home() {
  // Riepilogo in un chunk separato: storage e statistiche fuori dal bundle iniziale.
  const [Summary, setSummary] = useState<SummaryComp | null>(() => cachedSummary);
  useEffect(() => {
    if (cachedSummary) return;
    let alive = true;
    void import('../components/HomeSummary')
      .then((m) => {
        cachedSummary = m.HomeSummary;
        if (alive) setSummary(() => m.HomeSummary);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return (
    <>
      <p class="hub-back">
        <a href="https://am3b4.github.io/AllenamentoInformatica/">← Tutte le materie</a>
      </p>
      <h1>Allenamento Sistemi Operativi</h1>
      <p class="lead">
        Preparazione offline allo scritto di Sistemi Operativi: allenamento per lezione, simulazione
        cronometrata, ripasso spaziato e schede di teoria essenziali.
      </p>
      {Summary && <Summary />}
      <ul class="cards">
        {CARDS.map((c) => (
          <li key={c.title}>
            <a class="card" href={href(c.route, ...(c.params ?? []))}>
              <strong>{c.title}</strong>
              <span>{c.text}</span>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}
