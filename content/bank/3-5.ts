// Banca di teoria, Lez. 3.5: deadlock (Coffman, grafo, prevenzione, evitamento, rilevamento) e bug non-deadlock.

import type { BankItem, Difficulty } from '../../src/engine/question';

type Extra = Pick<BankItem, 'fixedOrder' | 'answerPos'>;

/** Sezione di teoria (content/theory) più pertinente per ogni quesito. */
const REF: Record<number, string> = {
  1: '3-5#deadlock-definizione',
  2: '3-5#coffman',
  3: '3-5#coffman',
  4: '3-5#coffman',
  5: '3-5#coffman',
  6: '3-5#grafo-allocazione',
  7: '3-5#grafo-allocazione',
  8: '3-5#prevenzione-ordinamento',
  9: '3-5#prevenzione-ordinamento',
  10: '3-5#prevenzione-tutto-insieme',
  11: '3-5#prevenzione-trylock',
  12: '3-5#livelock',
  13: '3-5#livelock',
  14: '3-5#prevenzione-senza-lock',
  15: '3-5#evitamento',
  16: '3-5#banchiere',
  17: '3-5#banchiere',
  18: '3-5#banchiere',
  19: '3-5#banchiere',
  20: '3-5#rilevamento',
  21: '3-5#struzzo',
  22: '3-5#struzzo',
  23: '3-5#prevenzione-ordinamento',
  24: '3-5#violazione-atomicita',
  25: '3-5#violazione-atomicita',
  26: '3-5#violazione-ordine',
  27: '3-5#violazione-ordine',
  28: '3-5#bug-concorrenza',
  29: '3-5#violazione-atomicita',
  30: '3-5#banchiere',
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
    id: `b:3.5:${String(n).padStart(3, '0')}`,
    kind: 'dl.teoria',
    difficulty,
    stem,
    answer,
    distractors,
    explanation,
    ...(notes ? { notes } : {}),
    ...extra,
    theoryRef: REF[n],
    sourceRef: 'Lez. 3.5',
  };
}

