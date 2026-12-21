/**
 * Ora "vera" presa dal server, per non dipendere dall'orologio del computer.
 *
 * Se l'orologio del PC è indietro o avanti (per esempio dopo un reset del
 * CMOS), i bigliettini avrebbero un'ora sbagliata e finirebbero fuori ordine.
 * Qui misuriamo di quanto sbaglia l'orologio locale leggendo l'intestazione
 * `Date` della risposta del server che ospita l'app.
 */
const KEY = 'penguin-clock-offset';

let offset = (() => {
  try {
    return Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return 0;
  }
})();
let pending: Promise<void> | null = null;
let lastSync = 0;

async function measure() {
  const t0 = Date.now();
  const res = await fetch(`/?clock=${t0}`, { method: 'HEAD', cache: 'no-store' });
  const t1 = Date.now();
  const header = res.headers.get('date');
  const server = header ? Date.parse(header) : NaN;
  if (!Number.isFinite(server)) return;
  // L'intestazione ha la precisione del secondo: +500 ms per stare a metà
  offset = server + 500 - (t0 + t1) / 2;
  lastSync = t1;
  try {
    localStorage.setItem(KEY, String(Math.round(offset)));
  } catch {
    /* ignore */
  }
}

/** Aggiorna la differenza con l'ora del server (al massimo una volta ogni 10 minuti). */
export function syncServerClock(force = false): Promise<void> {
  if (!force && Date.now() - lastSync < 10 * 60_000) return Promise.resolve();
  pending ??= measure()
    .catch(() => {
      /* offline: si tiene l'ultima differenza nota */
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}

/** Adesso, secondo il server. */
export const serverNow = () => Math.round(Date.now() + offset);

/** Come `serverNow`, ma prima prova a riallinearsi (senza aspettare più di 2 secondi). */
export async function serverNowFresh() {
  await Promise.race([syncServerClock(), new Promise((r) => setTimeout(r, 2000))]);
  return serverNow();
}
