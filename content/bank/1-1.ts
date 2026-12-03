// Banca di teoria, Lez. 1.1: architettura, ciclo fetch-decode-execute, gerarchia di memoria.

import type { BankItem, Difficulty } from '../../src/engine/question';
import type { KindId } from '../kinds';

type Row = [
  Difficulty,
  string,
  string,
  [string, string, string],
  string,
  [string?, string?, string?]?,
  Partial<BankItem>?,
];

const K: KindId = 'arch.teoria';

const ROWS: Row[] = [
  [
    1,
    "Quale caratteristica distingue l'architettura di von Neumann?",
    'Istruzioni e dati sono conservati nella stessa memoria',
    [
      'Le istruzioni stanno in una memoria separata, di sola lettura',
      'I dati risiedono solo nei registri e le istruzioni in RAM',
      'La CPU contiene una memoria distinta per ogni programma',
    ],
    'Nel modello di von Neumann il programma è memorizzato come i dati: la CPU preleva istruzioni e dati dalla stessa memoria.',
  ],
  [
    1,
    'Che cosa contiene il registro PC (program counter)?',
    "L'indirizzo della prossima istruzione da prelevare",
    [
      "L'istruzione che si sta eseguendo in questo momento",
      "L'indirizzo della cima dello stack del processo",
      "Il risultato dell'ultima operazione aritmetica",
    ],
    "Il PC punta all'istruzione successiva; l'istruzione già prelevata si trova invece nell'IR.",
  ],
  [
    1,
    'Che cosa contiene il registro IR (instruction register)?',
    "L'istruzione prelevata, che sta per essere decodificata",
    [
      "L'indirizzo della prossima istruzione da prelevare",
      'Il dato letto per ultimo dalla memoria principale',
      "L'indirizzo dell'ultimo dato scritto in memoria",
    ],
    "L'IR conserva l'istruzione corrente dopo la fase di fetch; l'indirizzo della successiva è nel PC.",
  ],
  [
    1,
    'A che cosa serve il registro SP (stack pointer)?',
    'Indica la cima dello stack in memoria',
    [
      'Indica la prossima istruzione del programma',
      'Conta quante istruzioni sono già state eseguite',
      "Contiene l'indirizzo di partenza dell'heap",
    ],
    'SP tiene traccia della cima dello stack, usato per chiamate di funzione, variabili locali e indirizzi di ritorno.',
  ],
  [
    1,
    'Qual è la sequenza corretta delle fasi del ciclo di istruzione?',
    'Fetch, decode, execute',
    ['Decode, fetch, execute', 'Execute, fetch, decode', 'Fetch, execute, decode'],
    "Prima si preleva l'istruzione (fetch), poi la si interpreta (decode), infine la si esegue (execute); poi il ciclo ricomincia.",
  ],
  [
    1,
    'Quale livello della gerarchia di memoria ha il tempo di accesso minore?',
    'I registri della CPU',
    ['La cache di ultimo livello', 'La memoria principale (RAM)', 'Il disco a stato solido'],
    'I registri sono dentro la CPU e sono il livello più veloce, ma anche il più piccolo e costoso per byte.',
  ],
  [
    1,
    'Scendendo nella gerarchia di memoria, dai registri verso il disco, come cambiano capacità e velocità?',
    'La capacità cresce e la velocità diminuisce',
    [
      'La capacità cresce e la velocità cresce',
      'La capacità diminuisce e la velocità diminuisce',
      'La capacità diminuisce e la velocità cresce',
    ],
    'Memorie più capienti ed economiche sono anche più lente: per questo si usa una gerarchia a livelli.',
  ],
  [
    1,
    "Che cos'è un «cache hit»?",
    'Il dato richiesto è già presente nella cache',
    [
      'Il dato richiesto non è in cache e va caricato',
      'La cache è piena e deve scartare un blocco',
      'La CPU scrive un dato direttamente su disco',
    ],
    'Si ha hit quando il dato cercato è in cache; altrimenti si ha un miss e si va al livello inferiore.',
  ],
  [
    2,
    "Durante un'esecuzione sequenziale, quando viene aggiornato il PC rispetto al fetch?",
    "Subito dopo il fetch, così che punti all'istruzione seguente",
    [
      "Solo al termine della fase di execute dell'istruzione",
      'Solo quando incontra un salto o una chiamata di funzione',
      'Mai: il PC viene modificato esclusivamente dal sistema operativo',
    ],
    "Dopo aver prelevato l'istruzione il PC avanza all'indirizzo successivo; un salto lo sovrascrive durante l'execute.",
    [
      "L'avanzamento avviene già dopo il fetch, non alla fine dell'execute.",
      'Senza salti il PC avanza comunque a ogni istruzione.',
      "Il PC è un registro della CPU, aggiornato dall'hardware e dalle istruzioni di salto.",
    ],
  ],
  [
    2,
    'Un ciclo `for` che legge ripetutamente la stessa variabile di controllo sfrutta soprattutto quale proprietà?',
    'La località temporale',
    ['La località spaziale', 'La località di rete', 'La coerenza della cache'],
    'Riutilizzare nel tempo lo stesso dato è località temporale: dopo il primo accesso il dato resta in cache.',
    [
      'La località spaziale riguarda dati vicini in memoria, non lo stesso dato.',
      'Non è un concetto della gerarchia di memoria.',
      'La coerenza riguarda più cache che condividono dati, non il riuso di un dato.',
    ],
  ],
  [
    2,
    "Scorrere un array dall'inizio alla fine in ordine di indice è un esempio di quale proprietà?",
    'Località spaziale',
    ['Località temporale', 'Località di scrittura', 'Località di istruzione'],
    'Elementi consecutivi sono adiacenti in memoria; quando se ne carica uno, in cache arrivano anche i vicini.',
    [
      "Ogni elemento è usato una volta sola: non c'è riuso nel tempo.",
      'Non esiste una proprietà con questo nome nella gerarchia di memoria.',
      "Il codice del ciclo ha località di istruzione, ma l'esempio riguarda i dati dell'array.",
    ],
  ],
  [
    2,
    'Perché la gerarchia di memoria funziona bene nella pratica?',
    'I programmi riusano dati recenti e accedono a dati vicini',
    [
      'Le memorie veloci sono molto più capienti delle lente',
      'Il sistema operativo sceglie sempre i dati giusti da conservare',
      'Le memorie lente non sono mai realmente necessarie',
    ],
    "L'efficacia dipende dalla località temporale e spaziale degli accessi, non dalle dimensioni delle memorie veloci, che sono piccole.",
    [
      'È falso: le memorie veloci sono piccole e costose.',
      "La selezione è fatta dall'hardware sfruttando la località, non dal sistema operativo con conoscenza del futuro.",
      'Le memorie lente servono per avere capacità grande a basso costo.',
    ],
  ],
  [
    2,
    "Che effetto ha un'istruzione di salto eseguita?",
    'Sovrascrive il PC con il nuovo indirizzo di destinazione',
    [
      'Svuota la cache delle istruzioni',
      "Salta la fase di fetch dell'istruzione successiva",
      'Azzera tutti i registri generali',
    ],
    "Il salto cambia il flusso di esecuzione scrivendo nel PC l'indirizzo di destinazione.",
    [
      'La cache non viene svuotata da un salto.',
      "Il fetch avviene normalmente, ma dall'indirizzo nuovo.",
      'I registri generali non vengono toccati.',
    ],
  ],
  [
    2,
    'Quali informazioni viaggiano sul bus di indirizzi?',
    'Gli indirizzi delle locazioni di memoria o dei dispositivi da accedere',
    [
      'I valori letti o scritti dalla CPU',
      'I segnali di lettura, scrittura e sincronizzazione',
      'Le istruzioni già decodificate',
    ],
    'Il bus di indirizzi seleziona la locazione, quello dei dati trasporta i valori, quello di controllo i segnali di comando.',
    [
      'Questi viaggiano sul bus dei dati.',
      'Questi viaggiano sul bus di controllo.',
      'Le istruzioni sono dati letti dalla memoria e non esiste un bus per istruzioni decodificate.',
    ],
  ],
  [
    2,
    'Quale delle seguenti memorie perde il proprio contenuto quando manca la corrente?',
    'La memoria principale (RAM)',
    ['Il disco a stato solido', "L'hard disk magnetico", 'La memoria flash di una chiavetta USB'],
    'RAM e cache sono volatili; i dispositivi di archiviazione persistente mantengono i dati senza alimentazione.',
    ['È persistente.', 'È persistente.', 'È persistente.'],
  ],
  [
    2,
    'Che cosa succede, di solito, a un cache miss?',
    'Si carica dal livello inferiore un blocco di dati contiguo',
    [
      'Si carica solo il singolo byte richiesto',
      'Il programma viene terminato con un errore',
      'La CPU attende che il disco sia libero in ogni caso',
    ],
    "Dopo un miss si recupera un'intera linea di cache, scommettendo sulla località spaziale: i dati vicini saranno probabilmente usati.",
    [
      'Si porta in cache un blocco intero, altrimenti la località spaziale non verrebbe sfruttata.',
      'Un miss è un evento normale, non un errore.',
      'Il livello inferiore è tipicamente la RAM o un altro livello di cache, non necessariamente il disco.',
    ],
  ],
  [
    2,
    'Perché non si costruisce tutta la memoria con la tecnologia più veloce dei registri?',
    'Il costo per byte sarebbe proibitivo e la capacità limitata',
    [
      'Le memorie veloci non sono in grado di conservare programmi',
      'Il bus non potrebbe collegarsi a memorie così rapide',
      'Le memorie veloci sono sempre non volatili e quindi lente',
    ],
    'La tecnologia più veloce costa molto e occupa spazio: si combinano livelli piccoli e veloci con livelli grandi ed economici.',
    [
      'Possono conservare programmi e dati senza problemi.',
      'Il collegamento non è il vincolo principale: lo è il costo.',
      'La volatilità non è collegata in modo così diretto alla velocità.',
    ],
  ],
  [
    2,
    "Che cos'è il «collo di bottiglia di von Neumann»?",
    'Istruzioni e dati condividono lo stesso canale verso la memoria',
    [
      'La CPU ha un solo registro per tutti i dati',
      'La cache è sempre più lenta della memoria principale',
      'Il sistema operativo può eseguire un solo processo',
    ],
    'Poiché istruzioni e dati passano dallo stesso bus verso la memoria, il trasferimento limita la velocità della CPU.',
    [
      'Le CPU hanno molti registri.',
      'La cache è più veloce, non più lenta.',
      "Il numero di processi non dipende dall'architettura di base.",
    ],
  ],
  [
    2,
    'Quale elenco ordina i livelli dal più veloce al più lento?',
    'Registri, cache, RAM, disco',
    ['Registri, RAM, cache, disco', 'Cache, registri, RAM, disco', 'Registri, cache, disco, RAM'],
    'La velocità decresce dai registri alla cache, poi alla RAM e infine ai dispositivi di archiviazione.',
    [
      'La cache è più veloce della RAM.',
      'I registri sono più veloci della cache.',
      'Il disco è molto più lento della RAM.',
    ],
  ],
  [
    2,
    'Le istruzioni aritmetiche tipiche di una CPU dove prelevano gli operandi?',
    'Dai registri, dopo averli eventualmente caricati dalla memoria',
    [
      'Direttamente dal disco, senza passare per la RAM',
      'Dal bus di controllo, che contiene i valori da sommare',
      'Dallo stack pointer, che è un registro aritmetico',
    ],
    'Nelle architetture tipiche le operazioni lavorano sui registri; i dati vengono prima caricati dalla memoria con istruzioni di load.',
    [
      'Il disco non è accessibile direttamente dalle istruzioni aritmetiche.',
      'Il bus di controllo trasporta segnali, non valori da sommare.',
      'SP serve a gestire lo stack, non a contenere operandi.',
    ],
  ],
  [
    2,
    "La fase di execute di un'istruzione di tipo «store» che cosa fa?",
    'Scrive in memoria il valore contenuto in un registro',
    [
      'Legge una locazione di memoria e la copia in un registro',
      'Incrementa il PC di una posizione',
      "Cancella l'istruzione dalla memoria",
    ],
    'Store trasferisce un valore dal registro alla memoria; la lettura inversa è un load.',
    [
      'Questa è la definizione di load.',
      "L'incremento del PC è già avvenuto dopo il fetch.",
      "Le istruzioni non vengono cancellate dopo l'esecuzione.",
    ],
  ],
  [
    3,
    'Un programma legge elementi di un grande array in ordine pseudo-casuale. Che cosa ci si aspetta dalla cache?',
    'Molti miss, perché la località è scarsa',
    [
      'Pochi miss, perché la cache è grande abbastanza',
      'Nessun miss, perché ogni dato è letto una volta',
      'Più hit che con una scansione sequenziale',
    ],
    'Con accessi casuali su un array molto più grande della cache né la località spaziale né quella temporale aiutano: gran parte degli accessi è un miss.',
    [
      "Se la cache è più piccola dell'array i miss restano numerosi.",
      'La prima lettura di un dato non in cache è un miss, non un hit.',
      'La scansione sequenziale sfrutta la località spaziale, quindi ha meno miss.',
    ],
  ],
  [
    3,
    'Dopo un miss su `a[0]` di un array di interi, perché `a[1]` è probabilmente un hit?',
    'Il miss ha portato in cache un blocco con gli elementi vicini',
    [
      'La cache memorizza ogni dato già usato dal programma',
      'La CPU prevede il valore di `a[1]` con un algoritmo',
      'Gli array vengono conservati nei registri',
    ],
    "La cache carica linee contigue: gli elementi adiacenti arrivano insieme. È l'applicazione pratica della località spaziale.",
    [
      'Non basta: `a[1]` non è stato usato, ma è adiacente.',
      'La cache non calcola valori: li copia dalla memoria.',
      'Gli array stanno in memoria, non nei registri.',
    ],
  ],
  [
    3,
    'Se il tempo di un miss è molto maggiore di quello di un hit, che cosa comporta un piccolo calo della frequenza di hit?',
    'Un aumento sensibile del tempo medio di accesso',
    [
      'Una variazione trascurabile del tempo medio',
      'Una riduzione del tempo medio, perché i miss sono rari',
      'Nessuna variazione, perché il tempo medio dipende solo dai miss',
    ],
    'Il tempo medio è una media pesata: ogni miss in più costa molto, quindi anche pochi punti percentuali di hit rate incidono parecchio.',
    [
      'Il termine del miss pesa molto di più del termine di hit.',
      'Meno hit significa più miss e quindi tempo medio maggiore.',
      'Il tempo medio dipende da entrambi i tempi, ciascuno pesato dalla propria frequenza.',
    ],
  ],
  [
    3,
    'Perché una cache molto più piccola della RAM può comunque dare grandi vantaggi?',
    'Il working set del programma, in un dato istante, è piccolo',
    [
      "La cache copia l'intera RAM durante il boot",
      'La cache usa una tecnologia con capacità illimitata',
      'La cache sostituisce completamente la RAM',
    ],
    'Se i dati usati in una finestra di tempo stanno in cache, la maggior parte degli accessi è un hit anche con capacità ridotta.',
    [
      'Non è possibile: la RAM è molto più grande.',
      'Nessuna memoria ha capacità illimitata.',
      'La cache è un livello aggiuntivo, non un sostituto.',
    ],
  ],
  [
    3,
    'Quale affermazione sul ciclo fetch-decode-execute è corretta per un salto condizionato non eseguito?',
    'Il PC resta quello già avanzato dal fetch e prosegue in sequenza',
    [
      'Il PC viene comunque sovrascritto con la destinazione',
      'La CPU si ferma finché la condizione non cambia',
      'Il ciclo ricomincia dalla prima istruzione del programma',
    ],
    "Se la condizione è falsa il PC non viene modificato dall'execute: il flusso continua con l'istruzione successiva.",
    [
      'Il PC viene sovrascritto solo se il salto viene preso.',
      'La CPU non attende: valuta e prosegue.',
      "Non c'è alcun ritorno automatico all'inizio.",
    ],
  ],
  [
    2,
    'Quali tra i seguenti sono registri della CPU?',
    'Tutte le precedenti',
    ['PC', 'IR', 'SP'],
    'PC, IR e SP sono tutti registri interni della CPU.',
    undefined,
    { fixedOrder: true, answerPos: 3 },
  ],
  [
    1,
    'Quale componente collega CPU, memoria e dispositivi trasportando dati e segnali?',
    'Il bus di sistema',
    ['Il registro IR', 'La cache di livello 1', 'Il program counter'],
    'Il bus è il canale condiviso di comunicazione tra i componenti del calcolatore.',
  ],
  [
    1,
    'Quale tra queste è una memoria volatile?',
    'La cache',
    ['Il disco rigido', 'La memoria flash', 'Il disco a stato solido'],
    'Cache e RAM perdono il contenuto senza alimentazione, a differenza dei dispositivi di archiviazione.',
  ],
];

export const BANK: BankItem[] = ROWS.map(
  ([difficulty, stem, answer, distractors, explanation, notes, extra], i) => ({
    id: `b:1.1:${String(i + 1).padStart(3, '0')}`,
    kind: K,
    difficulty,
    stem,
    answer,
    distractors,
    explanation,
    ...(notes ? { notes } : {}),
    sourceRef: 'Lez. 1.1',
    ...extra,
  }),
);
