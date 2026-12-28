# Formulario

Formule e convenzioni usate dagli esercizi del sito. Le convenzioni sono sempre dichiarate anche nel testo della domanda: in caso di dubbio vale lo stem.

## Esame {#esame}

- 48 domande in 4 sezioni da 12, 5 opzioni, 50 minuti: corretta **+2**, non data **0**, errata **−1** (S massimo 96).
- Tirare a caso su 5 opzioni rende in media (2 − 4) / 5 = **−0.4** punti; se ne scarti tre, con due rimaste rende +0.5.
- Voto = 18 + 6·(S − T)/(96 − T), con soglia T (default 42); massimo 24.

## CPU e indirizzi {#cpu}

- Tempo di CPU = istruzioni · CPI / frequenza (1 GHz = 10<sup>9</sup> cicli/s, un ciclo = 1 ns).
- Memoria indirizzabile con n bit = 2<sup>n</sup> byte (indirizzamento a byte).
- Numero di pagine (o frame) = 2<sup>bit di indirizzo − bit di offset</sup>.
- Mappatura diretta: linea = numero di blocco mod numero di linee.

## Scheduling {#scheduling}

- Turnaround = completamento − arrivo.
- Risposta = primo avvio − arrivo.
- Attesa = completamento − arrivo − burst CPU (− tempo di I/O).
- Coda RR a pari istante: nuovi arrivi → rientri da I/O → processo appena prelazionato.
- SJF/SRTF: a parità di (resto del) burst vince l'arrivo più basso; SRTF prelaziona solo con resto **strettamente** minore.
- Stride = W / ticket; si esegue il processo con pass minimo, poi pass += stride.
- Lottery: P(vincere) = ticket del processo / ticket totali.
- CFS: Δvruntime = Δt · 1024 / w; slice = max(latency / n, min_gran) (sul sito senza pesi).
- Decadimento (FreeBSD): usage ← (usage + tick) / 2 ogni secondo; P più basso = più prioritario.

## Cache e memoria {#memoria}

- Cache, modello sequenziale: t = t<sub>c</sub> + (1 − h)·t<sub>m</sub>.
- Cache, modello parallelo: t = h·t<sub>c</sub> + (1 − h)·t<sub>m</sub>.
- Base/bounds: fisico = base + virtuale, valido se virtuale < bounds.
- Stack (cresce verso il basso): fisico = base + (offset − dimensione massima del segmento).
- Indirizzo = VPN · page + offset; bit di offset = log<sub>2</sub>(page).
- Fisico = frame · page + offset.
- Voci per pagina di page table = page / PTE.
- Livelli = ⌈bit VPN / log<sub>2</sub>(page / PTE)⌉.
- Dimensione page table lineare = 2<sup>bit VPN</sup> · PTE.
- EMAT = h·(t<sub>TLB</sub> + t<sub>M</sub>) + (1 − h)·(t<sub>TLB</sub> + (L + 1)·t<sub>M</sub>).
- Copertura della TLB = voci · dimensione della pagina.
- EAT con page fault = p·t<sub>fault</sub> + (1 − p)·t<sub>M</sub>.
- Unità binarie: 1 KiB = 2<sup>10</sup> B, 1 MiB = 2<sup>20</sup> B, 1 GiB = 2<sup>30</sup> B.

## Rimpiazzo delle pagine {#rimpiazzo}

- OPT: sfratta la pagina usata più lontano nel futuro; a parità, quella caricata da più tempo.
- LRU: sfratta la pagina usata meno di recente. FIFO: la caricata da più tempo.
- Clock: use bit a 1 al caricamento; la lancetta parte da 0, azzera i bit a 1 e sfratta il primo a 0, poi avanza.

## Concorrenza {#concorrenza}

- Semafori (POSIX): `wait` decrementa se > 0, altrimenti blocca; `post` sveglia il primo in attesa (FIFO) o incrementa. Il valore non è mai negativo: dopo n `wait` da valore iniziale v passano min(n, v) thread.
- Semafori (Dijkstra, solo se richiesto): `P` decrementa subito; valore −k = k thread sospesi.
- Ticket lock: `lock` → mio = FetchAndAdd(ticket); attendo finché turn ≠ mio. `unlock` → turn++.
- Banchiere: Need = Max − Allocation; un processo può terminare se Need ≤ Available, poi Available += Allocation.

## Disco e SSD {#disco}

- T<sub>accesso</sub> = seek + rotazione + transfer.
- Rotazione media = ½ giro = 0.5 · 60 000 / RPM ms.
- Transfer = dimensione / velocità di trasferimento (KB/MB decimali se dichiarato).
- C-SCAN e C-LOOK contano il salto di ritorno nella distanza percorsa.
- WAF = pagine scritte dal dispositivo / pagine scritte dall'host (sul sito: pagine del blocco / pagine liberate).

## File system {#file-system}

- fd 0, 1, 2 occupati; `open` e `dup` restituiscono il descrittore libero più basso.
- P = B / dimensione del puntatore (puntatori per blocco).
- Posizione inode i = inizio tabella + i · dimensione inode (inode e blocchi numerati da 0).
- Journaling: J blocchi nel journal → J + 2 scritture (TxB, blocchi, TxE) + J di checkpoint = 2J + 2. Data journaling: J = metadati + dati; metadata journaling: J = metadati e i dati si scrivono una volta fuori dal journal.
- Dimensione massima con L livelli di indiretti: (diretti + P + … + P<sup>L</sup>) · B.
- Dimensione massima del volume = 2<sup>bit del numero di blocco</sup> · B (ext2: 32 bit → 16 TiB; ext4: 48 bit → 1 EiB, con B = 4 KiB).
