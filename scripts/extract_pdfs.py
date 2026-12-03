#!/usr/bin/env python3
"""Estrae testo dai PDF locali (Esami/, Lezioni/, Esercizi/, Libro/) in .local/testi/.

Uso:
  python scripts/extract_pdfs.py
  python scripts/extract_pdfs.py --render Esami/appello.pdf 2 [.local/renders/p2.png]
"""

from __future__ import annotations

import argparse
from pathlib import Path
import sys

SOURCE_DIRS = ("Esami", "Lezioni", "Esercizi", "Libro")


def _load_backend():
    try:
        import fitz  # type: ignore

        return ("fitz", fitz)
    except ImportError:
        pass
    try:
        from pypdf import PdfReader  # type: ignore

        return ("pypdf", PdfReader)
    except ImportError:
        pass
    print(
        "Errore: serve PyMuPDF (`pip install pymupdf`) oppure pypdf (`pip install pypdf`).",
        file=sys.stderr,
    )
    sys.exit(2)


def extract_all(root: Path) -> None:
    kind, lib = _load_backend()
    out_root = root / ".local" / "testi"
    out_root.mkdir(parents=True, exist_ok=True)

    rows: list[tuple[str, str, int, int, str]] = []
    total_pdfs = 0

    for folder in SOURCE_DIRS:
        src_dir = root / folder
        if not src_dir.exists():
            continue
        pdfs = sorted(p for p in src_dir.rglob("*") if p.is_file() and p.suffix.lower() == ".pdf")
        for pdf in pdfs:
            total_pdfs += 1
            rel = pdf.relative_to(src_dir)
            dest = (out_root / folder / rel).with_suffix(".txt")
            dest.parent.mkdir(parents=True, exist_ok=True)

            pages_text: list[str] = []
            if kind == "fitz":
                with lib.open(pdf) as doc:
                    page_count = len(doc)
                    for i, page in enumerate(doc, start=1):
                        pages_text.append(f"=== PAGINA {i} ===\n{page.get_text('text').strip()}")
            else:
                reader = lib(str(pdf))
                page_count = len(reader.pages)
                for i, page in enumerate(reader.pages, start=1):
                    txt = (page.extract_text() or "").strip()
                    pages_text.append(f"=== PAGINA {i} ===\n{txt}")

            full = "\n\n".join(pages_text) + "\n"
            dest.write_text(full, encoding="utf-8")

            words = len(full.split())
            first_line = next(
                (
                    line.strip()
                    for line in full.splitlines()
                    if line.strip() and not line.startswith("===")
                ),
                "(vuoto)",
            )
            rows.append((folder, rel.as_posix(), page_count, words, first_line[:80]))

    inv_path = root / ".local" / "inventario.md"
    lines = [
        "# Inventario materiale estratto",
        "",
        f"PDF analizzati: **{total_pdfs}** (backend `{kind}`)",
        "",
        "| Cartella | File | Pagine | Parole | Prima riga | Out .txt |",
        "|---|---|---:|---:|---|---|",
    ]
    for folder, rel, pages, words, head in rows:
        txt_rel = f".local/testi/{folder}/{Path(rel).with_suffix('.txt').as_posix()}"
        safe_head = head.replace("|", "\\|")
        lines.append(f"| {folder} | `{rel}` | {pages} | {words} | {safe_head} | `{txt_rel}` |")

    if not rows:
        lines.append("| — | Nessun PDF trovato in `Esami/`, `Lezioni/`, `Esercizi/`, `Libro/` | 0 | 0 | — | — |")

    inv_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Estratti {total_pdfs} PDF → .local/testi/ e inventario in .local/inventario.md")


def render_page(root: Path, pdf_rel: str, page_num: int, out_arg: str | None) -> None:
    kind, lib = _load_backend()
    if kind != "fitz":
        print("Per renderizzare immagini serve PyMuPDF (`pip install pymupdf`).", file=sys.stderr)
        sys.exit(2)
    pdf_path = (root / pdf_rel).resolve()
    if not pdf_path.exists():
        print(f"File non trovato: {pdf_path}", file=sys.stderr)
        sys.exit(1)
    with lib.open(pdf_path) as doc:
        if page_num < 1 or page_num > len(doc):
            print(f"Pagina {page_num} fuori intervallo (1..{len(doc)}).", file=sys.stderr)
            sys.exit(1)
        page = doc[page_num - 1]
        pix = page.get_pixmap(dpi=150)
        out = (
            Path(out_arg)
            if out_arg
            else root / ".local" / "renders" / f"{pdf_path.stem}_p{page_num}.png"
        )
        out.parent.mkdir(parents=True, exist_ok=True)
        pix.save(str(out))
        print(f"Render salvato (solo locale, non tracciato): {out}")


def main() -> None:
    # Evita UnicodeEncodeError sulle console Windows con codepage non UTF-8 (es. cp1251).
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description="Estrazione PDF in .local/ per il Bootstrap")
    parser.add_argument(
        "--render",
        nargs="+",
        metavar=("PDF", "PAGINA"),
        help="Renderizza una pagina PDF (1-based) come PNG dentro .local/renders/",
    )
    args = parser.parse_args()
    root = Path(__file__).resolve().parent.parent
    if args.render:
        if len(args.render) < 2:
            parser.error("--render richiede almeno PDF e numero pagina")
        render_page(root, args.render[0], int(args.render[1]), args.render[2] if len(args.render) > 2 else None)
    else:
        extract_all(root)


if __name__ == "__main__":
    main()
