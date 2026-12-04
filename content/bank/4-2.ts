// Banca di teoria, Lez. 4.2: geometria del disco, tempo d'accesso, cache, scheduling (concetti).

import type { BankItem, Difficulty } from '../../src/engine/question';

type Row = [
  Difficulty,
  string,
  string,
  [string, string, string],
  string,
  [string, string, string],
  Pick<BankItem, 'fixedOrder' | 'answerPos'>?,
];

const ROWS: Row[] = [
  [
    1,
    'Che cos’è un settore in un hard disk?',
    'La più piccola unità di trasferimento e indirizzamento del disco, un tratto di traccia di dimensione fissa',
    [
      'L’insieme di tutte le tracce alla stessa distanza dal centro',
      'Una faccia magnetizzata di un piatto',
      'Il braccio che regge la testina',
    ],
    'Ogni traccia è divisa in settori; il disco si presenta al SO come un array di settori (blocchi) indirizzabili.',
    [
      'Quello è un cilindro (considerando tutte le superfici).',
      'Quella è una superficie.',
      'Il braccio è parte meccanica, non un’unità di dati.',
    ],
  ],
  [
    1,
    'Che cos’è una traccia?',
    'Un anello concentrico sulla superficie di un piatto, suddiviso in settori',
    [
      'L’insieme dei settori con lo stesso numero su tutti i piatti, raggiungibili dal braccio',
      'Una singola testina che legge i dati',
      'Un blocco di dati nella cache del disco',
    ],
    'Le tracce sono circonferenze concentriche attorno al mandrino su cui i dati sono registrati.',
    [
      'Non è un cilindro né un insieme trasversale.',
      'La testina è un componente meccanico.',
      'La cache non ha a che fare con la geometria.',
    ],
  ],
  [
    2,
    'Che cos’è un cilindro in un disco con più piatti?',
    'L’insieme delle tracce alla stessa distanza dal centro su tutte le superfici, raggiungibili senza muovere il braccio',
    [
      'Una singola traccia con il maggior numero di settori',
      'L’insieme dei settori di una singola traccia',
      'Il volume totale fisico dei piatti del disco',
    ],
    'Le testine si muovono insieme: tutte le tracce di un cilindro sono accessibili con un solo posizionamento del braccio.',
    [
      'Non è una traccia singola.',
      'Quello è l’insieme dei settori di una traccia.',
      'Non è una misura di volume.',
    ],
  ],
  [
    1,
    'Quali sono le componenti del tempo di accesso a un disco, per una richiesta di I/O?',
    'Seek, latenza rotazionale e trasferimento',
    [
      'Seek, interrupt e scheduling',
      'Latenza rotazionale, polling e accesso alla cache',
      'Seek, DMA e trasferimento',
    ],
    'Il tempo di I/O somma il posizionamento del braccio sulla traccia (seek), l’attesa del settore sotto la testina (rotazione) e il trasferimento dei dati.',
    [
      'Interrupt e scheduling non sono componenti fisiche del disco.',
      'Polling e cache non sono componenti del tempo di accesso.',
      'Il DMA riguarda il bus, non il disco.',
    ],
  ],
  [
    2,
    'Che cos’è il seek, e quali fasi comprende?',
    'Lo spostamento del braccio sulla traccia giusta: accelerazione, spostamento, decelerazione e assestamento',
    [
      'L’attesa che il settore desiderato ruoti sotto la testina',
      'La lettura dei dati dalla superficie verso il buffer',
      'La verifica del checksum dopo il trasferimento',
    ],
    'Il seek è una componente meccanica spesso molto costosa; l’assestamento (settling) garantisce di essere centrati sulla traccia.',
    [
      'Quella è la latenza rotazionale.',
      'Quello è il trasferimento.',
      'Non fa parte del tempo meccanico di posizionamento.',
    ],
  ],
  [
    1,
    'Che cos’è la latenza rotazionale?',
    'Il tempo di attesa perché il settore richiesto ruoti fino a trovarsi sotto la testina',
    [
      'Il tempo di spostamento del braccio da una traccia all’altra, comprese accelerazione e assestamento',
      'Il tempo di invio dei dati dal buffer del disco al bus',
      'Il tempo di avvio del motore all’accensione',
    ],
    'Dopo il seek la testina deve attendere la rotazione del piatto; in media circa mezzo giro.',
    [
      'Quello è il seek.',
      'Quello fa parte del trasferimento.',
      'Il motore è già in rotazione durante le operazioni.',
    ],
  ],
  [
    2,
    'In media, quanto vale la latenza rotazionale rispetto al periodo di un giro completo?',
    'Circa la metà del periodo di un giro',
    [
      'Esattamente un giro completo',
      'Circa un quarto di giro',
      'Zero, se i settori sono contigui sulla stessa traccia',
    ],
    'Il settore richiesto può trovarsi in qualunque posizione: in media si attende mezzo giro.',
    [
      'Un giro intero è il caso peggiore.',
      'Un quarto non è la media per posizioni uniformi.',
      'Zero vale solo in casi fortunati, non in media.',
    ],
  ],
  [
    2,
    'Quale componente domina il tempo di accesso in un I/O casuale su piccoli blocchi?',
    'Seek e latenza rotazionale, mentre il trasferimento è trascurabile',
    [
      'Il trasferimento dei dati, che richiede sempre più tempo di ogni attesa',
      'Il tempo di esecuzione del driver nella CPU',
      'La verifica della cache del disco',
    ],
    'Per blocchi piccoli, il trasferimento dura pochissimo rispetto ai movimenti meccanici di braccio e piatto.',
    [
      'Per blocchi piccoli il trasferimento è la parte minore.',
      'Il tempo di CPU è molto più piccolo dei tempi meccanici.',
      'Il controllo della cache è rapido.',
    ],
  ],
  [
    2,
    'Perché la velocità effettiva dell’I/O sequenziale è molto superiore a quella dell’I/O casuale?',
    'Perché i costi di seek e di rotazione sono ammortizzati su grandi quantità di dati letti di seguito',
    [
      'Perché la testina del disco funziona più velocemente nelle letture sequenziali rispetto a quelle casuali',
      'Perché la cache del disco è maggiore per i dati sequenziali',
      'Perché il trasferimento sequenziale non passa dal bus',
    ],
    'Una volta posizionata la testina, i dati contigui scorrono sotto di essa senza nuovi spostamenti.',
    [
      'La velocità del trasferimento è la stessa; cambiano le attese.',
      'La differenza principale non dipende dalla dimensione della cache.',
      'Tutti i dati passano dal bus.',
    ],
  ],
  [
    2,
    'Che cosa sono le zone di registrazione (zoned bit recording)?',
    'Gruppi di tracce con numero di settori diverso: le tracce esterne, più lunghe, ne contengono di più',
    [
      'Aree riservate del disco in cui sono memorizzati i settori difettosi e usate per rimpiazzarli in caso di errore',
      'Porzioni del disco assegnate a partizioni distinte del file system',
      'Gruppi di dischi che formano un array RAID',
    ],
    'Le tracce esterne hanno più spazio fisico e quindi più settori; a velocità angolare costante il trasferimento è più rapido all’esterno.',
    [
      'Quelle sono aree di remapping.',
      'Le partizioni sono una scelta logica del SO.',
      'RAID non è una proprietà della geometria.',
    ],
  ],
  [
    3,
    'In un disco con zone di registrazione, in quale zona il tasso di trasferimento è maggiore?',
    'Nelle tracce esterne, che contengono più settori per giro',
    [
      'Nelle tracce interne, perché sono più vicine al mandrino',
      'È uguale in tutte le zone, poiché la rotazione è costante',
      'Nella traccia centrale, dove il braccio si muove meno',
    ],
    'Con la stessa velocità di rotazione, più settori per giro significano più dati letti nell’unità di tempo.',
    [
      'Le interne hanno meno settori per giro.',
      'Il numero di settori per giro cambia con la zona.',
      'La posizione del braccio influisce sul seek, non sul trasferimento.',
    ],
  ],
  [
    2,
    'A che cosa serve il track skew?',
    'A sfalsare i settori tra tracce adiacenti, così che dopo un cambio traccia il settore successivo sia ancora raggiungibile senza perdere un giro',
    [
      'A distribuire uniformemente le scritture per evitare l’usura del disco',
      'A ridurre il numero di tracce necessarie per un file',
      'A ordinare le richieste in base alla vicinanza della testina',
    ],
    'Il passaggio alla traccia vicina richiede tempo; senza sfasamento il settore atteso sarebbe già passato e servirebbe quasi un giro in più.',
    [
      'L’usura distribuita riguarda gli SSD.',
      'Non cambia il numero di tracce.',
      'Quello è lo scheduling.',
    ],
  ],
  [
    2,
    'Che cosa contiene la cache (track buffer) di un disco?',
    'Una piccola memoria interna al disco che conserva dati letti o da scrivere, per esempio il resto della traccia già letta',
    [
      'La tabella dei blocchi liberi del file system',
      'L’elenco ordinato delle richieste in attesa nella coda del SO',
      'Il codice del driver del dispositivo',
    ],
    'La cache del disco riduce i tempi di accesso ripetuti e consente di accettare scritture prima che siano sul supporto.',
    [
      'Il file system non risiede nella cache interna del disco.',
      'La coda del SO è nella memoria principale.',
      'Il driver sta nel kernel.',
    ],
  ],
  [
    2,
    'Quale differenza c’è tra cache write-back e write-through nel disco?',
    'Il write-back segnala il completamento appena i dati sono in cache; il write-through solo dopo la scrittura sul supporto',
    [
      'Il write-through segnala il completamento quando i dati sono in cache; il write-back dopo la scrittura sul supporto magnetico',
      'Entrambe attendono la scrittura sul supporto ma differiscono per la dimensione della cache',
      'Il write-back non scrive mai i dati sul supporto',
    ],
    'Il write-back è più rapido ma, se manca l’alimentazione, i dati non ancora scritti si perdono; il write-through è più sicuro e più lento.',
    [
      'Le definizioni sono invertite.',
      'La differenza riguarda il momento della conferma.',
      'I dati vengono comunque scritti, in un secondo momento.',
    ],
  ],
  [
    3,
    'Qual è il rischio principale della cache write-back del disco?',
    'Se manca l’alimentazione, le scritture confermate ma non ancora sul supporto vanno perse, con possibili inconsistenze',
    [
      'Le letture successive restituiscono sempre dati obsoleti',
      'Il disco non può più eseguire scritture sequenziali',
      'La testina rischia di danneggiare la superficie del piatto',
    ],
    'Il SO crede che i dati siano persistenti, ma sono ancora in memoria volatile: servono flush o barriere per garantire l’ordine e la durabilità.',
    [
      'Le letture sono servite correttamente dalla cache.',
      'Le scritture sequenziali non sono impedite.',
      'Non c’è alcun rischio fisico per la testina.',
    ],
  ],
  [
    1,
    'Come funziona lo scheduling FCFS (first come first served) del disco?',
    'Le richieste sono servite nell’ordine di arrivo, senza tenere conto della posizione della testina',
    [
      'Si serve sempre la richiesta più vicina alla testina',
      'La testina scorre da un estremo all’altro servendo le richieste incontrate lungo la sua direzione di marcia',
      'Si serve per prima la richiesta con il minor tempo di rotazione',
    ],
    'FCFS è equo ma ignora la geometria, con molti spostamenti inutili del braccio.',
    ['Quello è SSTF.', 'Quello è SCAN.', 'Quello è SPTF.'],
  ],
  [
    1,
    'Come sceglie la prossima richiesta lo scheduler SSTF (shortest seek time first)?',
    'Sceglie la richiesta sulla traccia più vicina a quella corrente',
    [
      'Sceglie la richiesta arrivata per prima',
      'Sceglie la richiesta con il minor numero di settori da leggere tra quelle pendenti',
      'Sceglie in modo casuale tra le richieste pendenti',
    ],
    'SSTF riduce il movimento del braccio, ma può privilegiare alcune richieste a scapito di altre.',
    ['Quello è FCFS.', 'La dimensione della richiesta non è il criterio.', 'Non è casuale.'],
  ],
  [
    2,
    'Qual è il difetto principale di SSTF?',
    'La starvation: richieste lontane dalla testina possono essere ritardate all’infinito se ne arrivano continuamente di vicine',
    [
      'Un movimento maggiore del braccio rispetto a FCFS',
      'L’impossibilità di essere implementato dal SO',
      'Il deadlock tra richieste di lettura e di scrittura',
    ],
    'Se arrivano sempre richieste vicine alla posizione corrente, quelle remote non vengono mai scelte.',
    [
      'SSTF riduce il movimento rispetto a FCFS.',
      'È implementabile, conoscendo la traccia delle richieste.',
      'Non c’è relazione con il deadlock.',
    ],
  ],
  [
    2,
    'Come opera lo scheduler SCAN (algoritmo dell’ascensore)?',
    'La testina si muove in una direzione servendo le richieste incontrate, fino all’estremo, poi inverte la direzione',
    [
      'La testina serve sempre la richiesta più vicina, a prescindere dalla direzione',
      'La testina serve in una sola direzione e al termine ritorna all’inizio senza servire nulla e riparte da capo ogni ciclo',
      'La testina serve le richieste nell’ordine di arrivo',
    ],
    'SCAN evita la starvation perché ogni richiesta è raggiunta entro un ciclo di andata e ritorno.',
    ['Quello è SSTF.', 'Quella è C-SCAN.', 'Quello è FCFS.'],
  ],
  [
    2,
    'Come funziona C-SCAN?',
    'Serve le richieste in una sola direzione; arrivata all’estremo ritorna all’inizio senza servire e riparte',
    [
      'Serve le richieste in entrambe le direzioni, fermandosi all’ultima richiesta, senza mai tornare indietro a vuoto',
      'Serve la richiesta con minor rotazione prima delle altre',
      'Suddivide il disco in cilindri e li serve a rotazione',
    ],
    'C-SCAN (circular SCAN) tratta il disco come una lista circolare, con tempi di attesa più omogenei.',
    ['Quello è LOOK.', 'Quello è SPTF.', 'Non esiste una suddivisione di questo tipo.'],
  ],
  [
    3,
    'Perché C-SCAN è più equo di SCAN?',
    'Perché le tracce vengono servite con un intervallo più uniforme, mentre in SCAN le tracce centrali sono visitate più spesso di quelle ai bordi',
    [
      'Perché riduce a zero il tempo di seek totale',
      'Perché serve sempre le richieste in ordine di arrivo',
      'Perché evita la latenza rotazionale usando il track skew',
    ],
    'In SCAN le tracce intermedie sono attraversate due volte per ciclo, quelle estreme una; C-SCAN ha un periodo uguale per tutte.',
    [
      'Il seek non si annulla.',
      'Non rispetta l’ordine di arrivo.',
      'Il track skew è una proprietà della geometria.',
    ],
  ],
  [
    2,
    'Che differenza c’è tra SCAN e LOOK?',
    'LOOK inverte la direzione all’ultima richiesta pendente, senza arrivare fino all’estremo del disco',
    [
      'LOOK serve le richieste in ordine di arrivo',
      'LOOK serve solo le richieste di lettura',
      'LOOK è identico a SCAN salvo che usa due testine',
    ],
    'LOOK evita spostamenti inutili fino al bordo quando oltre non ci sono richieste; C-LOOK è la variante circolare.',
    [
      'Non segue l’ordine di arrivo.',
      'Non distingue letture e scritture.',
      'Il numero di testine non c’entra.',
    ],
  ],
  [
    2,
    'Quale limite hanno SSTF, SCAN e le varianti rispetto a un disco reale?',
    'Considerano il solo seek e ignorano la latenza rotazionale, che può avere un peso confrontabile',
    [
      'Non possono essere usati per richieste di scrittura',
      'Richiedono di conoscere in anticipo tutte le richieste future prima di poter scegliere quale servire',
      'Funzionano solo su dischi con una sola traccia',
    ],
    'Il tempo di rotazione, comparabile al seek, richiede di sapere dove si trova il settore: l’idea di SPTF.',
    [
      'Si applicano a letture e scritture.',
      'Operano sulle richieste già presenti, non future.',
      'Non c’è tale restrizione.',
    ],
  ],
  [
    2,
    'Che cosa ottimizza SPTF (shortest positioning time first)?',
    'Il tempo totale di posizionamento, cioè seek più rotazione, scegliendo la richiesta più rapida da raggiungere',
    [
      'Solo la distanza in tracce dalla testina',
      'Solo la dimensione dei dati da trasferire',
      'L’ordine di arrivo delle richieste',
    ],
    'SPTF (o SATF) considera anche la rotazione, ma richiede di conoscere la geometria interna del disco.',
    ['Quello è SSTF.', 'Non ottimizza il trasferimento.', 'Quello è FCFS.'],
  ],
  [
    2,
    'Perché SPTF viene di solito implementato nel disco stesso e non nel SO?',
    'Perché solo il disco conosce con precisione la posizione della testina e la geometria interna',
    [
      'Perché il SO non può ordinare le richieste di I/O',
      'Perché il disco è molto più veloce della CPU',
      'Perché il SO ha accesso solo alle richieste di scrittura, mentre il disco gestisce da solo le letture',
    ],
    'Il SO vede il disco come un array di blocchi; il disco sa quale settore è sotto la testina e può scegliere con precisione.',
    [
      'Il SO può ordinare, e infatti lo fa in parte.',
      'Non è questa la ragione.',
      'Il SO vede tutte le richieste.',
    ],
  ],
  [
    2,
    'Che cos’è l’I/O merging eseguito dallo scheduler?',
    'Unire richieste per blocchi adiacenti in una sola richiesta più grande',
    [
      'Unire due dischi in un unico volume logico',
      'Eseguire insieme le richieste dei diversi processi in un solo trasferimento',
      'Copiare le richieste nella cache del disco',
    ],
    'Meno richieste significa meno overhead; per esempio due letture di blocchi consecutivi diventano un’unica lettura.',
    [
      'Quello è un volume logico.',
      'Si uniscono richieste adiacenti, non tutte.',
      'Non c’entra la cache.',
    ],
  ],
  [
    3,
    'Che cos’è lo scheduling anticipatorio (anticipatory)?',
    'Dopo una lettura, lo scheduler attende brevemente una possibile richiesta vicina dello stesso processo prima di spostare la testina',
    [
      'Si rilegge in anticipo l’intero disco nella cache',
      'Si scrivono i dati prima che il processo li abbia prodotti',
      'Si sposta la testina verso la prossima richiesta prima della fine della precedente per anticipare il tempo di rotazione e risparmiare un giro',
    ],
    'Evita la falsa inattività (deceptive idleness): processi con letture dipendenti sembrano inattivi tra una richiesta e l’altra, e lo scheduler li penalizza spostandosi altrove.',
    [
      'Non è prefetching dell’intero disco.',
      'Non scrive dati non prodotti.',
      'La testina non si sposta prima di aver finito.',
    ],
  ],
  [
    3,
    'Quale politica è meno equa nei confronti delle richieste lontane dalla testina?',
    'SSTF, perché può rimandare indefinitamente le tracce distanti',
    [
      'SCAN, perché serve le richieste in un solo verso',
      'C-SCAN, perché lascia a lungo senza servizio le tracce all’inizio',
      'FCFS, perché serve le richieste vicine prima delle lontane',
    ],
    'SSTF è l’unico dei quattro che può causare starvation; gli altri garantiscono un limite al ritardo.',
    [
      'SCAN visita ogni traccia a ogni passata.',
      'In C-SCAN ogni traccia è servita a ogni ciclo.',
      'FCFS non guarda la posizione.',
    ],
  ],
  [
    1,
    'In un disco, l’accesso sequenziale rispetto a quello casuale è:',
    'Molto più veloce, perché evita gran parte dei movimenti meccanici',
    [
      'Più lento, perché richiede più seek',
      'Equivalente, perché il trasferimento domina sempre in entrambi i casi',
      'Possibile solo con la cache disattivata',
    ],
    'La banda sequenziale di un disco è di ordini di grandezza superiore a quella casuale.',
    [
      'Il sequenziale riduce i seek.',
      'Nel casuale dominano seek e rotazione.',
      'La cache non vieta il sequenziale.',
    ],
  ],
];

export const BANK: BankItem[] = ROWS.map(
  ([difficulty, stem, answer, distractors, explanation, notes, extra], i) => ({
    id: `b:4.2:${String(i + 1).padStart(3, '0')}`,
    kind: 'disk.teoria',
    difficulty,
    stem,
    answer,
    distractors,
    explanation,
    notes,
    ...(extra ?? {}),
    sourceRef: 'Lez. 4.2',
  }),
);
