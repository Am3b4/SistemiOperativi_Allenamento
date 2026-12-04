// Banca di teoria, Lez. 3.4: semafori, produttore/consumatore, lettori/scrittori, filosofi, zemaphore.

import type { BankItem, Difficulty } from '../../src/engine/question';

type Extra = Pick<BankItem, 'fixedOrder' | 'answerPos'>;

/** Sezione di teoria (content/theory) più pertinente per ogni quesito. */
const REF: Record<number, string> = {
  1: '3-4#semaforo-definizione',
  2: '3-4#semaforo-definizione',
  3: '3-4#semaforo-definizione',
  4: '3-4#posix-vs-dijkstra',
  5: '3-4#semafori-binari',
  6: '3-4#semaforo-ordinamento',
  7: '3-4#semafori-contatori',
  8: '3-4#semafori-contatori',
  9: '3-4#produttore-consumatore',
  10: '3-4#ordine-delle-wait',
  11: '3-4#produttore-consumatore',
  12: '3-4#produttore-consumatore',
  13: '3-4#lettori-scrittori',
  14: '3-4#lettori-scrittori',
  15: '3-4#filosofi',
  16: '3-4#filosofi',
  17: '3-4#implementazione',
  18: '3-4#implementazione',
  19: '3-4#implementazione',
  20: '3-4#semafori-contatori',
  21: '3-4#semafori-vs-cv',
  22: '3-4#semafori-vs-cv',
  23: '3-4#invarianti',
  24: '3-4#invarianti',
  25: '3-4#semafori-binari',
  26: '3-4#semafori-binari',
  27: '3-4#semafori-binari',
  28: '3-4#posix-vs-dijkstra',
  29: '3-4#semaforo-ordinamento',
  30: '3-4#filosofi',
};

function q(
  n: number,
  difficulty: Difficulty,
  stem: string,
  answer: string,
  distractors: BankItem['distractors'],
  explanation: string,
  notes?: BankItem['notes'],
  extra: Extra = {},
): BankItem {
  return {
    id: `b:3.4:${String(n).padStart(3, '0')}`,
    kind: 'sem.teoria',
    difficulty,
    stem,
    answer,
    distractors,
    explanation,
    ...(notes ? { notes } : {}),
    ...extra,
    theoryRef: REF[n],
    sourceRef: 'Lez. 3.4',
  };
}

