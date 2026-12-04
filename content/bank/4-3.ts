// Banca di teoria, Lez. 4.3: memoria flash NAND, FTL, garbage collection, wear leveling, scheduler di I/O di Linux.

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
    'Quale caratteristica distingue un SSD da un hard disk dal punto di vista prestazionale?',
    'Non ha parti meccaniche in movimento, quindi non ha seek né latenza rotazionale',
    [
      'Ha sempre una banda sequenziale inferiore a quella di un hard disk in ogni condizione di carico',
      'Non usa alcuna memoria persistente',
      'Richiede uno scheduler FCFS per funzionare',
    ],
    'La memoria flash è accessibile elettronicamente: l’accesso casuale è molto più rapido che nei dischi magnetici.',
    [
      'Gli SSD sono in genere molto più veloci anche in sequenziale.',
      'Usa memoria flash, che è persistente.',
      'Non è richiesto un particolare scheduler.',
    ],
  ],
  [
    1,
    'In una memoria flash NAND, quali sono le unità di lettura/scrittura e di cancellazione?',
    'Si legge e si scrive per pagina, ma si cancella per blocco (insieme di pagine)',
    [
      'Si legge per blocco e si scrive per pagina; si cancella per pagina, indipendentemente dal blocco',
      'Si legge, si scrive e si cancella per pagina',
      'Si legge per byte, si scrive per pagina e si cancella per byte',
    ],
    'La cancellazione opera su un blocco intero, composto da molte pagine: è all’origine della complessità dell’FTL.',
    [
      'La cancellazione non è per pagina.',
      'La cancellazione richiede il blocco.',
      'Non si accede per singoli byte.',
    ],
  ],
  [
    1,
    'Quale vincolo vale per scrivere (programmare) una pagina flash?',
    'La pagina deve trovarsi nello stato cancellato; non si può sovrascrivere sul posto',
    [
      'La pagina deve essere stata letta almeno una volta',
      'Il blocco che la contiene deve essere sempre pieno',
      'La pagina può essere riscritta liberamente un numero illimitato di volte senza cancellare nulla',
    ],
    'Per riscrivere dati occorre prima cancellare l’intero blocco, oppure scrivere in una pagina libera e invalidare la vecchia.',
    [
      'La lettura non è un requisito.',
      'Non è vincolato dal riempimento.',
      'La riscrittura sul posto non è possibile.',
    ],
  ],
  [
    2,
    'Quale operazione flash è tipicamente la più lenta?',
    'La cancellazione di un blocco',
    ['La lettura di una pagina', 'La scrittura di una pagina', 'L’accesso al registro di status'],
    'In ordine crescente di costo: lettura, programmazione, cancellazione.',
    [
      'La lettura è la più rapida.',
      'La scrittura è più lenta della lettura ma più rapida della cancellazione.',
      'Non è un’operazione sul supporto.',
    ],
  ],
  [
    1,
    'Che cosa si intende per ciclo program/erase (P/E)?',
    'Una sequenza di scrittura e cancellazione di un blocco, che consuma una parte della sua vita utile',
    [
      'Un ciclo di lettura continua di una pagina',
      'Un giro completo dei piatti dell’SSD',
      'Una pausa tra due accessi consecutivi al bus',
    ],
    'Ogni cancellazione degrada le celle; superato il limite di cicli il blocco non è più affidabile.',
    [
      'La lettura non usura in modo significativo.',
      'Gli SSD non hanno piatti.',
      'Non riguarda il bus.',
    ],
  ],
  [
    2,
    'Come si confrontano SLC, MLC e TLC quanto a bit per cella, durata e costo?',
    'SLC ha 1 bit per cella, è più duraturo e veloce ma costoso; TLC ne ha di più, costa meno ma si usura prima',
    [
      'TLC è il più duraturo perché usa più livelli di tensione',
      'SLC ha più bit per cella ed è il meno costoso per capacità',
      'Tutte le celle hanno la stessa durata, cambia solo la capacità ma anche il più veloce da leggere e da scrivere',
    ],
    'Più bit per cella aumentano la densità e riducono il costo, ma peggiorano velocità e numero di cicli P/E sopportabili.',
    [
      'Più livelli significano margini più stretti e minore durata.',
      'SLC memorizza un solo bit.',
      'La durata cala con il numero di bit per cella.',
    ],
  ],
  [
    1,
    'Che cos’è l’FTL (flash translation layer)?',
    'Il livello firmware dell’SSD che traduce gli indirizzi logici dei blocchi in posizioni fisiche flash e gestisce le scritture',
    [
      'Un algoritmo di scheduling delle richieste nel kernel',
      'Il file system con cui si formatta l’SSD',
      'Una cache del processore dedicata ai dati flash',
    ],
    'L’FTL fa apparire la flash come un normale dispositivo a blocchi, nascondendo le regole di scrittura e cancellazione.',
    [
      'L’FTL sta nel dispositivo, non nel kernel.',
      'Non è un file system.',
      'Non è una cache della CPU.',
    ],
  ],
  [
    2,
    'Perché un FTL ingenuo, con mappatura fissa dell’indirizzo logico sulla posizione fisica, sarebbe inefficiente?',
    'Ogni piccola scrittura richiederebbe di leggere il blocco, cancellarlo e riscriverlo interamente',
    [
      'Non permetterebbe alcuna lettura casuale',
      'Richiederebbe di spegnere l’SSD a ogni scrittura',
      'Consumerebbe i blocchi molto più lentamente, perché distribuirebbe le scritture su molte pagine diverse',
    ],
    'La scrittura in loco comporta copia, cancellazione e riscrittura di molte pagine, con alta amplificazione e usura concentrata.',
    [
      'La lettura casuale sarebbe possibile.',
      'Non occorre alcuno spegnimento.',
      'L’usura aumenterebbe, non diminuirebbe.',
    ],
  ],
  [
    2,
    'Qual è l’idea dell’FTL log-structured?',
    'Le scritture vengono accodate in pagine libere in sequenza, aggiornando una tabella di mappatura, e le vecchie copie sono marcate invalide',
    [
      'Ogni pagina viene sempre riscritta nella stessa posizione fisica',
      'Si registra un file di log sul disco rigido collegato',
      'Si cancella il blocco prima di ogni lettura',
    ],
    'Scrivere in sequenza su pagine già cancellate evita di cancellare a ogni scrittura; la mapping table indica dove sta la versione corrente.',
    [
      'Sarebbe la mappatura fissa.',
      'Non esiste alcun disco rigido.',
      'La lettura non richiede cancellazione.',
    ],
  ],
  [
    2,
    'A che cosa serve la mapping table dell’FTL?',
    'A tenere traccia, per ogni indirizzo logico, della pagina fisica che contiene la versione più recente',
    [
      'A registrare l’ordine di arrivo delle richieste',
      'A conservare il contenuto dei blocchi cancellati fino al successivo ciclo di programmazione della stessa pagina',
      'A contare il numero di processi che usano l’SSD',
    ],
    'Senza la tabella non si saprebbe dove si trovano i dati dopo ogni riscrittura in una nuova posizione.',
    [
      'Non è la coda dello scheduler.',
      'Un blocco cancellato non conserva dati.',
      'Non riguarda i processi.',
    ],
  ],
  [
    3,
    'Quale compromesso riguarda la dimensione della granularità della mapping table (per pagina o per blocco)?',
    'Una mappatura per pagina è flessibile ma richiede molta memoria; per blocco richiede poca memoria ma è meno flessibile',
    [
      'Una mappatura per blocco è più flessibile e richiede più memoria',
      'Non c’è differenza di memoria tra le due soluzioni',
      'La mappatura per pagina non permette di usare il log-structuring',
    ],
    'Più fine è la granularità, più voci servono nella tabella; una mappatura grossolana costringe a copie più ampie per piccoli aggiornamenti.',
    [
      'La mappatura per blocco è la meno flessibile.',
      'Il numero di voci cambia molto.',
      'La mappatura per pagina è tipica del log-structuring.',
    ],
  ],
  [
    1,
    'Che cos’è la garbage collection in un SSD?',
    'Il recupero di spazio: i blocchi con pagine invalide vengono ripuliti copiando altrove le pagine valide e cancellando il blocco',
    [
      'La cancellazione dei file temporanei da parte del SO',
      'Il recupero della memoria del kernel non più usata',
      'La rimozione dei settori difettosi dalla superficie magnetica',
    ],
    'Dato che le pagine non si sovrascrivono, si accumulano copie obsolete; la garbage collection libera interi blocchi.',
    [
      'Riguarda il firmware dell’SSD, non i file.',
      'Non riguarda la memoria del kernel.',
      'Gli SSD non hanno superfici magnetiche.',
    ],
  ],
  [
    2,
    'Quale costo comporta la garbage collection?',
    'Letture e scritture aggiuntive interne e cancellazioni, che possono aumentare la latenza e l’usura',
    [
      'Nessun costo, perché avviene in background',
      'Solo un aumento della memoria cache del SO',
      'Solo il tempo di cancellazione delle pagine valide',
    ],
    'Copiare pagine valide e cancellare blocchi consuma banda interna e cicli P/E, e può interferire con le richieste dell’host.',
    [
      'Il lavoro in background sottrae comunque risorse.',
      'Non riguarda la cache del SO.',
      'Occorre anche copiare le pagine valide.',
    ],
  ],
  [
    2,
    'Che cos’è la write amplification?',
    'Il rapporto tra i dati effettivamente scritti sulla flash e quelli richiesti dall’host: valori maggiori di uno indicano scritture interne extra',
    [
      'Il rapporto tra dati letti e dati scritti dall’applicazione',
      'L’aumento di tensione necessario per scrivere una cella',
      'La compressione dei dati prima della scrittura',
    ],
    'La garbage collection e la riorganizzazione interna fanno scrivere sulla flash più dati di quelli inviati dall’host.',
    [
      'Non è un rapporto lettura/scrittura.',
      'Non riguarda la tensione elettrica.',
      'La compressione ridurrebbe le scritture.',
    ],
  ],
  [
    3,
    'Quale fattore tende ad aumentare la write amplification?',
    'Avere pochi blocchi liberi e molte pagine valide da spostare durante la garbage collection',
    [
      'Disporre di molto spazio libero inutilizzato',
      'Scrivere solo in modo rigorosamente sequenziale e con TRIM attivo e con molto spazio riservato',
      'Usare celle SLC invece di TLC',
    ],
    'Se i blocchi da ripulire contengono molti dati validi, bisogna copiarne molti per ogni blocco liberato.',
    [
      'Più spazio libero riduce la copia.',
      'Il pattern sequenziale tende a ridurla.',
      'Il tipo di cella non determina il rapporto di copia.',
    ],
  ],
  [
    1,
    'Che cos’è il wear leveling?',
    'La distribuzione uniforme delle cancellazioni tra i blocchi, per evitare che alcuni si usurino prima degli altri',
    [
      'La riduzione della temperatura di funzionamento dell’SSD',
      'L’ordinamento delle richieste in base alla posizione della testina e ridurre così il tempo di spostamento del braccio',
      'La compressione dei dati per risparmiare spazio',
    ],
    'Poiché ogni blocco sopporta un numero limitato di cicli P/E, l’FTL sposta le scritture sui blocchi meno usurati.',
    ['Non riguarda la temperatura.', 'Gli SSD non hanno testine.', 'Non comprime i dati.'],
  ],
  [
    2,
    'Perché serve anche spostare dati statici (poco modificati) nel wear leveling?',
    'Perché i blocchi con dati statici resterebbero poco usurati mentre gli altri raggiungerebbero presto il limite di cicli',
    [
      'Perché i dati statici sono più soggetti a errori di lettura',
      'Perché il TRIM funziona solo su dati modificati',
      'Perché i blocchi statici non possono essere letti',
    ],
    'Spostando i dati statici su blocchi più usurati si rimettono in circolazione i blocchi poco consumati.',
    [
      'Il motivo è l’uniformità dell’usura.',
      'TRIM non ha questo vincolo.',
      'I dati statici si leggono normalmente.',
    ],
  ],
  [
    1,
    'A che cosa serve il comando TRIM?',
    'A informare l’SSD che certi blocchi logici non contengono più dati utili, così la garbage collection non li copia',
    [
      'A cancellare immediatamente e fisicamente tutto il contenuto del disco per prepararlo a un nuovo utilizzo da parte del SO',
      'A ridurre la dimensione di un file sul file system',
      'A ordinare le richieste in coda per ridurre il seek',
    ],
    'Dopo la cancellazione di un file, il file system non avvisa il dispositivo; TRIM colma questa lacuna e riduce l’amplificazione.',
    [
      'Non cancella tutto il disco.',
      'Non modifica la dimensione dei file.',
      'Non ha a che fare con lo scheduling.',
    ],
  ],
  [
    2,
    'Perché senza TRIM un SSD può peggiorare le prestazioni nel tempo?',
    'Perché considera ancora valide pagine di file cancellati e le copia inutilmente durante la garbage collection',
    [
      'Perché la mapping table viene azzerata a ogni cancellazione e l’intero contenuto va ricostruito da zero ogni volta',
      'Perché le celle perdono il contenuto dopo un certo tempo',
      'Perché il SO è costretto a usare lo scheduler FCFS',
    ],
    'Il firmware non sa che i dati non servono più: li tratta come validi, restringendo lo spazio recuperabile.',
    [
      'La tabella non si azzera.',
      'Non è un problema di ritenzione.',
      'Lo scheduler non è collegato.',
    ],
  ],
  [
    2,
    'Che cos’è l’over-provisioning?',
    'La capacità flash nascosta all’utente, riservata all’FTL per garbage collection e wear leveling',
    [
      'L’assegnazione di più processi di quanti l’SSD riesca a gestire',
      'La copia di ogni scrittura su due SSD diversi',
      'L’allocazione di una cache di grandi dimensioni nella RAM del SO per velocizzare le scritture dell’SSD',
    ],
    'Più spazio di riserva significa più blocchi liberi disponibili, quindi minore write amplification e prestazioni più stabili.',
    [
      'Non riguarda i processi.',
      'Quello è il mirroring.',
      'Si tratta di capacità interna, non di RAM.',
    ],
  ],
  [
    3,
    'Quale effetto ha un aumento dell’over-provisioning?',
    'Riduce la capacità utilizzabile ma abbassa la write amplification e migliora la durata',
    [
      'Aumenta la capacità visibile e la write amplification in modo significativo, per via della tabella più grande',
      'Non ha effetti, perché la flash non si consuma',
      'Aumenta la durata ma peggiora la latenza di lettura',
    ],
    'Con più spazio libero la garbage collection trova blocchi con poche pagine valide, copiando meno.',
    [
      'La capacità visibile non cresce.',
      'La flash si consuma con i cicli P/E.',
      'Non peggiora la latenza di lettura.',
    ],
  ],
  [
    2,
    'Perché gli algoritmi di scheduling basati sulla distanza tra tracce, come SSTF e SCAN, hanno poco senso su un SSD?',
    'Perché non c’è testina né movimento meccanico: la posizione del blocco non incide sul tempo di accesso',
    [
      'Perché gli SSD non possono avere una coda di richieste',
      'Perché l’ordinamento delle richieste riduce il tempo di cancellazione dei blocchi e quindi il consumo energetico',
      'Perché gli SSD richiedono scheduler che massimizzano la distanza dei blocchi',
    ],
    'Per SSD e NVMe contano parallelismo e bassa latenza; ordinare per posizione è inutile e può solo aggiungere overhead.',
    [
      'Hanno anzi code multiple.',
      'L’ordinamento non cambia il costo di cancellazione.',
      'Nessuno scheduler cerca di massimizzare le distanze.',
    ],
  ],
  [
    1,
    'Che cosa fa lo scheduler none (noop) di Linux?',
    'Inoltra le richieste quasi senza riordinarle, lasciando il compito al dispositivo',
    [
      'Ordina le richieste per minimizzare lo spostamento della testina',
      'Garantisce a ogni processo una quota di banda proporzionale',
      'Assegna ad ogni richiesta una scadenza e la serve entro quel termine stabilito dal driver per ogni processo',
    ],
    'Con dispositivi veloci e con molte code, come NVMe, è la scelta con minor overhead.',
    ['Quello descrive un algoritmo di tipo elevatore.', 'Quello è BFQ.', 'Quello è mq-deadline.'],
  ],
  [
    2,
    'Qual è l’idea di mq-deadline?',
    'Ogni richiesta ha una scadenza e lo scheduler ordina per posizione ma evita la starvation servendo prima quelle in scadenza',
    [
      'Serve ogni processo in modo proporzionale al suo peso di banda',
      'Non riordina nulla e passa tutto al dispositivo',
      'Regola dinamicamente la profondità di coda in base alla latenza misurata',
    ],
    'Le letture hanno scadenze più brevi delle scritture: la scadenza limita l’attesa massima di ogni richiesta.',
    ['Quello è BFQ.', 'Quello è none.', 'Quello è Kyber.'],
  ],
  [
    2,
    'Qual è l’obiettivo di BFQ (budget fair queueing)?',
    'Garantire equità e bassa latenza per i processi interattivi, assegnando a ciascuno un budget di servizio',
    [
      'Massimizzare l’uso dell’SSD ignorando le priorità dei processi',
      'Disattivare l’ordinamento delle richieste per dispositivi flash',
      'Tentare di raggiungere la minima distanza della testina in ogni caso anche a scapito dei processi interattivi',
    ],
    'BFQ ha più overhead, ma offre buona reattività su dischi lenti e su desktop con carichi misti.',
    [
      'L’equità tra processi è proprio il suo scopo.',
      'Quella è la logica di none.',
      'La distanza della testina non è l’obiettivo principale.',
    ],
  ],
  [
    2,
    'Quale idea caratterizza lo scheduler Kyber?',
    'Limita la profondità delle code per tipo di richiesta in modo da rispettare obiettivi di latenza su dispositivi veloci',
    [
      'Ordina le richieste in base a un’ascensore bidirezionale',
      'Assegna un budget di settori a ogni processo',
      'Serve le richieste in ordine strettamente FCFS e senza controlli',
    ],
    'Kyber è leggero e pensato per SSD veloci: regola il numero di richieste in volo per rispettare latenze obiettivo.',
    ['Non è un algoritmo a elevatore.', 'Quello è BFQ.', 'Non è un semplice FCFS.'],
  ],
  [
    3,
    'Quale scelta di scheduler è più ragionevole per un SSD NVMe ad alte prestazioni?',
    'none o Kyber, con basso overhead e il dispositivo che gestisce il parallelismo',
    [
      'BFQ, perché ottimizza i movimenti della testina',
      'Un elevatore con C-SCAN, perché riduce i tempi di seek meccanici tra le pagine flash',
      'FCFS con coda singola per evitare il parallelismo',
    ],
    'Con NVMe, che offre più code, l’overhead dello scheduler diventa un collo di bottiglia: meglio non riordinare o farlo molto poco.',
    [
      'BFQ è più pesante e non guarda alle testine.',
      'Non esistono seek in un SSD.',
      'Il parallelismo è un vantaggio da sfruttare.',
    ],
  ],
  [
    3,
    'Quale scheduler conviene su un hard disk rotazionale con carico desktop interattivo e processi in concorrenza?',
    'BFQ o mq-deadline, che riordinano le richieste e garantiscono equità o scadenze',
    [
      'none, perché i dischi riordinano da soli ogni richiesta con precisione e non serve altro',
      'Nessuno, perché l’ordine non influisce mai sui tempi di un hard disk',
      'Kyber, perché i dischi magnetici hanno code parallele molto profonde',
    ],
    'Su dischi lenti l’ordinamento riduce i seek e l’equità evita che un processo monopolizzi l’accesso.',
    [
      'Il disco non può sostituire del tutto lo scheduler.',
      'Nel disco l’ordine ha grande influenza sul seek.',
      'Kyber è pensato per dispositivi veloci.',
    ],
  ],
  [
    2,
    'Perché lo scheduling nel kernel (multi-queue) è stato ripensato con l’arrivo di SSD veloci?',
    'Perché una singola coda protetta da un lock diventava un collo di bottiglia con dispositivi a molte code e alto numero di operazioni al secondo',
    [
      'Perché gli SSD non accettano richieste dal kernel',
      'Perché le richieste non possono più essere ordinate',
      'Perché la memoria virtuale non funziona con la flash',
    ],
    'Le code per CPU e per dispositivo (blk-mq) riducono la contesa e consentono di sfruttare il parallelismo.',
    [
      'Il kernel invia normalmente richieste all’SSD.',
      'Possono ancora essere ordinate, ma non è utile.',
      'Non c’è relazione con la memoria virtuale.',
    ],
  ],
  [
    2,
    'Quale vantaggio ha l’I/O merging anche su un SSD?',
    'Riduce il numero di richieste e l’overhead per comando, anche se non c’è seek da evitare',
    [
      'Elimina la necessità del TRIM',
      'Rende inutile la mapping table',
      'Evita completamente la cancellazione dei blocchi e ne azzera il consumo di cicli P/E nel tempo',
    ],
    'Meno richieste significa meno overhead di gestione e comandi più grandi, più adatti alla flash.',
    [
      'TRIM ha scopo diverso.',
      'La mapping table serve comunque.',
      'Le cancellazioni restano necessarie.',
    ],
  ],
];

export const BANK: BankItem[] = ROWS.map(
  ([difficulty, stem, answer, distractors, explanation, notes, extra], i) => ({
    id: `b:4.3:${String(i + 1).padStart(3, '0')}`,
    kind: 'ssd.teoria',
    difficulty,
    stem,
    answer,
    distractors,
    explanation,
    notes,
    ...(extra ?? {}),
    sourceRef: 'Lez. 4.3',
  }),
);