export const BANK: BankItem[] = [
  q(
    1,
    1,
    'Che cos’è un deadlock?',
    'Una situazione in cui un insieme di thread attende all’infinito risorse detenute da altri thread dello stesso insieme',
    [
      'Una situazione in cui un thread ripete all’infinito la stessa operazione consumando CPU, senza mai bloccarsi su nessuna risorsa',
      'Un errore di memoria che termina il processo con un segnale',
      'Un thread che non viene mai schedulato perché ha priorità troppo bassa',
    ],
    'Nel deadlock nessun thread dell’insieme può proseguire, perché ognuno attende qualcosa che solo un altro thread bloccato può rilasciare.',
    [
      'Così si descrive il livelock o un ciclo infinito.',
      'Nel deadlock il processo non termina: resta bloccato.',
      'Questa è la starvation, che riguarda lo scheduling.',
    ],
  ),
  q(
    2,
    1,
    'Quali sono le quattro condizioni di Coffman per il deadlock?',
    'Mutua esclusione, hold-and-wait, assenza di prelazione, attesa circolare',
    [
      'Mutua esclusione, hold-and-wait, prelazione, attesa circolare',
      'Mutua esclusione, progresso, attesa limitata, attesa circolare',
      'Atomicità, hold-and-wait, assenza di prelazione, ordinamento',
    ],
    'Il deadlock può verificarsi solo se valgono tutte e quattro le condizioni insieme.',
    [
      'Con la prelazione la risorsa potrebbe essere sottratta: non è una condizione necessaria.',
      'Progresso e attesa limitata sono requisiti delle soluzioni alla sezione critica.',
      'Atomicità e ordinamento non sono condizioni di Coffman.',
    ],
  ),
  q(
    3,
    1,
    'Che cosa esprime la condizione di hold-and-wait?',
    'Un thread che detiene almeno una risorsa ne richiede altre e le attende senza rilasciare quelle già prese',
    [
      'Un thread attende che un altro rilasci una risorsa che non detiene nessuno, e nel frattempo non possiede altre risorse',
      'Un thread può essere interrotto in qualsiasi momento mentre detiene una risorsa',
      'Un thread richiede tutte le risorse nello stesso istante e le ottiene o fallisce',
    ],
    'Tenere risorse mentre se ne attendono altre è ciò che permette di costruire catene di attese.',
    [
      'Se nessuno detiene la risorsa, non c’è attesa.',
      'Questo sarebbe il caso con prelazione, che nega la condizione.',
      'Questa è una tecnica che nega l’hold-and-wait.',
    ],
  ),
  q(
    4,
    2,
    'Che cosa significa «assenza di prelazione» (no preemption) tra le condizioni di Coffman?',
    'Una risorsa già assegnata non può essere tolta al thread che la detiene: la rilascia solo lui',
    [
      'Lo scheduler non può togliere la CPU a un thread che detiene un lock',
      'Un thread non può chiedere una risorsa se ne ha già una assegnata',
      'Due thread non possono mai chiedere la stessa risorsa nello stesso momento',
    ],
    'Qui «prelazione» riguarda le risorse, non la CPU: se potessero essere sottratte, si romperebbe il ciclo di attese.',
    [
      'Non si parla di scheduling della CPU.',
      'Questa è la negazione dell’hold-and-wait.',
      'Questo riguarda la mutua esclusione.',
    ],
  ),
  q(
    5,
    2,
    'Un sistema è in deadlock. Che cosa si può concludere sulle condizioni di Coffman?',
    'Tutte e quattro sono verificate in quel momento',
    [
      'È sufficiente che ne valga almeno una',
      'Ne valgono almeno due, a scelta',
      'Vale sempre la mutua esclusione, le altre possono mancare',
    ],
    'Le condizioni sono necessarie: se una manca, il deadlock non può esserci. Per questo la prevenzione ne nega una.',
    [
      'Una sola non basta a bloccare il sistema.',
      'Servono tutte, non due qualsiasi.',
      'Se ne mancasse un’altra, non vi sarebbe deadlock.',
    ],
  ),
  q(
    6,
    2,
    'Nel grafo di allocazione delle risorse, in un sistema dove ogni risorsa ha una sola istanza, che cosa implica un ciclo?',
    'Il deadlock è presente: tutti i thread del ciclo sono bloccati',
    [
      'Il deadlock è possibile ma non certo',
      'Il sistema è in uno stato sicuro',
      'Il ciclo non ha alcun significato: contano solo i nodi senza archi uscenti',
    ],
    'Con istanze singole il ciclo è condizione necessaria e sufficiente: ogni thread attende la risorsa tenuta dal successivo.',
    [
      'È certo, perché non esistono altre istanze a cui ripiegare.',
      'Un ciclo esclude lo stato sicuro nel caso di istanze singole.',
      'È proprio il ciclo a segnalare il deadlock.',
    ],
  ),
  q(
    7,
    3,
    'Nel grafo di allocazione con più istanze per alcune risorse, che cosa significa un ciclo?',
    'È necessario ma non sufficiente: il deadlock è possibile ma non certo',
    [
      'È sufficiente ma non necessario per il deadlock',
      'È necessario e sufficiente, come con istanze singole',
      'Nessuna delle due: l’assenza di cicli non esclude il deadlock',
    ],
    'Con più istanze un thread esterno al ciclo può rilasciarne una e sbloccare il ciclo. Senza cicli, invece, il deadlock è escluso.',
    [
      'Senza ciclo non c’è deadlock: è quindi necessario.',
      'Vale solo con istanze singole.',
      'Senza ciclo non può esserci deadlock.',
    ],
  ),
  q(
    8,
    2,
    'Quale condizione di Coffman nega il metodo dell’ordinamento globale dei lock?',
    'L’attesa circolare',
    ['La mutua esclusione', 'L’hold-and-wait', 'L’assenza di prelazione'],
    'Se tutti acquisiscono i lock seguendo lo stesso ordine, non può formarsi un ciclo di attese.',
    [
      'I lock restano esclusivi.',
      'I thread continuano a tenere un lock mentre ne chiedono un altro.',
      'I lock non vengono sottratti ai thread.',
    ],
  ),
  q(
    9,
    3,
    'Una funzione prende due lock `a` e `b` passati come parametri, e può essere chiamata con qualsiasi coppia in qualsiasi ordine. Come si evita il deadlock con un ordinamento?',
    'Acquisendo sempre prima il lock con indirizzo (o identificativo) più basso, indipendentemente dall’ordine dei parametri',
    [
      'Acquisendo prima il lock del primo parametro, come arriva',
      'Acquisendo i due lock in due thread separati, uno per lock',
      'Rilasciando il primo lock prima di acquisire il secondo, e riacquisendolo subito dopo aver preso il secondo, qualunque sia l’ordine dei parametri',
    ],
    'L’ordine dei parametri varia da chiamata a chiamata: usare un criterio basato sull’oggetto garantisce lo stesso ordine per tutti.',
    [
      'Due chiamate con parametri invertiti possono formare un ciclo.',
      'Non risolve nulla e complica il codice.',
      'Rilasciare il primo lock rompe l’atomicità richiesta dalla sezione critica.',
    ],
  ),
  q(
    10,
    2,
    'Si vuole evitare l’hold-and-wait acquisendo tutti i lock necessari in una sola volta, sotto un lock globale. Qual è lo svantaggio principale?',
    'Occorre conoscere in anticipo tutti i lock e si riduce la concorrenza, perché i lock restano presi più a lungo',
    [
      'Si può formare un’attesa circolare tra thread che usano lock diversi',
      'La mutua esclusione viene meno per i dati condivisi, perché i lock vengono presi tutti insieme da un solo thread incaricato',
      'Il thread non può più rilasciare i lock una volta presi',
    ],
    'Prendere tutto in anticipo evita di attendere con risorse in mano, ma richiede conoscenza a priori e sacrifica parallelismo.',
    [
      'Con l’acquisizione atomica il ciclo non si forma.',
      'I lock restano esclusivi.',
      'Il rilascio resta possibile.',
    ],
  ),
  q(
    11,
    2,
    'A cosa serve `pthread_mutex_trylock` per prevenire il deadlock?',
    'Se il lock è occupato restituisce subito un errore: il thread può rilasciare quelli già presi e riprovare',
    [
      'Se il lock è occupato mette il thread in attesa finché non si libera',
      'Prende il lock con priorità più alta, scavalcando gli altri thread in coda, e lo trattiene finché non termina il lavoro',
      'Sottrae il lock al thread che lo detiene e lo assegna al chiamante',
    ],
    'Non bloccandosi, il thread non attende con risorse in mano: nega di fatto l’hold-and-wait.',
    [
      'Così si comporta lock, non trylock.',
      'Il lock non si può sottrarre al detentore.',
      'Non esiste alcun meccanismo di priorità.',
    ],
  ),
  q(
    12,
    2,
    'Che cos’è il livelock?',
    'Thread che eseguono continuamente senza fare progressi, ad esempio rilasciando e riprovando in sincronia',
    [
      'Thread sospesi per sempre in attesa l’uno dell’altro, senza consumare CPU e senza possibilità di progresso, perché detengono risorse a vicenda',
      'Un solo thread che non ottiene mai la CPU a causa della priorità',
      'Un errore in cui due thread leggono e scrivono la stessa variabile',
    ],
    'Nel livelock i thread non sono bloccati ma il sistema non avanza: si può verificare con trylock e riprova ripetuto.',
    [
      'Questo è il deadlock: nel livelock i thread sono attivi.',
      'È la starvation, non il livelock.',
      'Questa è una corsa critica.',
    ],
  ),
  q(
    13,
    3,
    'Con trylock e rilascio dei lock in caso di fallimento, i thread si ostacolano per sempre. Quale accorgimento riduce il problema?',
    'Inserire un ritardo casuale prima di ritentare, per rompere la sincronia tra i thread',
    [
      'Ritentare subito, senza pause, per non perdere il turno',
      'Usare un lock globale come unico lock del sistema',
      'Aumentare la priorità del thread che ha fallito',
    ],
    'Il ritardo casuale rende improbabile che i thread riprovino sempre nello stesso istante e si blocchino a vicenda.',
    [
      'Ritentare in sincronia perpetua il livelock.',
      'Così si perde parallelismo, e non è la soluzione alla sincronia dei retry.',
      'Le priorità non risolvono la sincronia dei tentativi.',
    ],
  ),
  q(
    14,
    2,
    'In che modo gli approcci wait-free con istruzioni come compare-and-swap prevengono il deadlock?',
    'Evitano di usare lock: senza lock non si può formare nessuna attesa circolare',
    [
      'Acquisiscono i lock in ordine globale tramite l’istruzione atomica',
      'Prelevano il lock al thread che lo detiene tramite l’istruzione atomica',
      'Rilevano il ciclo di attese e terminano un thread',
    ],
    'Aggiornando le strutture con operazioni atomiche non si detengono lock: le condizioni di Coffman non si presentano. In cambio la progettazione è più difficile.',
    [
      'Non c’è alcun ordine di lock da rispettare.',
      'Non esiste lock da sottrarre.',
      'Il rilevamento è una tecnica diversa.',
    ],
  ),
  q(
    15,
    2,
    'Che cosa distingue l’evitamento (avoidance) dalla prevenzione?',
    'L’evitamento decide a runtime se concedere una richiesta, usando informazioni sulle risorse che i thread potranno chiedere',
    [
      'L’evitamento nega staticamente una delle quattro condizioni di Coffman, progettando in anticipo la struttura del sistema e dei suoi lock',
      'L’evitamento lascia che il deadlock avvenga e poi lo risolve',
      'L’evitamento ignora il problema perché è molto raro',
    ],
    'La prevenzione agisce sulla struttura del sistema; l’evitamento esamina ogni richiesta e la nega se porterebbe a uno stato non sicuro.',
    [
      'Questa è la prevenzione.',
      'Questo è il rilevamento con recupero.',
      'Questo è l’algoritmo dello struzzo.',
    ],
  ),
  q(
    16,
    2,
    'Che cosa si intende per stato sicuro nell’algoritmo del Banchiere?',
    'Esiste almeno una sequenza in cui i thread possono terminare tutti, ottenendo le risorse che servono',
    [
      'Nessun thread sta attualmente attendendo una risorsa, e tutte le richieste ricevute finora sono state già soddisfatte',
      'Tutte le risorse sono libere in quel momento',
      'Non esiste nessuna richiesta pendente di alcun thread',
    ],
    'Uno stato è sicuro se esiste un ordine di completamento che soddisfa le necessità massime di ogni thread con le risorse disponibili e quelle rilasciate.',
    [
      'Si può essere sicuri anche con thread in attesa.',
      'Non occorre che tutte le risorse siano libere.',
      'Anche con richieste pendenti lo stato può essere sicuro.',
    ],
  ),
  q(
    17,
    2,
    'Che relazione c’è tra stato non sicuro e deadlock?',
    'Uno stato non sicuro non è ancora un deadlock: lo rende possibile, ma dipende da come i thread chiedono le risorse',
    [
      'Sono la stessa cosa: ogni stato non sicuro è un deadlock, perché qualsiasi sequenza di richieste porta comunque a un ciclo di attese',
      'Lo stato non sicuro garantisce che non ci sarà mai deadlock',
      'Lo stato non sicuro si ha solo dopo che il deadlock è avvenuto',
    ],
    'Il Banchiere è prudente: evita anche stati non sicuri, che potrebbero non sfociare in deadlock, per non rischiare.',
    [
      'Lo stato non sicuro può risolversi senza deadlock.',
      'Al contrario, può portarvi.',
      'Lo stato non sicuro precede il deadlock, non lo segue.',
    ],
  ),
  q(
    18,
    2,
    'Che cosa fa l’algoritmo del Banchiere quando riceve una richiesta di risorse?',
    'La concede solo se lo stato che ne risulta è sicuro; altrimenti il thread attende',
    [
      'La concede sempre se le risorse sono disponibili in quel momento',
      'La rifiuta sempre se ci sono altri thread in attesa',
      'La concede e poi controlla, rilevando il ciclo di attese',
    ],
    'Il Banchiere verifica in anticipo l’esistenza di una sequenza sicura; la disponibilità immediata non è sufficiente.',
    [
      'Dare risorse senza controllo può portare a stati non sicuri.',
      'La presenza di altri in attesa non basta per rifiutare.',
      'Il controllo avviene prima, non dopo.',
    ],
  ),
  q(
    19,
    3,
    'Quali sono limiti pratici del Banchiere?',
    'Richiede di conoscere in anticipo il massimo di risorse che ogni thread chiederà, e si adatta poco a insiemi di thread che cambiano',
    [
      'Non può gestire più di due thread contemporaneamente, perché il costo del controllo cresce troppo con ogni nuova richiesta e lo rende inutilizzabile',
      'Funziona soltanto con risorse a istanza singola',
      'Consente il deadlock quando il sistema è molto carico',
    ],
    'Le necessità massime anticipate sono raramente note nei sistemi reali: per questo il Banchiere è poco usato in pratica.',
    [
      'Non esiste un limite sul numero di thread.',
      'Gestisce anche risorse con più istanze.',
      'Se applicato correttamente non lascia che avvenga deadlock.',
    ],
  ),
  q(
    20,
    2,
    'In cosa consiste l’approccio «rilevamento e recupero»?',
    'Si lascia che il deadlock possa avvenire, lo si cerca periodicamente (ad esempio un ciclo nel grafo) e lo si risolve',
    [
      'Si nega una condizione di Coffman per far sì che non avvenga mai, agendo sulla struttura del codice prima dell’esecuzione',
      'Si nega ogni richiesta che porta a uno stato non sicuro',
      'Si ignora il problema e si riavvia il sistema se non risponde',
    ],
    'Il rilevamento ha un costo e un recupero (terminare un thread, sottrarre risorse, ripartire da un punto di controllo) che è invasivo.',
    [
      'Questa è la prevenzione.',
      'Questo è l’evitamento.',
      'Questo è lo struzzo, a cui il riavvio è lasciato all’utente.',
    ],
  ),
  q(
    21,
    1,
    'Che cos’è l’«algoritmo dello struzzo»?',
    'Ignorare il problema del deadlock, accettando che possa accadere e lasciando all’utente il riavvio',
    [
      'Rilevare il deadlock a intervalli e terminare un processo del ciclo, per poi riprendere l’esecuzione degli altri',
      'Prevenire il deadlock negando l’attesa circolare',
      'Evitare gli stati non sicuri con il Banchiere',
    ],
    'Molti sistemi, per costo e rarità, non adottano nessuna difesa e lasciano il problema al programmatore o all’utente.',
    [
      'Questo è il rilevamento con recupero.',
      'Questa è una tecnica di prevenzione.',
      'Questo è l’evitamento.',
    ],
  ),
  q(
    22,
    2,
    'Perché molti sistemi operativi usano l’algoritmo dello struzzo?',
    'Il deadlock è raro e prevenzione ed evitamento costano troppo in complessità e prestazioni',
    [
      'Perché il deadlock non può accadere con processi in modalità utente',
      'Perché le quattro condizioni di Coffman non valgono mai nei sistemi reali',
      'Perché il Banchiere non ha alcun costo ma è di difficile implementazione',
    ],
    'Si accetta il rischio perché il costo di garanzie più forti supera il beneficio atteso.',
    [
      'I deadlock possono avvenire anche in modalità utente.',
      'Le condizioni possono valere benissimo.',
      'Il Banchiere ha costi e richiede informazioni anticipate.',
    ],
  ),
  q(
    23,
    1,
    `Ogni conto ha un proprio lock. Due thread eseguono, nello stesso momento:

\`\`\`c
trasferisci(&x, &y, 10);   // thread 1
trasferisci(&y, &x, 5);    // thread 2
\`\`\`

dove \`trasferisci(da, a, n)\` prende prima il lock di \`da\` e poi quello di \`a\`. Quale rischio c’è?`,
    'Se ciascun thread prende il lock del proprio conto di partenza prima che l’altro prenda il secondo, si ha deadlock per attesa circolare',
    [
      'Corsa critica sui saldi, perché i due thread accedono agli stessi conti senza alcun ordine ben definito',
      'Livelock: i thread ritentano all’infinito',
      'Nessun rischio, perché ogni conto ha un lock distinto',
    ],
    'L’ordine di acquisizione dipende dai parametri: con direzioni opposte si ottiene un ciclo. Si risolve ordinando i lock (ad esempio per identificativo del conto) a prescindere da chi è origine e destinazione.',
    [
      'I lock proteggono i saldi; il problema è l’ordine, non l’accesso.',
      'Non c’è trylock né ritentativi.',
      'Proprio perché distinti e presi in ordine opposto, si può bloccare.',
    ],
  ),
  q(
    24,
    2,
    'Che cos’è una violazione di atomicità?',
    'Una sequenza di accessi alla memoria che doveva essere indivisibile viene interrotta da un altro thread',
    [
      'Due thread acquisiscono due lock in ordine opposto e si bloccano a vicenda, ciascuno in attesa del lock tenuto dall’altro',
      'Un thread esegue un’operazione prima che un’altra, da cui dipende, sia terminata',
      'Un thread rilascia un lock che non ha mai acquisito',
    ],
    'Esempio tipico è controllare un puntatore e poi usarlo, mentre un altro thread lo azzera nel frattempo.',
    [
      'È un deadlock, non una violazione di atomicità.',
      'Questa è una violazione di ordine.',
      'È un altro errore, non specifico di questa classe.',
    ],
  ),
  q(
    25,
    2,
    'Come si corregge tipicamente una violazione di atomicità?',
    'Racchiudendo la sequenza di accessi in una sezione critica con lo stesso lock',
    [
      'Aggiungendo una variabile di condizione per imporre l’ordine di esecuzione',
      'Acquisendo i lock sempre nello stesso ordine globale',
      'Usando un trylock e riprovando in caso di fallimento',
    ],
    'Il lock rende indivisibile la sequenza, tutti gli accessi devono usarlo.',
    [
      'La CV è la correzione per le violazioni di ordine.',
      'L’ordine dei lock previene il deadlock.',
      'Il trylock non rende indivisibili gli accessi.',
    ],
  ),
  q(
    26,
    2,
    'Che cos’è una violazione di ordine?',
    'Un accesso previsto dopo un altro avviene prima, perché l’ordine desiderato tra i thread non è imposto',
    [
      'Una sequenza di accessi che non è stata protetta da un lock',
      'Un’attesa circolare tra lock acquisiti dai thread, dove ciascun thread attende un lock detenuto dal successivo nel ciclo',
      'Un thread che rilascia i lock in ordine diverso da quello di acquisizione',
    ],
    'Per esempio, un thread usa una struttura che un altro thread non ha ancora inizializzato.',
    [
      'Questa è una violazione di atomicità.',
      'Questo è il deadlock.',
      'Rilasciare in ordine diverso non è un bug di ordine.',
    ],
  ),
  q(
    27,
    2,
    'Come si corregge una violazione di ordine?',
    'Con una variabile di condizione (o un semaforo) che impone al secondo thread di attendere il primo',
    [
      'Con un lock attorno ai singoli accessi, senza altre variabili',
      'Con un ordinamento globale dei lock, in modo che nessun thread attenda con un lock in mano un lock precedente',
      'Con un livello più alto di priorità al thread che deve partire dopo',
    ],
    'Serve segnalazione, non mutua esclusione: il thread che usa il dato attende che l’altro lo dichiari pronto.',
    [
      'Un lock da solo non impone chi va per primo.',
      'Serve a prevenire il deadlock, non a ordinare gli eventi.',
      'Le priorità non offrono alcuna garanzia di ordine.',
    ],
  ),
  q(
    28,
    2,
    'Che cosa emerge dagli studi sui bug di concorrenza citati a lezione?',
    'La maggior parte dei bug non è deadlock: violazioni di atomicità e di ordine sono più frequenti',
    [
      'Quasi tutti i bug di concorrenza sono deadlock',
      'Le violazioni di atomicità sono rare rispetto ai deadlock',
      'I bug di concorrenza sono quasi tutti legati alle priorità di scheduling',
    ],
    'I deadlock sono noti ma sono solo una parte dei bug: i bug non-deadlock costituiscono la maggioranza.',
    ['Sono la minoranza.', 'È il contrario.', 'Le priorità non sono la causa principale.'],
  ),
  q(
    29,
    3,
    `Un thread esegue:

\`\`\`c
if (cache->buf != NULL)
  scrivi(cache->buf, riga);
\`\`\`

Un altro thread, senza usare lo stesso lock, esegue \`free(cache->buf); cache->buf = NULL;\`. Di che bug si tratta?`,
    'Violazione di atomicità: il controllo e la scrittura sul buffer dovevano essere indivisibili',
    [
      'Violazione di ordine: il controllo avviene troppo presto',
      'Deadlock: i due thread attendono il buffer',
      'Livelock: il thread ripete il controllo senza mai scrivere',
    ],
    'Tra il controllo e la scrittura l’altro thread può liberare e azzerare il buffer. Si corregge con lo stesso lock attorno a controllo, scrittura e liberazione.',
    [
      'Non c’è alcun ordine richiesto tra gli eventi.',
      'Non c’è attesa tra thread.',
      'Il thread non ripete nulla.',
    ],
  ),
  q(
    30,
    3,
    'Un sistema è in stato non sicuro secondo il Banchiere. Quale affermazione è corretta?',
    'Il sistema non è necessariamente in deadlock, ma il Banchiere non lo avrebbe permesso',
    [
      'Esiste già un ciclo di attese tra i thread',
      'Almeno una delle quattro condizioni di Coffman è sicuramente falsa',
      'Il Banchiere ha concesso una richiesta che non andava concessa e il deadlock è inevitabile',
    ],
    'Con l’evitamento si resta sempre in stati sicuri; se si è in stato non sicuro (ad esempio per altri motivi), il deadlock è possibile, non certo.',
    [
      'Il ciclo non è implicato.',
      'Non c’è relazione con la falsità di una condizione.',
      'Non è inevitabile: dipende dalle richieste future.',
    ],
  ),
];
