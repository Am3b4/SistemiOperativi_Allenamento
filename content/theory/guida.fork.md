# Guida: programmi C con fork()

Contare processi e righe stampate seguendo l'albero dei processi, senza affidarsi a formule a memoria.

## Quando serve {#quando}

Lo stem mostra un programma C con `fork()` (anche dentro `for` o `if`) e chiede quanti processi esistono, quante `fork()` vengono eseguite o quante righe sono stampate. Teoria: [Lez. 2.1](#/teoria/2-1).

## fork() e albero dei processi {#proc-fork}

### Procedura {#proc-fork-procedura}

1. Ricorda la semantica: `fork()` crea una copia del processo; restituisce 0 al figlio e un PID > 0 al padre. Padre e figlio ripartono dalla riga successiva, ciascuno con le proprie variabili.
2. Parti con **1 processo**. Scorri il codice riga per riga tenendo l'elenco dei processi attivi in quel punto.
3. A ogni `fork()` eseguita, ogni processo che la raggiunge diventa due: i processi raddoppiano solo per quelli che davvero arrivano a quella riga.
4. Per `if (fork() == 0)` la fork viene eseguita da tutti, poi il ramo `then` è preso solo dai figli (valore 0) e `else` dai padri. Con `&&` e `||` la seconda fork è eseguita solo se la prima non basta a decidere.
5. Con `pid = fork();` seguito da `if (pid == 0)` distingui i due rami: la variabile è propria di ogni processo.
6. Conta le righe: ogni `printf("...\n")` produce una riga per ogni processo che lo esegue (output line-buffered).
7. Controlla: processi creati = processi totali − 1 = fork eseguite.

### Esempio svolto {#proc-fork-esempio}

Primo programma:

```c
fork();
if (fork() == 0)
    printf("A\n");
printf("B\n");
```

Dopo la prima `fork()` ci sono 2 processi; la seconda `fork()` (nella condizione) è eseguita da entrambi, quindi si arriva a 4 processi totali e 3 fork eseguite. Solo i 2 figli della seconda fork stampano A; tutti e 4 stampano B. Righe totali: 6 (2 di A e 4 di B).

Se si trattasse la condizione come sempre vera, si conterebbero 8 righe: errore tipico.

Secondo programma:

```c
for (int i = 0; i < 3; i++)
    fork();
printf("X\n");
```

Le fork eseguite sono 1 + 2 + 4 = 7, i processi totali 8 e le righe stampate 8.

Terzo programma:

```c
int pid;
pid = fork();
if (pid == 0) {
    fork();
    printf("F\n");
} else {
    printf("P\n");
}
printf("E\n");
```

Il padre stampa P ed E; il figlio fa una seconda fork, e figlio e nipote stampano F ed E. Processi totali 3, righe 6: 3 di E, 2 di F, 1 di P.

### Errori tipici {#proc-fork-errori}

- Contare 2<sup>K</sup> dove K sono le `fork()` nel sorgente, ignorando condizioni e rami non eseguiti.
- Confondere processi totali (compreso quello iniziale) con processi creati (uno in meno).
- Trattare i `printf` del sorgente come righe in output senza moltiplicare per i processi che li eseguono.
- Considerare ogni condizione `if` vera, ignorando il valore 0/PID restituito.
- Errori di una unità (off-by-one) nel contare le fork o le righe.
