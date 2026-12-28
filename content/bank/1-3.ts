// Banca di teoria, Lez. 1.3: C (tipi, scope, array, stringhe, puntatori) e output di snippet.
// Gli item `c.output` sono compilati ed eseguiti da `c-output.test.ts`.

import type { BankItem, Difficulty, Distractors, Notes } from '../../src/engine/question';
import type { KindId } from '../kinds';

type Row = [KindId, Difficulty, string, string, Distractors, string, Notes?, Partial<BankItem>?];

const T: KindId = 'c.teoria';
const O: KindId = 'c.output';

const prog = (body: string, pre = ''): string =>
  '```c\n#include <stdio.h>\n#include <string.h>\n' +
  pre +
  'int main(void) {\n' +
  body +
  '  return 0;\n}\n```';

const Q = 'Che cosa stampa il programma seguente?\n\n';

const ROWS: Row[] = [
  [
    T,
    1,
    'Fino a quando esiste una variabile locale automatica dichiarata in una funzione?',
    "Fino al termine dell'esecuzione della funzione o del blocco",
    [
      "Fino al termine dell'intero programma",
      'Fino alla prossima chiamata di `free`',
      'Finché un altro file la dichiara con lo stesso nome',
      'Fino alla prossima chiamata di una qualsiasi altra funzione',
    ],
    "Le variabili automatiche vengono create all'ingresso nel blocco e distrutte all'uscita; solo statiche e globali durano quanto il programma.",
  ],
  [
    T,
    1,
    'Che cosa garantisce lo standard C su `sizeof(char)`?',
    'Vale sempre 1',
    [
      'Vale sempre 2',
      'Dipende dal sistema operativo',
      'Vale 1 solo per i caratteri ASCII',
      'Vale 1 sui sistemi a 32 bit e 2 su quelli a 64 bit',
    ],
    '`sizeof` misura in unità di `char`: per definizione `sizeof(char)` è 1.',
  ],
  [
    T,
    1,
    'Quale carattere conclude una stringa C?',
    "Il carattere nullo `'\\0'`",
    [
      "Il ritorno a capo `'\\n'`",
      'Lo spazio',
      'Non ha terminatore: la lunghezza è memorizzata a parte',
      "Il carattere `'0'`",
    ],
    'Le funzioni su stringhe cercano il byte nullo per sapere dove la stringa finisce.',
  ],
  [
    T,
    1,
    "Nell'espressione `*p` con `p` puntatore a `int`, che cosa indica `*`?",
    "L'accesso all'oggetto a cui p punta (dereferenziazione)",
    [
      'Il prodotto fra p e il suo valore',
      "L'indirizzo della variabile p stessa",
      'La dichiarazione di un nuovo puntatore',
      "La dimensione in byte dell'oggetto puntato",
    ],
    "In un'espressione `*p` è l'operatore di dereferenziazione; `&p` sarebbe l'indirizzo di p.",
  ],
  [
    T,
    1,
    'Che cosa rappresenta il nome `a` di un array in quasi tutte le espressioni?',
    'Un puntatore al primo elemento',
    [
      "Una copia dell'intero array",
      "Un puntatore all'ultimo elemento",
      "Il numero di elementi dell'array",
      "La dimensione in byte dell'array",
    ],
    "Il nome di un array decade nell'indirizzo del primo elemento (eccetto che con `sizeof` e `&`).",
  ],
  [
    T,
    1,
    'Dove è visibile una variabile globale definita in un file C, dalla sua definizione in poi?',
    'In tutte le funzioni di quel file',
    [
      'Solo nella funzione `main`',
      'Solo nelle funzioni che la ricevono come parametro',
      'Solo fino alla prima chiamata a funzione',
      'In tutti i file del programma, senza altre dichiarazioni',
    ],
    "Una globale ha scope di file dalla dichiarazione in avanti e dura per tutta l'esecuzione.",
  ],
  [
    T,
    1,
    'Che cosa succede dereferenziando un puntatore `NULL`?',
    'Comportamento indefinito, tipicamente un arresto del programma',
    [
      'Si legge il valore 0 in modo sicuro',
      "Il compilatore inserisce automaticamente l'allocazione",
      'Si ottiene la stringa vuota',
      'Si legge il primo byte del segmento di codice',
    ],
    '`NULL` indica «nessun oggetto»: dereferenziarlo non ha un significato valido e di solito causa un segmentation fault.',
  ],
  [
    T,
    2,
    'La dichiarazione `char s[5] = "hello";` che problema ha?',
    "Non c'è posto per il terminatore, quindi `s` non è una stringa valida",
    [
      'Non compila perché 5 è un numero dispari',
      'Memorizza la stringa in ordine inverso',
      'Il terminatore viene scritto in `s[5]` senza alcun problema',
      "Il compilatore allarga in automatico l'array a 6 elementi",
    ],
    '«hello» ha 5 caratteri più il byte nullo: servono 6 byte. Con 5 manca il terminatore e le funzioni di stringa leggerebbero oltre.',
    [
      'La dimensione dispari non è un problema.',
      "L'ordine dei caratteri è normale.",
      'Scrivere in `s[5]` sarebbe fuori dai limiti.',
      'La dimensione scritta tra parentesi resta 5: il compilatore non la corregge.',
    ],
  ],
  [
    T,
    2,
    'Che effetto ha `static` su una variabile locale?',
    'Conserva il valore tra una chiamata e la successiva',
    [
      'La rende visibile a tutto il programma',
      'La inizializza ad ogni chiamata',
      'La alloca sullo stack ad ogni chiamata',
      'Impedisce di modificarla dopo la prima assegnazione',
    ],
    'Una locale `static` ha durata pari al programma, ma lo scope resta locale; viene inizializzata una sola volta.',
    [
      'Lo scope rimane quello della funzione.',
      "L'inizializzazione avviene una volta sola.",
      "Risiede nell'area dati, non nello stack.",
      'Per questo serve `const`: una variabile `static` si può modificare.',
    ],
  ],
  [
    T,
    2,
    "A che cosa equivale l'espressione `a[i]`?",
    '`*(a + i)`',
    ['`*a + i`', '`&(a + i)`', '`a + *i`', '`*(a) + *(i)`'],
    "L'indicizzazione è definita come somma di puntatore e indice seguita da dereferenziazione.",
    [
      '`*a + i` somma i al primo elemento.',
      '`&(a + i)` è un indirizzo, non un elemento.',
      'Non ha senso: `i` non è un puntatore.',
      'Somma due valori dereferenziati, e `i` non è nemmeno un puntatore.',
    ],
  ],
  [
    T,
    2,
    "Se `p` è un `int *`, di quanti byte cambia l'indirizzo contenuto in `p` dopo `p + 1`?",
    'Di `sizeof(int)` byte',
    [
      'Di 1 byte',
      'Di 4 byte su qualsiasi piattaforma',
      'Di `sizeof(int *)` byte',
      'Di 8 byte su qualsiasi piattaforma a 64 bit',
    ],
    "L'aritmetica dei puntatori è scalata sulla dimensione del tipo puntato.",
    [
      'Avverrebbe solo per un `char *`.',
      '`sizeof(int)` non è fissato dallo standard a 4.',
      'Conta il tipo puntato, non la dimensione del puntatore.',
      '8 è di solito la dimensione del puntatore, non quella di `int`.',
    ],
  ],
  [
    T,
    2,
    "Una funzione riceve `int v[]` e ne modifica `v[0]`. L'effetto è visibile al chiamante?",
    'Sì, perché riceve un puntatore al primo elemento',
    [
      "No, perché viene copiato tutto l'array",
      'Sì, ma solo se `v` è dichiarato `static`',
      'No, perché gli array sono costanti',
      'No, a meno che la funzione non restituisca `v`',
    ],
    "Il parametro `int v[]` equivale a `int *v`: la funzione lavora sull'array originale.",
    [
      'Viene copiato solo il puntatore.',
      '`static` è irrilevante qui.',
      'Gli elementi sono modificabili.',
      'Non serve restituirlo: la funzione lavora già sulla memoria del chiamante.',
    ],
  ],
  [
    T,
    2,
    'Che cosa confronta `s1 == s2` quando sono due `char *`?',
    'Gli indirizzi contenuti, non i caratteri',
    [
      'I caratteri uno a uno fino al terminatore',
      'Soltanto la lunghezza delle due stringhe',
      'Il primo carattere di ciascuna',
      'La somma dei codici dei caratteri delle due stringhe',
    ],
    'Per confrontare i contenuti serve `strcmp`; `==` confronta i puntatori.',
    [
      'È ciò che fa `strcmp`.',
      'La lunghezza non viene confrontata.',
      'Non si confronta nemmeno il primo carattere.',
      'Nessuna somma: `==` confronta i due puntatori e basta.',
    ],
  ],
  [
    T,
    2,
    'Che cosa restituisce `sizeof(v)` dentro una funzione che ha il parametro `int v[]`?',
    "La dimensione di un puntatore, non dell'array",
    [
      "Il numero di elementi dell'array",
      "La dimensione in byte dell'intero array",
      'Sempre la dimensione di un `int`',
      "Zero, perché l'array non ha una dimensione dichiarata",
    ],
    'Il parametro array è in realtà un puntatore: `sizeof` non conosce la lunghezza originale, che va passata a parte.',
    [
      'Gli elementi non sono contati da `sizeof`.',
      "Lo farebbe solo nella funzione che definisce l'array.",
      'Non è la dimensione di un `int`.',
      'Il parametro è un puntatore, che ha una dimensione ben definita.',
    ],
  ],
  [
    T,
    3,
    'Qual è il problema di una funzione che restituisce `&x`, con `x` variabile locale automatica?',
    'Il puntatore resta valido nel tipo ma punta a memoria non più utilizzabile',
    [
      'Non compila: non si può prendere un indirizzo',
      "Il compilatore alloca `x` sull'heap",
      'Il valore di `x` è azzerato ma il puntatore resta valido',
      'Nessuno, se il chiamante copia subito il valore',
    ],
    'Alla fine della funzione lo stack frame è rilasciato: usare il puntatore (dangling) è comportamento indefinito.',
    [
      "`&x` è un'espressione valida.",
      "Le locali automatiche non vanno sull'heap.",
      'Il puntatore non è più valido a prescindere dal valore.',
      'La variabile è già scaduta al ritorno: anche una lettura immediata è indefinita.',
    ],
  ],
  [
    T,
    3,
    'Che cosa comporta eseguire `int *p; *p = 3;` con `p` locale non inizializzato?',
    'Comportamento indefinito: p contiene un indirizzo non determinato',
    [
      'Scrive 3 in una locazione scelta dal sistema operativo',
      'Il compilatore inizializza `p` a `NULL` e fallisce',
      "Crea un nuovo intero sull'heap",
      "Assegna 3 al puntatore, che diventa l'indirizzo 3",
    ],
    'Una variabile automatica non inizializzata ha valore indeterminato: scrivere tramite essa è un bug grave.',
    [
      "Il sistema operativo non sceglie l'indirizzo per conto del programma.",
      'Il C non inizializza le locali automatiche.',
      'Per allocare serve `malloc`.',
      "`*p = 3` scrive nell'oggetto puntato, non nel puntatore.",
    ],
  ],
  [
    T,
    3,
    'Qual è la differenza fra `char a[] = "ciao";` e `const char *p = "ciao";`?',
    '`a` è un array modificabile; `p` punta a un letterale e si può riassegnare',
    [
      '`a` è un puntatore modificabile; `p` è un array di sola lettura',
      'Sono equivalenti sotto ogni aspetto',
      '`a` punta a un letterale; `p` possiede una copia',
      '`a` occupa 4 byte; `p` ne occupa 5, terminatore compreso',
    ],
    'Nel primo caso il letterale inizializza un array con copia propria; nel secondo `p` è un puntatore a dati costanti.',
    [
      'Sono invertiti: `a` non è un puntatore.',
      'Differiscono per `sizeof`, modificabilità e riassegnabilità.',
      'È il contrario: `a` ha una copia.',
      '`a` occupa 5 byte con il terminatore; `p` ha la dimensione di un puntatore.',
    ],
  ],
  [
    O,
    1,
    Q + prog('  int a = 2, b = 3, c = 4;\n  printf("%d %d\\n", a + b * c, (a + b) * c);\n'),
    '`14 20`',
    ['`20 14`', '`20 20`', '`24 20`', '`24 14`'],
    '`*` ha precedenza su `+`: 2 + 12 = 14; con le parentesi 5 · 4 = 20.',
  ],
  [
    O,
    1,
    Q + prog('  int s = 0;\n  for (int i = 1; i <= 4; i++) s += i * i;\n  printf("%d\\n", s);\n'),
    '`30`',
    ['`10`', '`20`', '`25`', '`16`'],
    'Somma dei quadrati 1, 4, 9, 16.',
  ],
  [
    O,
    1,
    Q + prog("  char c = 'a' + 2;\n  printf(\"%c %d\\n\", c, c - 'a');\n"),
    '`c 2`',
    ['`a 2`', '`c 99`', '`2 c`', '`99 2`'],
    "I caratteri sono interi: 'a' + 2 è 'c' e la differenza con 'a' è 2.",
  ],
  [
    O,
    2,
    Q + prog('  int i = 5;\n  int j = i++ + 2;\n  printf("%d %d\\n", i, j);\n'),
    '`6 7`',
    ['`5 7`', '`6 8`', '`5 8`', '`6 5`'],
    'Il post-incremento usa il vecchio valore (5) nella somma, poi incrementa i.',
    [
      'i viene incrementato a 6.',
      'La somma usa il valore 5, non 6.',
      'i non resta 5 e la somma è 7.',
      '`j` riceve 5 + 2: la somma non va persa.',
    ],
  ],
  [
    O,
    2,
    Q + prog('  printf("%d %d %d\\n", 17 / 5, 17 % 5, -17 / 5);\n'),
    '`3 2 -3`',
    ['`3 2 -4`', '`4 2 -3`', '`3 3 -3`', '`3.4 2 -3.4`'],
    'La divisione intera troncata verso zero: 17/5 = 3, resto 2, -17/5 = -3.',
    [
      'Questo è il risultato con arrotondamento verso il basso, non di C.',
      'La divisione intera non arrotonda al più vicino.',
      'Il resto di 17 diviso 5 è 2.',
      'La divisione tra interi tronca: nessun decimale.',
    ],
  ],
  [
    O,
    2,
    Q +
      prog(
        '  int v[] = {3, 8, 13, 18, 23, 28};\n  int *p = v + 2;\n  printf("%d %d %d\\n", *p, *(p + 2), p[-1]);\n',
      ),
    '`13 23 8`',
    ['`8 18 3`', '`13 18 8`', '`13 23 13`', '`13 15 12`'],
    'p punta a v[2]: *p = 13, *(p+2) = v[4] = 23, p[-1] = v[1] = 8.',
    [
      'Fa partire p da v[1] invece che da v[2].',
      'Somma 2 a p ma legge v[3], non v[4].',
      'p[-1] è v[1], non v[2].',
      "Somma 2 e sottrae 1 al valore, non all'indice.",
    ],
  ],
  [
    O,
    2,
    Q + prog('  char s[] = "hello";\n  printf("%d %d\\n", (int)strlen(s), (int)sizeof s);\n'),
    '`5 6`',
    ['`5 5`', '`6 6`', '`6 5`', '`5 8`'],
    "`strlen` non conta il terminatore, `sizeof` sull'array sì.",
    [
      'sizeof include il terminatore.',
      'strlen non include il terminatore.',
      'I due valori sono scambiati.',
      '8 sarebbe la dimensione di un puntatore: `s` è un array di 6 byte.',
    ],
  ],
  [
    O,
    2,
    Q +
      prog(
        '  int x = 1, y = 2;\n  f(x, y);\n  printf("%d %d ", x, y);\n  g(&x, &y);\n  printf("%d %d\\n", x, y);\n',
        'void f(int a, int b) { int t = a; a = b; b = t; }\nvoid g(int *a, int *b) { int t = *a; *a = *b; *b = t; }\n',
      ),
    '`1 2 2 1`',
    ['`2 1 1 2`', '`1 2 1 2`', '`2 1 2 1`', '`1 2 1 1`'],
    'Il passaggio per valore non modifica x e y; con i puntatori lo scambio avviene.',
    [
      'Presuppone che f scambi gli originali.',
      'Presuppone che anche g non scambi.',
      'Presuppone che f scambi e g no.',
      'Lo scambio usa la variabile temporanea `t`: nessun valore va perso.',
    ],
  ],
  [
    O,
    3,
    Q +
      prog(
        '  char s[] = "abcdef";\n  char *p = s + 2;\n  p[1] = \'X\';\n  printf("%s %c\\n", s, *p);\n',
      ),
    '`abcXef c`',
    ['`abXdef c`', '`abcXef X`', '`abcdef c`', '`aXcdef c`'],
    'p punta a s[2]; p[1] corrisponde a s[3]. *p resta s[2], cioè c.',
    [
      'Modifica s[2] invece di s[3].',
      '*p non è stato modificato.',
      'Non considera la modifica di s[3].',
      '`p[1]` è `s[3]`, non `s[1]`: `p` parte da `s + 2`.',
    ],
  ],
  [
    O,
    3,
    Q + prog('  char s[] = "ab\\0cd";\n  printf("%d %s\\n", (int)strlen(s), s);\n'),
    '`2 ab`',
    ['`5 ab`', '`2 abcd`', '`4 ab`', '`6 ab`'],
    'Il byte nullo interrompe sia `strlen` sia la stampa con `%s`.',
    [
      'Conta tutti i caratteri ignorando il terminatore.',
      '`%s` si ferma al primo byte nullo.',
      'Non esclude i caratteri dopo il terminatore.',
      '6 è `sizeof s`, non la lunghezza della stringa.',
    ],
  ],
  [
    O,
    3,
    Q +
      prog(
        '  int a = next();\n  int b = next();\n  int c = next();\n  printf("%d %d %d\\n", a, b, c);\n',
        'int next(void) { static int n = 0; n++; return n; }\n',
      ),
    '`1 2 3`',
    ['`1 1 1`', '`0 1 2`', '`2 3 4`', '`3 3 3`'],
    'La variabile statica è inizializzata una volta e mantiene il valore tra le chiamate.',
    [
      'Non conserva lo stato fra le chiamate.',
      'Il valore è incrementato prima di essere restituito.',
      'La prima chiamata restituisce 1.',
      'Ogni chiamata restituisce una copia del valore di quel momento.',
    ],
  ],
  [
    O,
    3,
    Q +
      prog(
        '  int m[2][3] = {{1, 2, 3}, {7, 8, 9}};\n  int *p = &m[0][0];\n  int *q = &m[1][2];\n  printf("%d %d\\n", (int)(q - p), *(q - 1));\n',
      ),
    '`5 8`',
    ['`5 7`', '`2 8`', '`6 8`', '`5 9`'],
    'Le righe sono contigue: q dista 5 elementi da p e q - 1 punta a m[1][1].',
    [
      'Legge m[1][0] invece di m[1][1].',
      "Usa solo l'indice di colonna.",
      'La distanza è 5 elementi, non 6.',
      "`*(q - 1)` è l'elemento prima di 9, cioè 8.",
    ],
  ],
  [
    'c.teoria',
    2,
    "Che differenza c'è tra un puntatore locale non inizializzato e un puntatore `NULL`?",
    'Il primo contiene un indirizzo qualsiasi, il secondo dichiara di non puntare a nulla',
    [
      'Nessuna: il compilatore mette `NULL` in ogni puntatore non inizializzato',
      'Il primo punta sempre al kernel, il secondo sempre allo stack',
      'Il secondo si può dereferenziare e vale zero, il primo no',
      'Il primo è un errore di compilazione, il secondo di esecuzione',
    ],
    "`NULL` si può riconoscere con un confronto prima dell'uso; un valore casuale no, e può sembrare un indirizzo valido.",
    [
      'Le variabili locali automatiche non vengono inizializzate.',
      'Il valore casuale può indicare qualunque indirizzo.',
      'Dereferenziare `NULL` è un errore, di solito con segmentation fault.',
      'Il compilatore al massimo avvisa: il programma si compila.',
    ],
  ],
];

const REFS: string[] = [
  'scope-durata',
  'tipi-sizeof',
  'stringhe',
  'puntatori',
  'array-puntatori',
  'scope-durata',
  'puntatori-null',
  'stringhe',
  'scope-durata',
  'array-puntatori',
  'aritmetica-puntatori',
  'array-parametri',
  'stringhe',
  'array-parametri',
  'puntatori-dangling',
  'puntatori-null',
  'stringhe',
  'operatori',
  'operatori',
  'tipi-sizeof',
  'operatori',
  'operatori',
  'aritmetica-puntatori',
  'stringhe',
  'parametri-valore',
  'aritmetica-puntatori',
  'stringhe',
  'scope-durata',
  'array-multidimensionali',
  'puntatori-null',
];

export const BANK: BankItem[] = ROWS.map(
  ([kind, difficulty, stem, answer, distractors, explanation, notes, extra], i) => ({
    id: `b:1.3:${String(i + 1).padStart(3, '0')}`,
    kind,
    difficulty,
    stem,
    answer,
    distractors,
    explanation,
    ...(notes ? { notes } : {}),
    sourceRef: 'Lez. 1.3',
    theoryRef: `1-3#${REFS[i]}`,
    ...extra,
  }),
);
