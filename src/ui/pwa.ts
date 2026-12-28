import { useEffect, useState } from 'preact/hooks';

export interface PwaStatus {
  offlineReady: boolean;
  updateAvailable: boolean;
  applyUpdate: () => void;
}

export function usePwaStatus(): PwaStatus {
  const [offlineReady, setOfflineReady] = useState(false);
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (
      !import.meta.env.PROD ||
      typeof navigator === 'undefined' ||
      !('serviceWorker' in navigator)
    ) {
      return;
    }

    let cancelled = false;
    let refreshing = false;
    let pageHadController = Boolean(navigator.serviceWorker.controller);

    const onControllerChange = () => {
      // Prima installazione: clients.claim() prende il controllo di una pagina che non
      // aveva ancora un service worker. Non è un aggiornamento, quindi niente reload.
      if (!pageHadController) {
        pageHadController = true;
        return;
      }
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    const watchWorker = (worker: ServiceWorker | null, hadController: boolean) => {
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        if (cancelled || worker.state !== 'installed') return;
        if (hadController) setWaiting(worker);
        else setOfflineReady(true);
      });
    };

    const base = import.meta.env.BASE_URL;
    navigator.serviceWorker
      .register(`${base}sw.js`, { scope: base })
      .then((reg) => {
        if (cancelled) return;
        if (reg.active && !reg.waiting) setOfflineReady(true);
        if (reg.waiting) {
          if (navigator.serviceWorker.controller) setWaiting(reg.waiting);
          else setOfflineReady(true);
        }
        reg.addEventListener('updatefound', () => {
          watchWorker(reg.installing, Boolean(navigator.serviceWorker.controller));
        });
      })
      .catch(() => {
        // Ambiente offline o browser senza supporto SW.
      });

    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  const applyUpdate = () => {
    waiting?.postMessage({ type: 'SKIP_WAITING' });
  };

  return {
    offlineReady,
    updateAvailable: waiting !== null,
    applyUpdate,
  };
}
