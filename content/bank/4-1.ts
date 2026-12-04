// Banca di teoria, Lez. 4.1: dispositivi di I/O, polling, interrupt, DMA, driver, bus.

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
    'Quali sono le due componenti essenziali di un dispositivo di I/O nel modello canonico?',
    'L’interfaccia visibile al SO (registri) e la parte interna che realizza la funzione del dispositivo',
    [
      'Il driver e il file system, che collaborano per esporre il dispositivo ai processi utente, attraverso le chiamate di sistema',
      'La cache e il bus, che trasferiscono i dati tra CPU e memoria principale',
      'Il kernel e lo scheduler, che decidono quando attivare il dispositivo',
    ],
    'Il dispositivo canonico offre un’interfaccia di registri e nasconde una struttura interna (microcontrollore, memoria, chip specifici).',
    [
      'Driver e file system sono software del SO, non parti del dispositivo.',
      'Cache e bus non descrivono il dispositivo.',
      'Kernel e scheduler sono componenti del SO.',
    ],
  ],
  [
    1,
    'Nel dispositivo canonico, a che cosa serve il registro di status?',
    'A permettere al SO di leggere lo stato corrente del dispositivo, per esempio se è occupato',
    [
      'A contenere i dati da trasferire verso il dispositivo',
      'A ricevere il comando che il SO vuole far eseguire',
      'A indicare l’indirizzo di memoria dove trasferire i dati via DMA prima dell’inizio del trasferimento stesso',
    ],
    'Lo status è letto dal SO per conoscere lo stato; il comando si scrive nel registro command e i dati passano dal registro data.',
    [
      'Questo è il ruolo del registro data.',
      'Questo è il ruolo del registro command.',
      'L’indirizzo del buffer non è un registro canonico di status.',
    ],
  ],
  [
    1,
    'Nel protocollo base con polling, che cosa fa la CPU mentre il dispositivo esegue la richiesta?',
    'Legge ripetutamente il registro di status finché il dispositivo non risulta libero',
    [
      'Si sospende e attende che il dispositivo la risvegli con un’interruzione, lasciando la CPU ad altri processi',
      'Esegue altri processi mentre il dispositivo lavora',
      'Copia i dati nel buffer del disco tramite un controllore DMA',
    ],
    'Il polling è attesa attiva: la CPU spreca cicli a controllare lo stato.',
    [
      'Questo descrive l’approccio a interrupt.',
      'Con polling puro la CPU resta occupata a controllare.',
      'Il DMA è un meccanismo diverso dal polling.',
    ],
  ],
  [
    1,
    'Qual è il vantaggio principale dell’I/O guidato da interrupt rispetto al polling?',
    'Permette di sovrapporre calcolo e I/O: la CPU esegue altro mentre il dispositivo lavora',
    [
      'Elimina del tutto il costo dei cambi di contesto',
      'Garantisce latenza minore anche per i dispositivi velocissimi e per qualunque tipo di carico di lavoro',
      'Evita di dover scrivere un driver per il dispositivo',
    ],
    'Con gli interrupt il processo richiedente viene messo in attesa e la CPU passa a un altro; al termine l’interrupt riattiva il processo.',
    [
      'L’interrupt comporta invece un cambio di contesto e la gestione dell’handler.',
      'Per dispositivi molto veloci l’interrupt può costare più del polling.',
      'Il driver serve comunque.',
    ],
  ],
  [
    2,
    'Quando il polling può essere preferibile agli interrupt?',
    'Quando il dispositivo è così veloce che la richiesta termina quasi subito',
    [
      'Quando il dispositivo è lento e la CPU ha molti altri processi da eseguire',
      'Quando il dispositivo genera richieste con tempi del tutto imprevedibili e lunghi',
      'Quando si vuole massimizzare il numero di processi in esecuzione',
    ],
    'Se l’operazione dura meno del costo di sospendere il processo e gestire l’interrupt, conviene attendere attivamente.',
    [
      'Con dispositivi lenti il polling spreca molta CPU.',
      'Con attese lunghe il polling è dispendioso.',
      'Il polling non aumenta l’utilizzo della CPU per altri processi.',
    ],
  ],
  [
    2,
    'Che cos’è il livelock da interrupt?',
    'Una situazione in cui la CPU spende quasi tutto il tempo a gestire interrupt e non fa progredire i processi utente',
    [
      'Un blocco circolare in cui due processi attendono ciascuno una risorsa dell’altro, senza che nessuno dei due possa procedere',
      'La perdita di un interrupt perché il dispositivo ne genera due contemporaneamente',
      'L’attesa infinita di un processo che non viene mai scelto dallo scheduler',
    ],
    'Con un flusso molto intenso di interrupt (per esempio pacchetti di rete) la CPU è saturata dagli handler: un approccio ibrido o il polling aiuta.',
    [
      'Questo è un deadlock.',
      'Non è una perdita di interrupt, ma un sovraccarico dovuto a troppi interrupt.',
      'Questa è starvation.',
    ],
  ],
  [
    2,
    'Che cosa si intende per approccio ibrido nella gestione dell’I/O?',
    'Fare polling per un breve intervallo e, se il dispositivo non ha finito, passare all’attesa con interrupt',
    [
      'Usare il DMA per i dati e il polling per i comandi in modo permanente',
      'Alternare un interrupt e una richiesta di polling a ogni singolo byte',
      'Usare interrupt per i dispositivi di input e polling per quelli di output, scegliendo in base alla direzione dei dati',
    ],
    'Se la richiesta è veloce il polling evita il costo dell’interrupt; se si protrae si cede la CPU e si aspetta l’interrupt.',
    [
      'Non è una combinazione fissa di DMA e polling.',
      'Non si alternano le due tecniche byte per byte.',
      'La scelta non dipende dalla direzione dei dati.',
    ],
  ],
  [
    2,
    'Che cos’è l’interrupt coalescing?',
    'Il dispositivo ritarda un po’ la notifica per raggruppare più completamenti in un solo interrupt',
    [
      'La CPU unisce più processi in uno solo per ridurre i cambi di contesto',
      'Il driver fonde i registri di status e command in un unico registro',
      'Il DMA unisce più trasferimenti piccoli in un unico trasferimento in memoria, riducendo il numero di richieste al bus',
    ],
    'Il coalescing riduce il numero di interrupt (e il loro costo) a prezzo di una latenza leggermente maggiore per ogni richiesta.',
    [
      'Riguarda le notifiche, non i processi.',
      'Non modifica i registri del dispositivo.',
      'Non riguarda il trasferimento dati.',
    ],
  ],
  [
    2,
    'Qual è lo svantaggio dell’interrupt coalescing?',
    'Aumenta la latenza con cui viene notificato un singolo completamento',
    [
      'Aumenta il numero di interrupt per ogni richiesta',
      'Impedisce l’uso del DMA',
      'Rende necessario il polling continuo del registro di status, annullando il vantaggio dell’interrupt',
    ],
    'Aspettare di raggruppare più eventi riduce il costo medio ma ritarda il primo evento.',
    [
      'Lo scopo è ridurre gli interrupt, non aumentarli.',
      'È compatibile con il DMA.',
      'Non richiede polling.',
    ],
  ],
  [
    1,
    'Nel programmed I/O (PIO), chi sposta i dati tra memoria e dispositivo?',
    'La CPU stessa, scrivendo o leggendo i dati attraverso i registri del dispositivo',
    [
      'Un controllore DMA, senza coinvolgere la CPU',
      'Il disco, che accede direttamente alla memoria del processo senza passare dal kernel',
      'Lo scheduler di I/O, che gestisce le copie',
    ],
    'Con PIO la CPU esegue il trasferimento parola per parola, sprecando tempo per operazioni banali.',
    [
      'Questo è il DMA.',
      'Il dispositivo non accede da solo alla memoria senza DMA.',
      'Lo scheduler ordina le richieste, non copia i dati.',
    ],
  ],
  [
    1,
    'Qual è il problema del PIO per trasferimenti di grandi quantità di dati?',
    'La CPU è occupata a copiare i dati invece di eseguire lavoro utile',
    [
      'Il dispositivo non riesce a ricevere dati',
      'La memoria virtuale viene disabilitata durante il trasferimento e i processi si bloccano',
      'È necessario un driver diverso per ogni singolo byte',
    ],
    'Il costo del trasferimento ricade interamente sulla CPU: il DMA nasce per sollevarla da questo compito.',
    [
      'Il dispositivo li riceve, ma a spese della CPU.',
      'La memoria virtuale non è coinvolta.',
      'Non c’è alcun driver per byte.',
    ],
  ],
  [
    1,
    'Che cos’è il DMA (Direct Memory Access)?',
    'Un componente che trasferisce dati tra dispositivo e memoria senza che la CPU copi ogni parola',
    [
      'Una tecnica per leggere più velocemente il registro di status, riducendo i cicli sprecati dal driver',
      'Un tipo di memoria cache integrata nel disco',
      'Un algoritmo di scheduling per le richieste di disco',
    ],
    'Il SO indica al DMA dove sono i dati e quanti sono; il controllore esegue la copia e avvisa con un interrupt a fine trasferimento.',
    [
      'Il DMA non riguarda il polling dello status.',
      'Non è una cache.',
      'Non è un algoritmo di scheduling.',
    ],
  ],
  [
    2,
    'Come viene notificato il SO quando un trasferimento DMA è terminato?',
    'Con un interrupt generato dal controllore DMA',
    [
      'Con un segnale inviato dal processo utente al kernel',
      'Il SO interroga la memoria finché non cambia il valore del buffer',
      'Con una chiamata di sistema eseguita dal dispositivo',
    ],
    'Il DMA lavora in autonomia e, al termine, segnala il completamento con un interrupt; la CPU intanto esegue altro.',
    [
      'Il processo utente è sospeso, non può avvisare nessuno.',
      'Non esiste un controllo di questo tipo sul buffer.',
      'I dispositivi non effettuano system call.',
    ],
  ],
  [
    2,
    'Quale sequenza descrive correttamente una lettura da disco con DMA e interrupt?',
    'Il driver programma il DMA, il processo viene sospeso, il DMA copia i dati e al termine l’interrupt riattiva il processo',
    [
      'Il processo copia i dati dal disco, poi il DMA avvisa il driver con un polling, quindi il kernel riattiva il processo in attesa',
      'Il DMA copia i dati e la CPU li legge parola per parola per verificarli',
      'Il driver attende in polling la fine, poi avvia il DMA che copia i dati',
    ],
    'Durante la copia la CPU è libera di eseguire altri processi; il completamento è segnalato dall’interrupt.',
    [
      'L’ordine dei ruoli è invertito.',
      'La CPU non rilegge i dati: sarebbe di nuovo PIO.',
      'Il DMA va programmato prima che il trasferimento possa avvenire.',
    ],
  ],
  [
    1,
    'Come funziona l’I/O memory-mapped?',
    'I registri del dispositivo sono mappati in indirizzi di memoria e si accedono con normali load e store',
    [
      'Ogni dispositivo ha una propria memoria virtuale privata nel kernel',
      'I dati del dispositivo sono sempre copiati in un file su disco',
      'I registri sono accessibili solo tramite chiamate di sistema dedicate, eseguite sempre in modalità kernel dal SO',
    ],
    'Con l’I/O mappato in memoria non servono istruzioni speciali: le stesse istruzioni di accesso alla memoria raggiungono i registri.',
    [
      'Non riguarda la memoria virtuale.',
      'Non si creano file.',
      'Si usano normali istruzioni di accesso, non system call.',
    ],
  ],
  [
    1,
    'Come funziona l’alternativa con istruzioni di I/O esplicite (per esempio in/out)?',
    'La CPU usa istruzioni privilegiate dedicate che indicano la porta del dispositivo',
    [
      'La CPU usa istruzioni di load e store verso indirizzi speciali della memoria, senza istruzioni dedicate',
      'Il SO copia i registri in un buffer usando il DMA',
      'Il dispositivo esegue le istruzioni al posto della CPU',
    ],
    'Le istruzioni esplicite fanno riferimento a uno spazio di indirizzi di porte distinto e sono privilegiate, quindi eseguibili solo dal kernel.',
    [
      'Questo è l’I/O memory-mapped.',
      'Il DMA non c’entra con l’accesso ai registri.',
      'Il dispositivo non esegue istruzioni della CPU.',
    ],
  ],
  [
    2,
    'Perché le istruzioni di I/O esplicite devono essere privilegiate?',
    'Perché un processo utente non deve poter pilotare direttamente i dispositivi',
    [
      'Perché sono troppo lente per essere usate in modalità utente',
      'Perché la memoria virtuale non permette di raggiungere le porte',
      'Perché i dispositivi accettano solo comandi dal bootloader',
    ],
    'Il controllo dei dispositivi è riservato al kernel per protezione e isolamento tra processi.',
    [
      'Il motivo è la protezione, non la velocità.',
      'Non è un limite della memoria virtuale.',
      'Il bootloader non c’entra.',
    ],
  ],
  [
    1,
    'Qual è il ruolo del device driver?',
    'Incapsulare i dettagli del dispositivo specifico e offrire al resto del SO un’interfaccia generica',
    [
      'Eseguire i programmi utente in modalità protetta',
      'Gestire la memoria virtuale dei processi che usano il dispositivo e proteggerne gli spazi di indirizzi',
      'Sostituire il file system nell’organizzazione dei dati su disco',
    ],
    'Il driver è software del kernel che conosce i registri e il protocollo del dispositivo, così che i livelli superiori restano indipendenti dall’hardware.',
    [
      'Non è il suo compito.',
      'Non gestisce la memoria virtuale.',
      'Il file system lavora sopra il driver, non al suo posto.',
    ],
  ],
  [
    2,
    'Quale vantaggio offre l’astrazione fornita dai driver al file system?',
    'Il file system può operare su dispositivi diversi senza conoscerne i dettagli',
    [
      'Il file system può accedere direttamente ai registri di ogni disco per ottenere prestazioni migliori',
      'Il file system diventa indipendente dal kernel',
      'Il file system non ha più bisogno di buffer o cache',
    ],
    'Lo stack di I/O stratifica applicazione, file system, livello a blocchi generico, driver e hardware; i livelli alti usano un’interfaccia uniforme.',
    [
      'Se accedesse direttamente ai registri non ci sarebbe astrazione.',
      'Il file system rimane parte del kernel.',
      'Le cache restano utili.',
    ],
  ],
  [
    2,
    'Qual è lo svantaggio dell’astrazione dei driver con interfaccia generica?',
    'Le funzionalità peculiari di un dispositivo possono non essere sfruttabili tramite l’interfaccia comune',
    [
      'Ogni dispositivo richiede un kernel diverso',
      'Le operazioni di I/O diventano sempre sincrone',
      'Il dispositivo non può più usare interrupt',
    ],
    'Un’interfaccia generica nasconde i dettagli, ma può anche nascondere capacità specifiche; per questo esistono canali di controllo dedicati.',
    [
      'Il kernel resta unico.',
      'Non cambia la modalità sincrona o asincrona.',
      'Gli interrupt restano utilizzabili.',
    ],
  ],
  [
    3,
    'Perché i driver sono spesso la parte del SO con più difetti?',
    'Perché sono molto numerosi, scritti spesso da terzi ed eseguiti con i privilegi del kernel',
    [
      'Perché devono essere ricompilati a ogni avvio del sistema',
      'Perché i dispositivi non hanno specifiche documentate e il loro uso è impossibile',
      'Perché il codice dei driver gira solo in modalità utente',
    ],
    'Un bug in un driver eseguito in modalità kernel può compromettere l’intero sistema.',
    [
      'Non è necessario ricompilarli ad ogni avvio.',
      'Le specifiche esistono; il problema è la quantità di codice.',
      'Gran parte dei driver è in modalità kernel.',
    ],
  ],
  [
    2,
    'Perché i computer usano una gerarchia di bus invece di un unico bus per tutto?',
    'Perché i bus più vicini alla CPU devono essere molto veloci, mentre per i dispositivi lenti bastano bus più economici e lunghi',
    [
      'Perché un solo bus non potrebbe trasportare indirizzi e dati',
      'Perché ogni dispositivo usa un protocollo identico ma una frequenza diversa',
      'Perché la CPU non può essere collegata a più di un dispositivo per volta',
    ],
    'Velocità, lunghezza fisica e costo sono in conflitto: memoria e grafica stanno su bus rapidi, i dispositivi periferici su bus più lenti.',
    [
      'Un bus trasporta entrambi.',
      'I protocolli dei bus sono diversi.',
      'Più dispositivi possono essere collegati tramite i bridge.',
    ],
  ],
  [
    2,
    'In una gerarchia di bus tipica, quale collocazione è più plausibile?',
    'La memoria su un bus veloce vicino alla CPU e i dischi o i dispositivi USB su bus periferici più lenti',
    [
      'I dischi sullo stesso bus della memoria e la CPU su un bus periferico',
      'I dispositivi USB direttamente sul bus di memoria',
      'Tutti i dispositivi su un unico bus con la stessa banda',
    ],
    'Il bus di memoria è il più veloce; i dispositivi di I/O sono collegati tramite bus a velocità decrescente.',
    [
      'La CPU è collegata al bus più veloce.',
      'I dispositivi USB sono lenti e stanno sui bus periferici.',
      'Un bus unico non rispetta la differenza di requisiti.',
    ],
  ],
  [
    3,
    'Un dispositivo di rete riceve moltissimi piccoli pacchetti e l’uso della CPU è quasi tutto per gestire gli interrupt. Quale contromisura è appropriata?',
    'Passare a polling periodico o a interrupt coalescing per ridurre il numero di interruzioni gestite',
    [
      'Disattivare il DMA, così la CPU controlla ogni pacchetto',
      'Aumentare la priorità dell’handler per terminare prima ogni interrupt',
      'Passare a istruzioni di I/O esplicite al posto del memory-mapped',
    ],
    'Il problema è il numero di interrupt: ridurlo (coalescing o polling) restituisce tempo ai processi utente.',
    [
      'Senza DMA la CPU lavora ancora di più.',
      'Un handler più prioritario peggiora la sottrazione di CPU ai processi utente.',
      'Il metodo di accesso ai registri non cambia il numero di interrupt.',
    ],
  ],
  [
    3,
    'Un trasferimento molto piccolo (pochi byte) verso un dispositivo veloce: quale scelta è più sensata?',
    'PIO con polling, perché il costo di configurare DMA e interrupt supera il beneficio',
    [
      'DMA con interrupt, perché è sempre la soluzione più efficiente',
      'DMA con polling su ogni singolo byte trasferito',
      'Interrupt coalescing con ritardo di diversi millisecondi',
    ],
    'Il DMA ha un costo fisso di programmazione e di gestione dell’interrupt: conviene per trasferimenti grandi, non per pochi byte.',
    [
      '«Sempre» è falso: il costo fisso conta.',
      'Il polling per byte non è utile con DMA.',
      'Un ritardo lungo penalizzerebbe la latenza.',
    ],
  ],
  [
    3,
    'Quale affermazione sul rapporto tra DMA e interrupt è corretta?',
    'Il DMA riduce il lavoro della CPU per la copia dei dati, ma l’interrupt di fine trasferimento resta comunque necessario',
    [
      'Il DMA rende superflui gli interrupt, perché il controllore avvisa il processo direttamente',
      'Con DMA la CPU deve comunque copiare ogni parola, ma lo fa più velocemente',
      'Il DMA funziona solo per dispositivi che usano il polling',
    ],
    'Il DMA elimina la copia da parte della CPU, ma la notifica del completamento avviene normalmente tramite interrupt.',
    [
      'Il controllore avvisa la CPU con un interrupt, non il processo.',
      'La copia non è fatta dalla CPU.',
      'Non c’è questa restrizione.',
    ],
  ],
  [
    1,
    'Cos’è un dispositivo a blocchi, rispetto a uno a caratteri?',
    'Uno che trasferisce dati in blocchi di dimensione fissa e permette l’accesso a un blocco qualsiasi, come un disco',
    [
      'Uno che trasferisce un flusso di byte in ordine sequenziale, come una tastiera',
      'Uno che non può usare il DMA',
      'Uno che richiede sempre il polling',
    ],
    'I dischi sono dispositivi a blocchi con accesso diretto; le tastiere e le porte seriali sono a caratteri.',
    [
      'Questo descrive un dispositivo a caratteri.',
      'Il DMA è usato proprio dai dispositivi a blocchi.',
      'Anche i dispositivi a blocchi usano interrupt.',
    ],
  ],
];

export const BANK: BankItem[] = ROWS.map(
  ([difficulty, stem, answer, distractors, explanation, notes, extra], i) => ({
    id: `b:4.1:${String(i + 1).padStart(3, '0')}`,
    kind: 'io.teoria',
    difficulty,
    stem,
    answer,
    distractors,
    explanation,
    notes,
    ...(extra ?? {}),
    sourceRef: 'Lez. 4.1',
  }),
);
