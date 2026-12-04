// Banca di teoria, Lez. 3.3: variabili di condizione (wait/signal, Mesa vs Hoare, produttore/consumatore, broadcast) e bug tipici.

import type { BankItem, Difficulty } from '../../src/engine/question';

type Extra = Pick<BankItem, 'fixedOrder' | 'answerPos'>;
type Kind = 'cv.teoria' | 'cv.bug';

/** Sezione di teoria (content/theory) più pertinente per ogni quesito. */
const REF: Record<number, string> = {
  1: '3-3#cv-concetto',
  2: '3-3#api-cv',
  3: '3-3#api-cv',
  4: '3-3#api-cv',
  5: '3-3#wait-e-mutex',
  6: '3-3#wait-e-mutex',
  7: '3-3#ciclo-while',
  8: '3-3#mesa-hoare',
  9: '3-3#mesa-hoare',
  10: '3-3#stato-condiviso',
  11: '3-3#stato-condiviso',
  12: '3-3#produttore-consumatore',
  13: '3-3#produttore-consumatore',
  14: '3-3#produttore-consumatore',
  15: '3-3#broadcast',
  16: '3-3#broadcast',
  17: '3-3#ciclo-while',
  18: '3-3#wait-e-mutex',
  19: '3-3#api-cv',
  20: '3-3#cv-concetto',
  21: '3-3#ciclo-while',
  22: '3-3#broadcast',
  23: '3-3#stato-condiviso',
  24: '3-3#ciclo-while',
  25: '3-3#stato-condiviso',
  26: '3-3#produttore-consumatore',
  27: '3-3#stato-condiviso',
  28: '3-3#wait-e-mutex',
  29: '3-3#produttore-consumatore',
  30: '3-3#broadcast',
  31: '3-3#wait-e-mutex',
  32: '3-3#stato-condiviso',
};

function q(
  n: number,
  kind: Kind,
  difficulty: Difficulty,
  stem: string,
  answer: string,
  distractors: BankItem['distractors'],
  explanation: string,
  notes?: BankItem['notes'],
  extra: Extra = {},
): BankItem {
  return {
    id: `b:3.3:${String(n).padStart(3, '0')}`,
    kind,
    difficulty,
    stem,
    answer,
    distractors,
    explanation,
    ...(notes ? { notes } : {}),
    ...extra,
    theoryRef: REF[n],
    sourceRef: 'Lez. 3.3',
  };
}

/** Racchiude un frammento C in un blocco di codice markdown. */
function code(...lines: string[]): string {
  return '```c\n' + lines.join('\n') + '\n```';
}

const T: Kind = 'cv.teoria';
const B: Kind = 'cv.bug';

