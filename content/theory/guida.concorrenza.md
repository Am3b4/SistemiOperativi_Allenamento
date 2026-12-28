# Guida: interleaving, ticket lock e semafori

Tre tipi di esercizio a trace, in cui si segue una sequenza di istruzioni passo dopo passo aggiornando poche variabili, e un conto rapido sul [valore di un semaforo](#/guide/concorrenza/sem-valore).

## Quando serve {#quando}

Serve quando il testo dà una sequenza di operazioni di più thread (istruzioni di basso livello, chiamate a `lock()`/`unlock()`, `sem_wait`/`sem_post`) e chiede un valore finale, chi è bloccato o in quale ordine accadono le cose. Non occorre intuito: basta una tabella con una riga per passo. La teoria è nelle schede [Lez. 3.1](#/teoria/3-1), [Lez. 3.2](#/teoria/3-2) e [Lez. 3.4](#/teoria/3-4).

## Interleaving su contatore condiviso {#thr-interleaving}

Più thread eseguono `counter++` senza sincronizzazione. Ogni `counter++` è in realtà tre istruzioni (load, add, store) e lo scheduler può interrompere un thread tra una e l'altra.

### Procedura

1. Scrivi le tre istruzioni di un incremento: `load` (`r = counter`), `add` (`r = r + 1`), `store` (`counter = r`). Ogni thread ha il proprio registro privato `r`.
2. Se la sequenza è data, costruisci una tabella con colonne: passo, thread, istruzione, `counter` dopo il passo, `r` del thread dopo il passo. Solo lo `store` modifica `counter`.
3. Se si chiede il valore **massimo**, nessun incremento deve andare perso: è il caso dell'esecuzione seriale, quindi vale `v0 + n·k` (n thread, k incrementi ciascuno).
4. Se si chiede il **minimo**, cerca di far perdere più aggiornamenti possibile: con k = 1 il minimo è `v0 + 1` (tutti caricano lo stesso valore); con k ≥ 2 e n ≥ 2 il minimo è `v0 + 2`, non `v0 + 1` (la schedulazione che lo raggiunge è mostrata nell'esempio).
5. I valori finali possibili sono tutti quelli compresi tra minimo e massimo (estremi inclusi): il loro numero è `massimo − minimo + 1`.

### Esempio svolto

`counter` vale inizialmente 5. Due thread T1 e T2 eseguono ciascuno un solo `counter++`, con questo ordine di istruzioni.

| Passo | Thread | Istruzione | `counter` | `r` del thread |
| --- | --- | --- | --- | --- |
| 1 | T1 | `load` | 5 | 5 |
| 2 | T2 | `load` | 5 | 5 |
| 3 | T2 | `add` | 5 | 6 |
| 4 | T2 | `store` | 6 | 6 |
| 5 | T1 | `add` | 6 | 6 |
| 6 | T1 | `store` | 6 | 6 |

Valore finale: **6**. Il contatore ha ricevuto due incrementi ma ne risulta uno solo: T1 ha letto 5 prima dello store di T2 e ha riscritto 6.

Con tre thread e un incremento ciascuno (stesso `v0` = 5) i valori finali possibili sono **6, 7, 8**: il massimo è 5 + 3·1 = 8, il minimo 5 + 1 = 6.

Con due thread e due incrementi ciascuno i valori possibili sono **7, 8, 9**. Per ottenere il minimo 7 serve questa schedulazione: T1 T2 T2 T2 T1 T1 T2 T1 T1 T1 T2 T2 (T1 carica 5, T2 completa un incremento e porta il contatore a 6, T1 riscrive 6, T2 carica 6, T1 esegue il suo secondo incremento fino a 7, T2 completa riscrivendo 7). Al passo 12 il contatore vale **7**.

### Errori tipici

- Usare `v0 + 1` come minimo anche con k ≥ 2: il minimo corretto con due o più incrementi per thread è `v0 + 2`.
- Dimenticare che il valore massimo è quello seriale `v0 + n·k`: nessun interleaving può superarlo.
- Contare i valori «dispari» o «pari» invece di tutto l'intervallo: i valori possibili sono consecutivi.
- Aggiornare `counter` dopo l'`add`: solo lo `store` lo modifica.
- Condividere il registro `r` fra thread: è privato.

## Trace di un ticket lock {#lock-ticket}

Il ticket lock si basa su due contatori condivisi, `ticket` (prossimo biglietto da consegnare) e `turn` (biglietto in servizio).

### Procedura

1. Convenzioni: `lock()` esegue `myturn = FAA(&ticket)` (restituisce il valore precedente e incrementa `ticket` di 1) e poi attende finché `turn == myturn`; `unlock()` fa `turn = turn + 1`.
2. Per ogni `lock()`: assegna al thread `myturn` pari al valore corrente di `ticket`, poi aumenta `ticket` di 1. Se `myturn == turn` il thread entra, altrimenti resta in attesa.
3. Per ogni `unlock()`: `turn` aumenta di 1. Il thread con `myturn` uguale al nuovo `turn`, se esiste, prende il lock.
4. Dopo ogni evento annota `ticket`, `turn`, chi detiene il lock e la coda di attesa (ordinata per biglietto).
5. Controllo finale: `ticket` = valore iniziale + numero di `lock()`; `turn` = valore iniziale + numero di `unlock()`.

### Esempio svolto

Inizialmente `ticket` = 4 e `turn` = 4 (lock libero). Eventi, nell'ordine: T2 `lock`, T3 `lock`, T1 `lock`, T2 `unlock`, T2 `lock`, T3 `unlock`.

| Evento | Chiamata | `ticket` | `turn` | Detiene | In attesa |
| --- | --- | --- | --- | --- | --- |
| 1 | T2 `lock` | 5 | 4 | T2 | nessuno |
| 2 | T3 `lock` | 6 | 4 | T2 | T3 |
| 3 | T1 `lock` | 7 | 4 | T2 | T3, T1 |
| 4 | T2 `unlock` | 7 | 5 | T3 | T1 |
| 5 | T2 `lock` | 8 | 5 | T3 | T1, T2 |
| 6 | T3 `unlock` | 8 | 6 | T1 | T2 |

Biglietti finali: `myturn`(T1) = 6, `myturn`(T2) = 7. Ordine di acquisizione del lock: T2, T3, T1. Controllo: 4 + 4 `lock` = 8, 4 + 2 `unlock` = 6.

### Errori tipici

- Dare il lock al thread che ha chiamato `lock()` per ultimo: vince il biglietto più basso, non l'ultimo arrivato.
- Confondere `ticket` e `turn`: `ticket` cresce a ogni `lock()`, `turn` a ogni `unlock()`.
- Dimenticare che un thread che richiama `lock()` dopo l'`unlock()` prende un biglietto nuovo e si mette in fondo.
- Contare tra gli «in attesa» anche il detentore del lock.
- Far partire `ticket` e `turn` da 0 quando il testo dà un valore iniziale diverso.

## Trace di wait e post su un semaforo {#sem-trace}

Si segue il valore di un semaforo e l'insieme dei thread bloccati dopo ogni operazione.

### Procedura

1. Leggi la semantica dichiarata dal testo. Nel modello POSIX il valore non è mai negativo: `sem_wait` con valore > 0 lo decrementa, con valore 0 blocca il thread; `sem_post` con thread bloccati ne sveglia uno (il più vecchio, FIFO) **senza** incrementare, altrimenti incrementa. Nel modello di Dijkstra `sem_wait` decrementa sempre e blocca se il nuovo valore è negativo; `sem_post` incrementa e sveglia se il valore era negativo.
2. Costruisci una tabella: passo, operazione, valore dopo il passo, coda dei bloccati (in ordine di blocco), eventuale thread svegliato.
3. Un thread bloccato non esegue altre operazioni finché non viene svegliato; un thread svegliato riparte subito dopo la sua `sem_wait`.
4. Alla fine leggi dalla tabella la domanda: valore, numero o nomi dei bloccati, ordine dei risvegli.

### Esempio svolto

Semaforo inizializzato a 2 (due postazioni libere), semantica POSIX con risveglio FIFO. Operazioni: 1. T2 `wait`; 2. T4 `wait`; 3. T1 `wait`; 4. T3 `wait`; 5. T4 `post`; 6. T2 `wait`; 7. T1 `post`.

| Passo | Operazione | Valore | Bloccati | Svegliato | Valore (Dijkstra) |
| --- | --- | --- | --- | --- | --- |
| 1 | T2 `wait` | 1 | nessuno | nessuno | 1 |
| 2 | T4 `wait` | 0 | nessuno | nessuno | 0 |
| 3 | T1 `wait` | 0 | T1 | nessuno | -1 |
| 4 | T3 `wait` | 0 | T1, T3 | nessuno | -2 |
| 5 | T4 `post` | 0 | T3 | T1 | -1 |
| 6 | T2 `wait` | 0 | T3, T2 | nessuno | -2 |
| 7 | T1 `post` | 0 | T2 | T3 | -1 |

Risultato POSIX: valore **0**, un thread bloccato (**T2**), risvegli nell'ordine **T1, T3**. L'ultima colonna mostra la stessa storia nel modello di Dijkstra, dove il valore finale è −1: il numero dei bloccati è 1, come in POSIX.

### Errori tipici

- Incrementare il valore a ogni `post` anche quando sveglia un thread (in POSIX non lo si incrementa).
- Svegliare il bloccato più recente invece del più vecchio.
- Mescolare i due modelli: con valori negativi il valore è −(numero di bloccati), in POSIX resta 0.
- Far eseguire operazioni a un thread che è bloccato.
- Perdere il conto dei risvegli: la domanda sull'ordine riguarda solo le `post` che svegliano qualcuno.

## Valore di un semaforo: conto rapido {#sem-valore}

Quando il testo dà solo il valore iniziale e **quante** `wait` e `post` ci sono, non serve la tabella: basta un conto.

### Procedura

1. Leggi la semantica. Se il testo **non dice nulla** vale **POSIX**: il valore non è mai negativo. Si usa il modello di Dijkstra solo se la domanda lo nomina (o parla di P e V con valori negativi).
2. Prima le `wait`: con valore iniziale v e w thread, ne passano min(v, w); gli altri w − v dormono.
3. Poi le `post`: ognuna sveglia un thread addormentato; quelle che non trovano nessuno aumentano il valore di 1.
4. Valore finale:
   - **POSIX**: max(0, v − w + p), con p = numero di `post`;
   - **Dijkstra**: v − w + p; se è negativo, il suo opposto è il numero di thread sospesi.
5. I thread ancora sospesi sono max(0, w − v − p), **uguali** nei due modelli.

### Esempio svolto

Semaforo a 4, sette thread eseguono `sem_wait`, poi altri thread eseguono due `sem_post`.

| Momento | Passati | Sospesi | Valore POSIX | Valore Dijkstra |
| --- | --- | --- | --- | --- |
| dopo le 7 `wait` | 4 | 3 | 0 | −3 |
| dopo le 2 `post` | 6 | 1 | **0** | **−1** |

Controllo con le formule: v − w + p = 4 − 7 + 2 = −1, quindi 0 in POSIX e un thread sospeso in entrambi i modelli.

### Errori tipici

- Rispondere con un valore negativo quando il testo non nomina Dijkstra.
- Aumentare il valore a ogni `post`, anche quando la `post` sveglia qualcuno.
- Pensare che nei due modelli passi un numero diverso di thread: cambia solo il numero scritto nel semaforo.
- Contare tra i sospesi anche i thread già svegliati.
