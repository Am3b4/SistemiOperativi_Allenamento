// Regole di copyright: il materiale didattico locale (PDF, slide, appelli) non va mai tracciato da git.

export const FORBIDDEN_DIRS = ['Lezioni', 'Libro', 'Pagine', 'Esami', 'Esercizi', '.local'];

export const FORBIDDEN_EXTS = [
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.bmp',
  '.pptx',
  '.docx',
  '.odt',
  '.djvu',
  '.epub',
];

export const ALLOWED_ASSETS = [
  'public/icon-192.png',
  'public/icon-512.png',
  'public/apple-touch-icon.png',
];
export const ALLOWED_HTML = ['index.html'];

export function findViolations(files) {
  const out = [];
  for (const raw of files) {
    const f = raw.replaceAll('\\', '/');
    const lower = f.toLowerCase();
    const segments = f.split('/');
    if (segments.some((s) => FORBIDDEN_DIRS.some((d) => d.toLowerCase() === s.toLowerCase()))) {
      out.push(`${f}: cartella del materiale del corso`);
    } else if (lower.endsWith('.pdf')) {
      out.push(`${f}: file PDF`);
    } else if (/\.html?$/.test(lower) && !ALLOWED_HTML.includes(f)) {
      out.push(`${f}: file HTML non ammesso`);
    } else if (/(^|\/)[^/]*_files\//.test(f)) {
      out.push(`${f}: risorse di una pagina web salvata`);
    } else if (FORBIDDEN_EXTS.some((ext) => lower.endsWith(ext)) && !ALLOWED_ASSETS.includes(f)) {
      out.push(`${f}: immagine raster o documento non ammesso`);
    }
  }
  return out;
}

export function missingIgnores(gitignore) {
  const lines = new Set(gitignore.split(/\r?\n/).map((l) => l.trim()));
  const required = [...FORBIDDEN_DIRS.map((d) => `/${d}/`), '*.pdf'];
  return required.filter((r) => !lines.has(r) && !lines.has(r.replace(/^\//, '')));
}