export const BANK: BankItem[] = [
  q(
    1,
    1,
    'Che cos’è un semaforo?',
    'Un intero gestito da due operazioni atomiche, wait e post, usabile sia come lock sia per l’ordinamento',
    [
      'Un lock speciale che può essere acquisito solo da un thread alla volta, senza contatore, e che si rilascia con un’operazione di unlock',
      'Una variabile di condizione dotata di coda e di un predicato interno',
      'Un’istruzione hardware che rende atomici gli accessi alla memoria condivisa',
    ],
    'Il semaforo ha un valore intero e due operazioni: con valori iniziali diversi serve da mutex, da segnalazione tra thread o da contatore di risorse.',
    [
      'Il valore può essere maggiore di 1: non è soltanto un lock.',
      'La CV non ha un valore: il predicato sta nel codice del programmatore.',
      'Il semaforo è una primitiva di sincronizzazione, non un’istruzione hardware.',
    ],
  ),
  q(
    2,
    1,
    'Che cosa fa `sem_wait(&s)` nella semantica POSIX vista a lezione?',
    'Attende finché il valore è zero, poi lo decrementa e prosegue',
    [
      'Decrementa subito il valore e, se è negativo, sospende il chiamante',
      'Incrementa il valore e sveglia un thread in attesa',
      'Azzera il valore e sveglia tutti i thread in attesa',
    ],
    'Nella semantica POSIX la wait dorme finché S vale 0; quando S > 0 lo decrementa. Il valore non diventa mai negativo.',
    [
      'Così funziona il modello storico di Dijkstra, non quello usato come riferimento.',
      'Questa è la post.',
      'Nessuna delle due operazioni azzera il valore.',
    ],
  ),
  q(
    3,
    1,
    'Che cosa fa `sem_post(&s)`?',
    'Incrementa il valore e, se c’è un thread in attesa, ne risveglia uno che ricontrolla il valore',
    [
      'Decrementa il valore e blocca il chiamante se è zero',
      'Risveglia sempre tutti i thread in attesa e riporta il valore a zero',
      'Incrementa il valore solo se nessun thread è in attesa',
    ],
    'La post non si blocca mai: incrementa e sveglia, se ce n’è, un thread dormiente (non necessariamente il primo arrivato), che rifà il test sul valore.',
    [
      'Questa è la wait.',
      'Ne viene svegliato uno solo, e il valore non viene azzerato.',
      'L’incremento avviene sempre.',
    ],
  ),
  q(
    4,
    2,
    'Qual è la differenza tra la semantica POSIX e il modello storico di Dijkstra per la wait?',
    'In POSIX il valore non è mai negativo; nel modello di Dijkstra si decrementa prima e un valore negativo conta i thread sospesi',
    [
      'In POSIX si decrementa prima e si dorme se il valore è negativo; Dijkstra aspetta che sia positivo',
      'Nei due modelli il valore può essere negativo, ma solo in POSIX conta i thread sospesi',
      'Sono equivalenti nel valore osservabile, e differiscono solo per il tipo di intero usato',
    ],
    'Il comportamento dei thread (chi passa, chi dorme) è lo stesso nei due modelli; cambia solo cosa rappresenta il valore. Come riferimento si usa POSIX.',
    [
      'I ruoli dei due modelli sono scambiati.',
      'In POSIX non è mai negativo.',
      'Il valore osservabile è proprio ciò che li distingue.',
    ],
  ),
  q(
    5,
    1,
    'Quale valore iniziale rende un semaforo utilizzabile come lock (mutua esclusione)?',
    '1',
    ['0', '2', 'Il numero di thread del programma'],
    'Con valore 1 il primo wait passa (valore 0) e i successivi si bloccano finché chi è dentro non fa la post.',
    [
      'Con 0 nessuno potrebbe mai entrare.',
      'Con 2 entrerebbero due thread insieme.',
      'Con N entrerebbero N thread contemporaneamente.',
    ],
  ),
  q(
    6,
    2,
    'Un thread padre deve attendere che il figlio abbia finito un lavoro, usando un semaforo. Quale valore iniziale e quali operazioni vanno usati?',
    'Valore 0; il figlio fa post alla fine, il padre fa wait quando deve attendere',
    [
      'Valore 1; il figlio fa wait alla fine, il padre fa post prima di creare il figlio',
      'Valore 0; il padre fa post quando vuole attendere, il figlio fa wait all’inizio',
      'Valore 1; entrambi fanno wait all’inizio e post alla fine',
    ],
    'Per l’ordinamento il semaforo parte da 0: la wait del padre blocca finché il figlio non esegue la post, a prescindere da chi arriva prima.',
    [
      'Con valore 1 il padre non si bloccherebbe affatto.',
      'I ruoli sono invertiti: il padre non aspetterebbe nulla.',
      'Questo è lo schema del mutex, non dell’ordinamento.',
    ],
  ),
  q(
    7,
    2,
    'Un semaforo è inizializzato a N > 1. Che cosa garantisce rispetto ai thread che eseguono wait… post?',
    'Al più N thread possono trovarsi contemporaneamente nella regione protetta',
    [
      'Esattamente N thread entrano insieme e gli altri non entreranno mai',
      'I thread entrano uno alla volta, come con un mutex, ma in ordine casuale',
      'Nessuna garanzia, perché il valore iniziale serve solo da suggerimento',
    ],
    'Il valore iniziale è il numero di accessi simultanei consentiti: N = 1 dà la mutua esclusione, N > 1 un limite di concorrenza.',
    [
      'Gli altri entrano appena uno dei primi N esegue la post.',
      'Con N > 1 più thread sono dentro nello stesso momento.',
      'Il valore iniziale determina il comportamento in modo preciso.',
    ],
  ),
  q(
    8,
    2,
    'Un semaforo parte da 3. Quattro thread fanno ciascuno una wait; poi un quinto thread fa una post (semantica POSIX). Quanti thread restano addormentati e quanto vale il semaforo alla fine?',
    'Nessuno dorme: il quarto thread, addormentato dopo le tre wait riuscite, viene svegliato e passa; valore 0',
    [
      'Un thread dorme ancora e il valore è 0',
      'Nessuno dorme e il valore finale è 1',
      'Un thread dorme ancora e il valore finale è −1',
    ],
    'Le prime tre wait portano il valore a 0; la quarta dorme. La post incrementa a 1 e sveglia il dormiente, che ricontrolla, trova 1, decrementa e prosegue: il valore torna a 0.',
    [
      'La post sveglia l’unico dormiente, quindi nessuno resta fermo.',
      'Il thread svegliato decrementa il valore: non resta a 1.',
      'In POSIX il valore non diventa negativo.',
    ],
  ),
  q(
    9,
    2,
    'Nel produttore/consumatore con buffer di MAX posizioni e semafori empty, full e mutex, quali sono i valori iniziali corretti?',
    'empty = MAX, full = 0, mutex = 1',
    [
      'empty = 0, full = MAX, mutex = 1',
      'empty = MAX, full = MAX, mutex = 0',
      'empty = 1, full = 1, mutex = 1',
    ],
    'All’inizio il buffer è vuoto: ci sono MAX posti liberi (empty), nessun elemento pieno (full) e il mutex è libero.',
    [
      'Invertiti: il buffer risulterebbe già pieno.',
      'Con mutex = 0 nessuno potrebbe accedere al buffer.',
      'Non descrive un buffer vuoto di MAX posizioni.',
    ],
  ),
  q(
    10,
    3,
    `Una sala studio ha K posti, gestiti dal semaforo \`posti\` (iniziale K), e un registro presenze protetto dal semaforo \`reg\` (iniziale 1). Uno studente entra così:

\`\`\`c
sem_wait(&reg);
sem_wait(&posti);
segna_ingresso();
sem_post(&reg);
\`\`\`

Quale problema ha questo ordine delle wait?`,
    'A sala piena lo studente dorme tenendo il registro, e chi esce non riesce a registrare l’uscita: deadlock',
    [
      'Nessuno: l’ordine delle wait è indifferente per la correttezza, purché ogni studente rilasci prima o poi un posto',
      'Due studenti potrebbero occupare lo stesso posto, perché il registro è preso troppo presto',
      'I posti non verrebbero mai restituiti, perché manca una post su `reg` all’uscita',
    ],
    'Il semaforo dei posti va atteso prima di prendere il registro: altrimenti, a sala piena, chi dorme tiene il registro e chi vuole uscire (e liberare un posto) lo attende invano.',
    [
      'L’ordine conta: qui produce un deadlock.',
      'Prendere il registro presto rende l’accesso più esclusivo, non meno.',
      'Il problema è l’ordine delle wait, non l’uscita.',
    ],
  ),
  q(
    11,
    2,
    'Nel produttore/consumatore con semafori, a che cosa serve il semaforo full?',
    'Conta gli elementi presenti nel buffer e blocca il consumatore quando è vuoto',
    [
      'Blocca il produttore quando il buffer è vuoto',
      'Garantisce la mutua esclusione sulle operazioni put e get tra produttori e consumatori nel buffer condiviso',
      'Conta i consumatori attualmente attivi nel sistema',
    ],
    'Il consumatore fa wait su full prima di prelevare; il produttore fa post su full dopo aver inserito.',
    [
      'È empty che blocca il produttore, e quando è pieno.',
      'La mutua esclusione è compito del semaforo mutex.',
      'Non conta i thread ma gli elementi.',
    ],
  ),
  q(
    12,
    2,
    'Con più produttori e più consumatori, perché oltre a empty e full serve anche un mutex?',
    'Perché put e get modificano il buffer e le operazioni di thread diversi non devono sovrapporsi',
    [
      'Perché empty e full non possono assumere valori maggiori di 1',
      'Perché senza mutex i thread non potrebbero mai bloccarsi e il buffer non verrebbe mai segnalato come pieno o vuoto',
      'Perché il mutex velocizza la ricerca di una posizione libera',
    ],
    'I semafori contatore regolano quanti posti/elementi ci sono, non l’accesso esclusivo alle strutture: due put concorrenti potrebbero sovrascriversi.',
    [
      'Possono valere fino a MAX, ed è proprio il loro scopo.',
      'Il blocco su empty e full avviene comunque.',
      'Il mutex non ha effetti sulle prestazioni di ricerca.',
    ],
  ),
  q(
    13,
    2,
    'Nella soluzione base di lettori/scrittori con semafori, che cosa fa il primo lettore che entra?',
    'Acquisisce il semaforo di scrittura, escludendo gli scrittori finché non esce l’ultimo lettore',
    [
      'Acquisisce il semaforo di scrittura e lo rilascia subito, per far entrare altri lettori',
      'Attende che tutti gli altri lettori abbiano terminato',
      'Rilascia il semaforo di scrittura, per farsi superare dagli scrittori in attesa',
    ],
    'Il primo lettore blocca gli scrittori; l’ultimo che esce rilascia il semaforo. I lettori intermedi non lo toccano.',
    [
      'Così gli scrittori entrerebbero mentre si legge.',
      'I lettori non si attendono: possono leggere insieme.',
      'Gli scrittori non devono sorpassare i lettori in corso.',
    ],
  ),
  q(
    14,
    2,
    'Qual è il difetto principale della soluzione base di lettori/scrittori con semafori?',
    'Gli scrittori possono subire starvation se arrivano di continuo nuovi lettori',
    [
      'Due lettori non possono leggere in contemporanea',
      'I lettori possono subire starvation perché gli scrittori hanno sempre la precedenza',
      'Può verificarsi una corsa critica fra due scrittori sul dato condiviso',
    ],
    'Finché almeno un lettore è dentro, lo scrittore resta bloccato; un flusso continuo di lettori può rimandarlo all’infinito.',
    [
      'La concorrenza tra lettori è proprio lo scopo dello schema.',
      'Il difetto è sul versante opposto: sono i lettori ad avere la precedenza.',
      'Gli scrittori sono mutuamente esclusi dal semaforo di scrittura.',
    ],
  ),
  q(
    15,
    2,
    'Nel problema dei filosofi a cena, ogni filosofo prende prima la forchetta di sinistra e poi quella di destra. Quale scenario è possibile?',
    'Tutti prendono la forchetta di sinistra e aspettano per sempre quella di destra: deadlock',
    [
      'Due filosofi vicini mangiano insieme con la stessa forchetta',
      'Un filosofo non riesce mai a prendere nessuna forchetta, ma gli altri procedono',
      'Il sistema va in livelock perché i filosofi rilasciano continuamente le forchette',
    ],
    'Con comportamento simmetrico si forma un’attesa circolare: ognuno tiene una risorsa e attende quella del vicino.',
    [
      'Con semafori la forchetta è esclusiva: non si condivide.',
      'Qui si descrive una starvation, non l’attesa circolare.',
      'Nessuno rilascia: è un’attesa, non un ciclo di rilasci e ritentativi.',
    ],
  ),
  q(
    16,
    2,
    'Come si risolve il deadlock dei filosofi a cena senza aggiungere altri semafori globali?',
    'Un filosofo prende le forchette nell’ordine inverso, spezzando la simmetria ed evitando l’attesa circolare',
    [
      'Si fa dormire ogni filosofo un tempo casuale dopo la prima forchetta e poi si fa riprovare con le stesse regole di prima',
      'Si aumenta il numero di filosofi in modo che ci siano più forchette',
      'Si fa in modo che tutti i filosofi prendano per prima la forchetta di destra',
    ],
    'Se almeno un filosofo prende prima la destra, il ciclo di attese non può chiudersi: è un ordinamento sulle risorse.',
    [
      'Il ritardo non elimina la possibilità del ciclo.',
      'Aumentare i filosofi non cambia la struttura del problema.',
      'Se tutti fanno lo stesso, la simmetria resta e il deadlock anche.',
    ],
  ),
  q(
    17,
    3,
    'Un semaforo è costruito con un lock, una variabile di condizione e un intero. Nella sua wait, dove si decrementa l’intero e perché?',
    'Dopo l’attesa, quando il valore è maggiore di zero e sotto lock: così il valore non scende mai sotto zero',
    [
      'Prima dell’attesa, così il valore negativo indica quanti thread dormono',
      'Fuori dal lock, per non rallentare gli altri thread che fanno post',
      'Dentro la post, perché è lei a decidere quanti thread possono passare',
    ],
    'La wait dorme sulla CV finché il valore è zero (con un while, perché il risveglio non garantisce la condizione) e solo poi decrementa, sempre sotto lock: test e decremento sono atomici e S ≥ 0.',
    [
      'Questo è il modello storico di Dijkstra, non quello POSIX.',
      'Senza lock test e decremento potrebbero sovrapporsi tra thread.',
      'La post incrementa e segnala; il decremento spetta alla wait.',
    ],
  ),
  q(
    18,
    3,
    'Nell’implementazione con lock e CV, perché la wait controlla il valore con un `while` e non con un `if`?',
    'Perché dopo il risveglio un altro thread può aver già consumato il valore: la condizione va ricontrollata',
    [
      'Perché la CV non garantisce di svegliare mai il thread, quindi si ritenta in loop, anche se nessun altro thread ha toccato il valore',
      'Perché il ciclo permette di ottenere l’attesa attiva, più efficiente del sonno',
      'Perché l’if non compila nelle funzioni che usano pthread_cond_wait',
    ],
    'Il segnale è solo un suggerimento: tra la signal e il rientro del thread un altro può avere decrementato. Il while ripete il test.',
    [
      'Il problema non è la perdita del risveglio, ma la condizione cambiata.',
      'Il thread resta comunque in sleep nella cond_wait, non in busy waiting.',
      'L’if compila: è semanticamente scorretto.',
    ],
  ),
  q(
    19,
    2,
    'Che cosa fa la post nell’implementazione con lock e CV?',
    'Con il lock acquisito incrementa il valore e segnala la variabile di condizione',
    [
      'Segnala la CV e solo dopo, senza lock, incrementa il valore',
      'Incrementa il valore e attende finché un thread non lo decrementa',
      'Azzera il valore e usa un broadcast per risvegliare tutti i thread in attesa sul semaforo, senza lock',
    ],
    'Modifica del valore e signal avvengono sotto lock: il valore è la variabile condivisa che la CV protegge.',
    [
      'Modificare il valore fuori dal lock sarebbe una corsa critica.',
      'La post non attende nessuno.',
      'Il valore non viene azzerato: viene incrementato di uno.',
    ],
  ),
  q(
    20,
    2,
    'Un programma limita il numero di thread che possono usare in parallelo una regione molto costosa in memoria. Quale uso dei semafori è adatto?',
    'Un semaforo inizializzato al massimo numero di thread ammessi, con wait all’ingresso e post all’uscita',
    [
      'Un semaforo inizializzato a 1, con un solo thread alla volta per forza, qualunque sia il numero di risorse disponibili',
      'Un semaforo inizializzato a 0, così i thread entrano in ordine di arrivo',
      'Nessun semaforo: bisogna usare una CV senza lock',
    ],
    'Questa tecnica, detta throttling, usa il semaforo come contatore di permessi.',
    [
      'Con 1 si ottiene la mutua esclusione, più restrittiva del necessario.',
      'Con 0 nessuno potrebbe entrare finché qualcuno non fa una post.',
      'Una CV senza lock non è utilizzabile correttamente.',
    ],
  ),
  q(
    21,
    2,
    'Che differenza c’è fra `sem_post` e `cond_signal` quando nessun thread è in attesa?',
    'La post lascia traccia nel valore del semaforo; il signal viene perso',
    [
      'Entrambe vengono perse, perché nessuno le ascolta',
      'Entrambe restano memorizzate finché un thread non le consuma',
      'Il signal viene ricordato dalla CV, la post invece va persa',
    ],
    'Il semaforo ha uno stato (il contatore), la CV no: il segnale senza waiter non ha effetto, per questo servono predicato e lock.',
    [
      'La post incrementa il valore, quindi non è persa.',
      'La CV non memorizza nulla.',
      'È il contrario.',
    ],
  ),
  q(
    22,
    3,
    'Che cosa si può dire sulla relazione tra semafori, lock e variabili di condizione?',
    'Con i semafori si possono realizzare sia lock sia segnalazione, e viceversa con lock più CV si costruisce un semaforo',
    [
      'I semafori non possono sostituire una CV, perché non fanno attendere un thread, e i lock non si possono costruire con le CV',
      'Le CV sono più potenti dei semafori e questi non si possono costruire con lock e CV',
      'I lock non si possono costruire con i semafori, perché non sono atomici',
    ],
    'Le tre primitive hanno potere espressivo equivalente: la scelta dipende dalla comodità. Il semaforo è utile quando si conta qualcosa.',
    [
      'La wait sospende il thread quando il valore va sotto zero.',
      'Il semaforo con lock e CV è proprio la costruzione vista a lezione.',
      'Un semaforo a 1 è un lock a tutti gli effetti.',
    ],
  ),
  q(
    23,
    2,
    'Perché `sem_wait` e `sem_post` devono essere operazioni atomiche?',
    'Perché sono letture-modifiche del contatore condiviso: interleaving potrebbero perdere aggiornamenti e rompere l’invariante',
    [
      'Perché altrimenti il compilatore le eliminerebbe come codice inutile, dato che non producono nessun risultato visibile al programma',
      'Perché devono completarsi nello stesso quanto di tempo dello scheduler',
      'Perché sono implementate soltanto in hardware dai processori moderni',
    ],
    'Se due thread decrementassero il valore in modo non atomico potrebbero sovrapporsi, ammettendo più thread del consentito.',
    [
      'Il compilatore non c’entra.',
      'L’atomicità non richiede un solo quanto: solo assenza di interleaving visibili.',
      'Si implementano con lock o istruzioni hardware nel kernel/libreria.',
    ],
  ),
  q(
    24,
    2,
    'Quale invariante vale per il valore di un semaforo POSIX?',
    'Non è mai negativo: vale valore iniziale + post eseguite − wait completate',
    [
      'Può essere negativo: vale valore iniziale − wait eseguite + post eseguite',
      'Vale sempre il numero di post eseguite, indipendentemente dal valore iniziale',
      'Vale sempre il numero di thread attualmente in sezione critica',
    ],
    'Sono le wait completate (non quelle che dormono) a decrementare, e le post a incrementare; S ≥ 0 in ogni istante.',
    [
      'Conta anche le wait ancora sospese, che in POSIX non hanno decrementato.',
      'Il valore iniziale contribuisce sempre.',
      'Il valore non conta i thread in sezione critica.',
    ],
  ),
  q(
    25,
    3,
    `Un mutex è realizzato così, con \`sem_t m\` inizializzato a 1. Una funzione ha un percorso di errore:

\`\`\`c
sem_wait(&m);
if (errore) return -1;
modifica();
sem_post(&m);
\`\`\`

Che cosa accade dopo un return anticipato?`,
    'Il semaforo resta a 0: tutti gli altri thread che faranno wait si bloccheranno per sempre',
    [
      'Il semaforo viene rilasciato automaticamente all’uscita della funzione',
      'Il valore passa a 1 da solo e il kernel sveglia i thread in attesa',
      'Nulla: la wait successiva ripristina il valore a 1 prima di bloccarsi, poiché il semaforo ricorda chi l’aveva acquisito',
    ],
    'I semafori non hanno proprietario né rilascio automatico: la post mancante lascia il valore a 0 e blocca definitivamente chi arriva dopo.',
    [
      'Non esiste rilascio automatico.',
      'Il kernel non sveglia nessuno senza una post.',
      'La wait non ripristina nulla: decrementa soltanto.',
    ],
  ),
  q(
    26,
    3,
    'Un thread esegue per errore due `sem_post` consecutive su un mutex-semaforo inizializzato a 1, mentre nessuno lo detiene. Che conseguenza ha?',
    'Il valore sale a 3 e fino a tre thread potranno entrare insieme: la mutua esclusione è rotta',
    [
      'Il valore resta a 1, perché la post oltre il valore iniziale viene ignorata',
      'Il valore sale a 3 ma entra comunque un solo thread alla volta',
      'Il programma si blocca subito, perché la seconda post non ha nessuno da svegliare',
    ],
    'Le post incrementano senza limite: il semaforo non ricorda che dovrebbe valere al massimo 1. Con valore 3 passano tre wait senza bloccarsi.',
    [
      'Non è previsto alcun tetto.',
      'Il valore fissa il numero di accessi simultanei.',
      'La post non si blocca mai.',
    ],
  ),
  q(
    27,
    3,
    'Un semaforo destinato al lock è inizializzato per errore a 0. Che cosa succede?',
    'Ogni thread che fa wait dorme: nessuno entra finché qualcuno non esegue una post',
    [
      'Entra un solo thread, come previsto per il lock',
      'Entrano tutti i thread insieme, perché il valore è zero',
      'Il comportamento è indefinito, perché il valore 0 non è ammesso dallo standard per un semaforo senza thread',
    ],
    'Con valore 0 la wait trova S = 0 e dorme: è la configurazione che si usa per l’ordinamento, non per il lock.',
    [
      'Con 1 entrerebbe uno, con 0 nessuno.',
      'La wait dorme perché il valore è zero.',
      '0 è un valore ben definito e ammesso.',
    ],
  ),
  q(
    28,
    3,
    'Nel modello storico di Dijkstra (decremento prima, poi eventuale attesa) un semaforo vale −2. Che cosa significa?',
    'Due thread sono sospesi in attesa di una post',
    [
      'Due post sono state eseguite senza nessuna wait corrispondente',
      'Due thread si trovano nella sezione critica',
      'Il semaforo è in errore e deve essere reinizializzato',
    ],
    'In quel modello il modulo del valore negativo è il numero di thread sospesi; in POSIX la stessa situazione si ha con valore 0 e due thread che dormono.',
    [
      'Le post in eccesso fanno salire il valore, non lo rendono negativo.',
      'I thread in sezione critica non sono i sospesi.',
      'Un valore negativo è normale in quel modello.',
    ],
  ),
  q(
    29,
    2,
    'Con un semaforo a valore iniziale 0 e un thread che fa `sem_post` prima che un altro faccia `sem_wait`, che cosa succede?',
    'La post porta il valore a 1 e la wait successiva passa senza bloccarsi',
    [
      'La post va persa e la wait successiva si blocca',
      'La post fallisce, perché non c’è nessuno da svegliare',
      'La wait successiva passa ma lascia il valore a 1',
    ],
    'Il valore memorizza l’evento: l’ordine di arrivo non conta. La wait lo trova a 1, lo riporta a 0 e prosegue.',
    [
      'È la CV a perdere i segnali, non il semaforo.',
      'La post non fallisce mai.',
      'La wait decrementa: il valore torna a 0.',
    ],
  ),
  q(
    30,
    3,
    'Nel problema dei filosofi a cena si propone di ammettere al tavolo al più N−1 filosofi (su N) con un semaforo. Perché evita il deadlock?',
    'Almeno un filosofo ha sempre due forchette libere a disposizione, perciò il ciclo di attese non si può chiudere',
    [
      'Perché i filosofi non ammessi mangiano al posto degli altri, usando le forchette lasciate libere dai filosofi seduti al tavolo',
      'Perché il semaforo rende atomico il prelievo di entrambe le forchette',
      'Perché le forchette diventano risorse condivise e non più esclusive',
    ],
    'Con N−1 commensali e N forchette, almeno uno riesce a prendere la seconda forchetta, mangia e le rilascia: si rompe la condizione di attesa circolare.',
    [
      'I non ammessi aspettano soltanto.',
      'Il semaforo conta i commensali, non rende atomico il prelievo.',
      'Le forchette restano esclusive.',
    ],
  ),
];