export const BANK: BankItem[] = [
  q(
    1,
    T,
    1,
    'Che cos’è una variabile di condizione?',
    'Una coda in cui i thread attendono che qualcosa cambi',
    [
      'Una variabile intera che memorizza se una certa condizione è vera o falsa',
      'Un lock speciale che consente l’accesso a più thread contemporaneamente',
      'Un contatore atomico che registra quanti thread hanno terminato il lavoro',
    ],
    'La variabile di condizione non contiene alcuno stato: è solo il punto di attesa. La condizione vera e propria è memorizzata in altre variabili, protette dal mutex.',
    [
      'Non memorizza valori: lo stato sta altrove.',
      'La mutua esclusione resta compito del mutex.',
      'Non conta nulla: è una coda.',
    ],
  ),
  q(
    2,
    T,
    1,
    'Che cosa fa la chiamata wait su una variabile di condizione?',
    'Sospende il thread chiamante, che attende di essere risvegliato da un signal',
    [
      'Risveglia uno dei thread in attesa sulla stessa identica variabile di condizione',
      'Acquisisce il mutex e lo mantiene fino alla fine del programma',
      'Elimina la variabile di condizione dopo avere atteso un tempo fisso',
    ],
    'Il thread passa in stato bloccato nella coda associata alla variabile, senza consumare CPU.',
    [
      'Quello è il compito di signal.',
      'Il mutex viene rilasciato, non mantenuto, durante l’attesa.',
      'La variabile non viene distrutta.',
    ],
  ),
  q(
    3,
    T,
    1,
    'Che cosa fa la chiamata signal?',
    'Risveglia un thread in attesa sulla variabile, se ce n’è almeno uno',
    [
      'Sospende il thread chiamante finché la condizione non diventa vera per lui',
      'Risveglia tutti i thread in attesa, in ordine di priorità',
      'Memorizza il segnale, così il primo wait successivo non si blocca',
    ],
    'signal ne sveglia al più uno. Se nessuno attende, l’effetto è nullo: il segnale non viene ricordato.',
    [
      'Quello è wait.',
      'Questo descrive broadcast, senza ordine garantito.',
      'Le variabili di condizione non hanno memoria dei segnali.',
    ],
  ),
  q(
    4,
    T,
    1,
    'Con quale altro oggetto si usa sempre una variabile di condizione?',
    'Con un mutex, che protegge lo stato su cui si basa la condizione',
    [
      'Con un file descriptor, per scrivere lo stato su disco',
      'Con una seconda variabile di condizione, per segnalare in modo reciproco',
      'Con un thread di sistema dedicato che controlla periodicamente la condizione',
    ],
    'Il mutex garantisce che il controllo e la modifica dello stato avvengano in modo atomico rispetto a wait e signal.',
    [
      'Non c’entra con il disco.',
      'Una sola variabile di condizione può bastare.',
      'Nessun controllore: ci pensano wait e signal.',
    ],
  ),
  q(
    5,
    T,
    2,
    'Che cosa fa pthread_cond_wait rispetto al mutex ricevuto come argomento?',
    'Lo rilascia e mette il thread a dormire in modo atomico, e lo riacquisisce prima di restituire il controllo',
    [
      'Lo mantiene acquisito per tutta l’attesa, in modo da proteggere la condizione',
      'Lo rilascia e lo lascia libero anche dopo il risveglio del thread',
      'Lo distrugge e ne crea uno nuovo al risveglio del thread',
    ],
    'Rilasciare il mutex permette ad altri di modificare lo stato; riacquisirlo al ritorno ripristina la protezione per il controllo successivo.',
    [
      'Così nessuno potrebbe mai cambiare la condizione.',
      'Al ritorno il thread riprende con il mutex acquisito.',
      'Il mutex non viene distrutto.',
    ],
  ),
  q(
    6,
    T,
    2,
    'Perché il rilascio del mutex e la sospensione in wait devono essere un’unica operazione atomica?',
    'Per evitare che un signal arrivi tra il rilascio e la sospensione e vada perso, lasciando il thread addormentato',
    [
      'Per impedire che due thread chiamino wait nello stesso momento sulla stessa variabile',
      'Per fare sì che il mutex risulti acquisito anche mentre il thread dorme',
      'Per ridurre il tempo di CPU richiesto dal cambio di contesto del thread',
    ],
    'Senza atomicità esisterebbe una finestra in cui il signaler non trova nessuno in attesa; il thread dormirebbe poi senza più risvegli.',
    [
      'Più thread possono attendere sulla stessa variabile.',
      'Durante il sonno il mutex è libero.',
      'Non è una questione di prestazioni.',
    ],
  ),
  q(
    7,
    T,
    2,
    'Perché la wait va messa dentro un ciclo while che ricontrolla la condizione?',
    'Perché al risveglio la condizione potrebbe non essere più vera, quindi va verificata di nuovo',
    [
      'Perché il thread svegliato viene eseguito sempre prima del thread che ha segnalato',
      'Perché wait restituisce subito il controllo e occorre ripetere la chiamata finché non ritorna davvero',
      'Perché il mutex viene rilasciato definitivamente dopo il primo ritorno da wait',
    ],
    'Nella semantica di Mesa, signal è solo un suggerimento: fra il signal e la ripresa del thread un altro può avere cambiato lo stato.',
    [
      'È il comportamento di Hoare, non di Mesa.',
      'wait si blocca davvero.',
      'Il mutex è riacquisito al ritorno.',
    ],
  ),
  q(
    8,
    T,
    2,
    'Che cosa caratterizza la semantica di Mesa per signal?',
    'Il thread svegliato diventa solo pronto, e il signaler prosegue la propria esecuzione',
    [
      'Il thread svegliato prende subito la CPU e il signaler viene sospeso',
      'Il thread svegliato acquisisce il mutex prima di ogni altro thread in coda sul sistema',
      'Il segnale viene conservato fino a quando qualcuno chiamerà wait',
    ],
    'Senza garanzie di esecuzione immediata, la condizione può cambiare prima che il thread riparta: da qui il ricontrollo in un while.',
    [
      'Questa è la semantica di Hoare.',
      'Il mutex va comunque riacquisito in competizione.',
      'Nessun segnale viene memorizzato.',
    ],
  ),
  q(
    9,
    T,
    2,
    'Che cosa garantirebbe la semantica di Hoare?',
    'Che il thread svegliato esegua subito dopo il signal, con la condizione ancora vera',
    [
      'Che il thread svegliato venga eseguito solo dopo tutti gli altri thread pronti del sistema',
      'Che signal sia ignorato se non ci sono thread in attesa, senza effetti',
      'Che ogni signal sveglia tutti i thread in attesa sulla variabile',
    ],
    'Con Hoare un if basterebbe, perché lo stato non cambia fra signal e ripresa. I sistemi reali adottano Mesa, più semplice da realizzare.',
    [
      'Non c’è alcuna attesa in coda.',
      'Questo vale in entrambe le semantiche.',
      'Quello è broadcast.',
    ],
  ),
  q(
    10,
    T,
    2,
    'Che cosa succede se si chiama signal quando nessun thread attende sulla variabile?',
    'Non succede nulla: il segnale non viene ricordato, e un wait successivo si bloccherà comunque',
    [
      'Il segnale viene accodato, e il primo wait successivo ritorna subito',
      'Il thread che ha segnalato viene sospeso fino all’arrivo di un waiter',
      'Il sistema segnala un errore e termina il programma in corso',
    ],
    'Per questo la condizione deve stare in una variabile di stato: chi arriva dopo la controlla e decide se attendere.',
    [
      'Questo comportamento appartiene ai semafori.',
      'Il signaler non si ferma.',
      'Non è un errore.',
    ],
  ),
  q(
    11,
    T,
    2,
    'Perché serve una variabile di stato oltre alla variabile di condizione?',
    'Perché la variabile di condizione non conserva informazioni di stato',
    [
      'Perché la variabile di condizione può contenere solo valori booleani',
      'Perché lo stato serve per scegliere quale thread deve essere risvegliato',
      'Perché il compilatore richiede una variabile per ogni chiamata a wait',
    ],
    'Senza stato, un thread arrivato dopo il signal non saprebbe che l’evento è già avvenuto e aspetterebbe all’infinito.',
    [
      'Non contiene alcun valore.',
      'La scelta dipende dal SO, non dallo stato.',
      'Non è un requisito di compilazione.',
    ],
  ),
  q(
    12,
    T,
    2,
    'Nel problema produttore/consumatore con buffer limitato, perché si usano due variabili di condizione?',
    'Per distinguere i thread che attendono buffer non pieno da quelli che attendono buffer non vuoto',
    [
      'Per assegnare a ogni produttore e consumatore una variabile personale',
      'Per evitare di dover usare il mutex sulle operazioni di inserimento e prelievo dal buffer circolare',
      'Per poter svegliare insieme tutti i thread con un unico signal',
    ],
    'Il produttore segnala i consumatori dopo aver inserito e il consumatore segnala i produttori dopo aver prelevato: ciascuno sveglia la categoria giusta.',
    [
      'Non è una per thread, ma per condizione.',
      'Il mutex serve comunque.',
      'Un signal sveglia un solo thread.',
    ],
  ),
  q(
    13,
    T,
    2,
    'In quale condizione un produttore deve attendere?',
    'Quando il buffer è pieno, finché un consumatore non libera almeno una posizione',
    [
      'Quando il buffer è vuoto, finché un consumatore non ne preleva tutto il contenuto',
      'Quando c’è più di un consumatore in attesa sulla stessa variabile',
      'Sempre, dopo ogni inserimento, per lasciare spazio agli altri produttori',
    ],
    'Il produttore ricontrolla in un while il numero di elementi e attende sulla variabile di condizione «non pieno».',
    [
      'Con buffer vuoto i produttori possono inserire.',
      'Il numero di consumatori non è rilevante.',
      'Non c’è motivo di attendere se c’è posto.',
    ],
  ),
  q(
    14,
    T,
    3,
    'Con una sola variabile di condizione per produttori e consumatori, quale scenario può bloccare tutti i thread?',
    'Il consumatore sveglia un altro consumatore, e tutti dormono',
    [
      'Un produttore segnala e sveglia sempre il consumatore che ha atteso di più',
      'Il mutex viene rilasciato due volte e un thread resta incastrato in wait',
      'I thread si risvegliano tutti insieme e il buffer supera la sua capacità',
    ],
    'Il signal non sa chi sveglia: se capita il thread sbagliato, nessuno rimette in moto la coppia e tutti dormono. Due variabili separate evitano il problema.',
    [
      'Svegliare il consumatore giusto non è un guasto.',
      'Un doppio rilascio è un altro tipo di errore.',
      'Con un while il buffer non si riempie oltre il limite.',
    ],
  ),
  q(
    15,
    T,
    2,
    'Che cosa fa broadcast rispetto a signal?',
    'Risveglia tutti i thread in attesa sulla variabile, che poi competono per il mutex',
    [
      'Risveglia un solo thread, scelto fra quelli con priorità più alta',
      'Risveglia tutti i thread e li esegue subito, in parallelo, senza alcun bisogno del mutex',
      'Memorizza il segnale per un numero prefissato di futuri wait',
    ],
    'I thread svegliati ricontrollano la condizione nel while: chi la trova falsa torna ad attendere.',
    [
      'Quello è signal, e la priorità non c’entra.',
      'Dovranno comunque riacquisire il mutex uno alla volta.',
      'Nessun segnale viene ricordato.',
    ],
  ),
  q(
    16,
    T,
    3,
    'Che cos’è una covering condition?',
    'Una condizione su cui si usa broadcast perché non si sa quali tra i thread in attesa possano proseguire',
    [
      'Una condizione che copre tutte le variabili di stato con un solo mutex',
      'Una condizione che il compilatore garantisce vera dopo ogni signal',
      'Una condizione che sveglia i thread nello stesso ordine in cui si sono sospesi',
    ],
    'È il caso in cui i waiter attendono per ragioni diverse (ad esempio quantità richieste differenti): si svegliano tutti e ciascuno verifica se può continuare.',
    [
      'Non si tratta di coprire variabili.',
      'Nessun compilatore garantisce la condizione.',
      'Non c’è garanzia di ordine.',
    ],
  ),
  q(
    17,
    T,
    2,
    'Può un thread tornare da wait senza che alcun signal sia stato eseguito?',
    'Sì, sono ammessi risvegli spuri, per questo la condizione va sempre ricontrollata',
    [
      'No, wait ritorna soltanto dopo un signal o un broadcast esplicito di un altro thread',
      'No, ma solo se il mutex viene mantenuto durante l’attesa',
      'Sì, ma solo quando il thread ha la priorità più alta',
    ],
    'La specifica consente risvegli spuri: il ciclo while rende il codice corretto anche in questo caso.',
    [
      'Lo standard non lo garantisce.',
      'Il mutex è rilasciato durante la wait.',
      'La priorità non c’entra.',
    ],
  ),
  q(
    18,
    T,
    3,
    'Che cosa accadrebbe se wait non rilasciasse il mutex prima di sospendere il thread?',
    'Nessun altro potrebbe modificare lo stato e fare il signal',
    [
      'Il signal verrebbe consegnato più volte allo stesso thread in attesa',
      'Il thread verrebbe svegliato subito, prima di qualunque signal',
      'Il sistema creerebbe automaticamente una seconda copia del mutex',
    ],
    'Chi deve cambiare la condizione deve prendere lo stesso mutex: se resta bloccato dal thread che dorme, si ha uno stallo.',
    [
      'Ogni signal è consegnato al più una volta.',
      'Non c’è risveglio autonomo.',
      'I mutex non si duplicano.',
    ],
  ),
  q(
    19,
    T,
    1,
    'Quali argomenti riceve pthread_cond_wait?',
    'La variabile di condizione e il mutex da rilasciare durante l’attesa',
    [
      'La variabile di condizione e il numero massimo di millisecondi da attendere',
      'Il mutex e il thread che dovrà inviare il segnale',
      'La variabile di stato e il valore atteso da confrontare',
    ],
    'Il mutex serve perché wait possa rilasciarlo e riacquisirlo; il controllo della condizione resta a carico del programmatore.',
    [
      'Non esiste un tempo fra gli argomenti.',
      'Il segnalatore non è indicato.',
      'Non confronta valori: lo fa il while.',
    ],
  ),
  q(
    20,
    T,
    2,
    'Perché una CV è preferibile allo spinning su una variabile per attendere un evento?',
    'Perché il thread in attesa dorme senza consumare CPU, e viene risvegliato quando l’evento si verifica',
    [
      'Perché elimina del tutto la necessità di un mutex sulle variabili condivise',
      'Perché garantisce che l’evento si verifichi prima della fine dell’attesa',
      'Perché permette di leggere le variabili senza rischi di race condition',
    ],
    'Con la CV l’attesa è passiva; il mutex resta necessario per proteggere lo stato.',
    [
      'Il mutex serve sempre.',
      'La CV non fa avvenire l’evento.',
      'Le race si evitano con il mutex.',
    ],
  ),
  q(
    21,
    T,
    3,
    'Con la semantica di Mesa, perché non basta un if per controllare la condizione prima di wait?',
    'Perché tra il signal e la ripresa un altro thread può avere consumato la risorsa, rendendo falsa la condizione',
    [
      'Perché if non può essere usato all’interno di una sezione critica protetta',
      'Perché wait non restituisce mai il controllo, quindi il test successivo non esiste',
      'Perché il thread svegliato non riacquisisce il mutex e deve richiederlo',
    ],
    'Il thread svegliato deve ancora riacquisire il mutex, e nel frattempo altri possono entrare e cambiare lo stato.',
    [
      'if è lecito ovunque.',
      'wait ritorna, dopo il risveglio.',
      'wait riacquisisce il mutex prima di ritornare.',
    ],
  ),
  q(
    22,
    T,
    3,
    'Quale inconveniente ha broadcast quando i thread in attesa sono molti?',
    'Risveglia anche thread che non possono proseguire, con cambi di contesto e competizione per il mutex',
    [
      'Fa perdere tutti i segnali successivi, finché il mutex non viene distrutto',
      'Viola la mutua esclusione, perché più thread tornano da wait insieme',
      'Impedisce ai thread svegliati di ricontrollare la condizione',
    ],
    'Il costo è lo spreco di lavoro; la correttezza resta salva perché i thread rientrano uno alla volta con il mutex e ricontrollano.',
    [
      'I segnali successivi non sono toccati.',
      'Il mutex serializza i rientri.',
      'Il while li fa ricontrollare.',
    ],
  ),
  q(
    23,
    T,
    3,
    'Un thread chiama wait ma la condizione è già vera al momento della chiamata, perché l’evento è avvenuto prima. Che cosa è mancato nel codice?',
    'Un controllo dello stato prima di chiamare wait',
    [
      'Un secondo signal, da inviare subito dopo il primo',
      'Il rilascio del mutex prima di controllare la condizione',
      'La distruzione della variabile di condizione dopo il primo signal',
    ],
    'Il signal passato non è ricordato: serve un ciclo while (stato non soddisfatto) wait, con lo stato modificato sotto mutex.',
    [
      'Un signal in più non basta: andrebbe perso come il primo.',
      'Il controllo va fatto con il mutex acquisito.',
      'Non si distrugge la variabile.',
    ],
  ),
  q(
    24,
    B,
    2,
    'Un centralino smista chiamate: ogni operatore esegue il frammento per prenderne una dalla coda di attesa.\n\n' +
      code(
        'pthread_mutex_lock(&mtx);',
        'if (in_attesa == 0)',
        '    pthread_cond_wait(&c_chiamata, &mtx);',
        'ch = togli_dalla_coda(&coda);',
        'in_attesa -= 1;',
        'pthread_mutex_unlock(&mtx);',
      ) +
      '\n\nQuale scenario mostra il difetto del codice?',
    'Un operatore svegliato trova la coda già svuotata da un altro e prende una chiamata inesistente',
    [
      'L’operatore tiene il mutex durante tutta l’attesa e il sistema non può accodare altre chiamate',
      'Il contatore in_attesa diventa sempre negativo, perché la wait lo decrementa da sola al risveglio',
      'La chiamata viene tolta prima del decremento del contatore, e questo rende l’accesso non atomico',
    ],
    'Con la semantica di Mesa il risveglio non garantisce che la condizione sia ancora vera: il test va ripetuto con while (in_attesa == 0).',
    [
      'La wait rilascia il mutex mentre l’operatore dorme.',
      'La wait non modifica il contatore.',
      'Lettura e decremento sono entrambi dentro la sezione critica.',
    ],
  ),
  q(
    25,
    B,
    2,
    'Un thread attende il completamento di un lavoro svolto da un altro.\n\n' +
      code(
        '/* thread in attesa */',
        'pthread_mutex_lock(&m);',
        'while (fatto == 0)',
        '    pthread_cond_wait(&c, &m);',
        'pthread_mutex_unlock(&m);',
        '',
        '/* thread che lavora */',
        'fatto = 1;',
        'pthread_cond_signal(&c);',
      ) +
      '\n\nQuale problema può causare la mancanza del lock nel secondo thread?',
    'Il signal può arrivare dopo che il primo thread ha letto fatto == 0 e prima che dorma, e il risveglio va perso',
    [
      'Il thread in attesa non riesce mai a leggere il valore di fatto, perché è protetto',
      'La variabile c viene distrutta dal signal e le wait successive falliscono',
      'Il while termina sempre al primo controllo, perché fatto è condivisa',
    ],
    'Modifica dello stato e signal devono avvenire con il mutex acquisito, in modo che il controllo e l’attesa dell’altro thread siano atomici rispetto a essi.',
    [
      'Il valore è leggibile; manca la protezione su una delle due parti.',
      'La variabile non viene distrutta.',
      'Il while controlla il valore reale, e non termina sempre.',
    ],
  ),
  q(
    26,
    B,
    2,
    'Un solo sportello serve i clienti; clienti e operatore usano la stessa variabile di condizione cv.\n\n' +
      code(
        '/* cliente */',
        'while (sportello_in_uso) pthread_cond_wait(&cv, &m);',
        'sportello_in_uso = 1; richiesta_pronta = 1;',
        'pthread_cond_signal(&cv);',
        '',
        '/* operatore */',
        'while (!richiesta_pronta) pthread_cond_wait(&cv, &m);',
        'richiesta_pronta = 0; sportello_in_uso = 0;',
        'pthread_cond_signal(&cv);',
      ) +
      '\n\nCon due clienti e un operatore, che cosa può accadere?',
    'Il signal del primo cliente sveglia il secondo, non l’operatore, e tutti restano in attesa',
    [
      'L’operatore elabora una richiesta mai presentata, perché il while viene saltato dal suo thread',
      'I due clienti occupano lo sportello insieme, perché il controllo del while non è atomico',
      'Il signal del primo cliente viene ricordato e porta l’operatore a elaborare due richieste',
    ],
    'Una sola variabile serve due condizioni diverse e signal non sceglie chi svegliare: servono due variabili, una per i clienti e una per l’operatore.',
    [
      'Il while ricontrolla la condizione ad ogni risveglio.',
      'Il controllo avviene con il mutex acquisito.',
      'I segnali non vengono ricordati.',
    ],
  ),
  q(
    27,
    B,
    2,
    'Un thread attende un evento che potrebbe essere già avvenuto.\n\n' +
      code(
        'pthread_mutex_lock(&m);',
        'pthread_cond_wait(&c, &m);',
        'usa_risultato();',
        'pthread_mutex_unlock(&m);',
      ) +
      '\n\nQuale caso causa un blocco permanente?',
    'Se l’altro thread ha già eseguito il signal prima di questa wait, nessuno risveglierà il thread',
    [
      'Se due thread chiamano wait in successione, il mutex non può essere acquisito dal secondo thread',
      'Se usa_risultato() dura troppo, il signal successivo viene eseguito comunque',
      'Se il mutex è già stato rilasciato da un altro thread prima del lock',
    ],
    'Manca una variabile di stato controllata in un while: senza di essa il thread non può sapere che l’evento è già successo.',
    [
      'Il mutex viene rilasciato da wait, quindi non è un problema.',
      'Il signal successivo non è l’origine del blocco.',
      'Il problema non nasce dal mutex.',
    ],
  ),
  q(
    28,
    B,
    1,
    'Considera il frammento.\n\n' +
      code('while (count == 0)', '    pthread_cond_wait(&non_vuoto, &m);', 'prendi();') +
      '\n\nQuale errore contiene rispetto all’uso corretto delle variabili di condizione?',
    'Il mutex m non è stato acquisito prima del controllo e della wait, quindi il controllo non è protetto',
    [
      'Il ciclo while va sostituito con un if, perché Mesa richiede un controllo singolo e non ripetuto dopo ogni risveglio',
      'La wait dovrebbe ricevere la variabile count anziché il mutex',
      'Manca la chiamata a broadcast subito dopo la wait',
    ],
    'wait richiede il mutex acquisito: senza di esso la lettura di count è in race con chi lo modifica, e il comportamento di wait è indefinito.',
    [
      'Con Mesa si usa while.',
      'Il secondo argomento è il mutex.',
      'broadcast spetta a chi modifica lo stato.',
    ],
  ),
  q(
    29,
    B,
    3,
    'Produttore e consumatore usano due variabili, non_vuoto e non_pieno.\n\n' +
      code(
        '/* consumatore */',
        'while (count == 0) pthread_cond_wait(&non_vuoto, &m);',
        'prendi(); count--;',
        'pthread_cond_signal(&non_vuoto);',
      ) +
      '\n\nQual è l’errore?',
    'Il consumatore segnala la variabile dei consumatori, non quella dei produttori',
    [
      'Il consumatore dovrebbe segnalare prima di prelevare, altrimenti il buffer resta pieno',
      'Il consumatore non dovrebbe mai ricontrollare count, perché il produttore lo garantisce',
      'La wait sul mutex m dovrebbe essere sostituita con uno spinning su count',
    ],
    'Dopo aver liberato un posto, il consumatore deve segnalare non_pieno, cioè la variabile su cui attendono i produttori.',
    [
      'Segnalare prima non cambia chi viene svegliato.',
      'Il controllo in while è necessario.',
      'Lo spinning sprecherebbe CPU e non risolve il segnale sbagliato.',
    ],
  ),
  q(
    30,
    B,
    3,
    'Un thread editore pubblica nuove revisioni di un documento; ogni lettore attende una revisione diversa (il lettore i dorme finché `revisione < attesa_i`). Lettori ed editore usano una sola variabile di condizione.\n\n' +
      code(
        '/* editore */',
        'pthread_mutex_lock(&m);',
        'revisione++;',
        'pthread_cond_signal(&pubblicata);',
        'pthread_mutex_unlock(&m);',
      ) +
      '\n\nCon tre lettori in attesa delle revisioni 5, 6 e 9, che cosa può andare storto?',
    'Viene svegliato il lettore della revisione 9, che torna a dormire, mentre quello della 5 resta in attesa',
    [
      'L’editore si blocca nella signal finché un lettore non riacquisisce il mutex',
      'Tutti e tre i lettori ripartono insieme e leggono una revisione non ancora pronta',
      'Il signal va perso perché nessun lettore ha ancora acquisito il mutex in quel momento',
    ],
    'Ogni lettore attende una condizione diversa sulla stessa variabile: un signal sveglia un thread qualsiasi, magari quello per cui la condizione è ancora falsa. Serve pthread_cond_broadcast (covering condition): tutti ricontrollano nel while e solo chi è soddisfatto prosegue.',
    [
      'pthread_cond_signal non blocca mai il chiamante.',
      'Il signal sveglia al più un thread, e il while impedisce di proseguire troppo presto.',
      'I lettori sono già in wait: il signal li trova in coda e non va perso.',
    ],
  ),
  q(
    31,
    B,
    2,
    'Frammento di un thread consumatore.\n\n' +
      code(
        'pthread_mutex_lock(&m);',
        'while (count == 0) {',
        '    pthread_mutex_unlock(&m);',
        '    pthread_cond_wait(&c, &m);',
        '}',
        'prendi(); count--;',
        'pthread_mutex_unlock(&m);',
      ) +
      '\n\nChe cosa c’è di sbagliato?',
    'Il mutex viene rilasciato prima di wait, che lo richiede acquisito',
    [
      'Il ciclo while esegue la wait una sola volta, e non ricontrolla count',
      'Manca un secondo mutex da bloccare prima di prelevare dal buffer',
      'La condizione count == 0 va verificata dopo aver prelevato un elemento',
    ],
    'Il rilascio e il sonno devono essere atomici: li compie la wait stessa. Rilasciare prima apre una finestra in cui il segnale non trova nessuno.',
    [
      'Il while ricontrolla count ad ogni risveglio.',
      'Un mutex basta.',
      'Il controllo va fatto prima del prelievo.',
    ],
  ),
  q(
    32,
    B,
    3,
    'Il consumatore controlla lo stato fuori dalla sezione critica.\n\n' +
      code(
        'while (count == 0) {',
        '    pthread_mutex_lock(&m);',
        '    pthread_cond_wait(&c, &m);',
        '    pthread_mutex_unlock(&m);',
        '}',
      ) +
      '\n\nQuale rischio presenta?',
    'Il test non è protetto dal mutex e un signal può andare perso',
    [
      'La wait rilascia il mutex due volte, causando un errore a runtime',
      'Il ciclo non termina mai, perché count è sempre letto con valore zero',
      'La signal del produttore viene ricevuta più volte dallo stesso thread',
    ],
    'Il controllo della condizione e l’attesa devono stare nella stessa sezione critica: altrimenti si perdono i risvegli.',
    [
      'Wait rilascia il mutex una volta.',
      'count cambia se i produttori inseriscono.',
      'Ogni signal è consegnato a un solo thread.',
    ],
  ),
];
