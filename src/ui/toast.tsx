import { useEffect, useState } from 'preact/hooks';

const TOAST_EVENT = 'app:toast';
let toastSeq = 0;

/** Mostra una notifica breve accessibile (aria-live="polite"). */
export function showToast(message: string): void {
  window.dispatchEvent(new CustomEvent(TOAST_EVENT, { detail: message }));
}

/** Copia testo negli appunti con notifica accessibile e fallback manuale. */
export function copyText(text: string, feedback = 'Copiato negli appunti'): void {
  if (navigator.clipboard?.writeText) {
    void navigator.clipboard
      .writeText(text)
      .then(() => showToast(feedback))
      .catch(() => window.prompt('Copia questo testo:', text));
  } else {
    window.prompt('Copia questo testo:', text);
  }
}

export function ToastHost() {
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onToast = (e: Event) => {
      const text = (e as CustomEvent<string>).detail;
      if (!text) return;
      toastSeq += 1;
      setToast({ id: toastSeq, text });
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setToast(null), 2600);
    };
    window.addEventListener(TOAST_EVENT, onToast);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener(TOAST_EVENT, onToast);
    };
  }, []);
  if (!toast) return null;
  return (
    <div class="toast-host" role="status" aria-live="polite" aria-atomic="true">
      <div class="toast" key={toast.id}>
        {toast.text}
      </div>
    </div>
  );
}
