// Uso: node tools/balance.js [partidas]. Reparte las partidas entre varios hilos.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { playout } from './bot.js';

if (!isMainThread) {
  const out = [];
  for (let i = workerData.from; i <= workerData.total; i += workerData.step) {
    const cls = Object.keys(globalThis.ZS.CLASSES)[i % 4];
    const { phase, floor, cause, turn } = playout(i, 8000, undefined, cls);
    out.push({ phase, floor, cause, turn, cls });
  }
  parentPort.postMessage(out);
} else {
  const total = Number(process.argv[2]) || 400;
  const step = Math.max(1, Math.min(6, availableParallelism() - 2));
  const parts = await Promise.all(Array.from({ length: step }, (_, k) => new Promise((ok, fail) => {
    new Worker(new URL(import.meta.url), { workerData: { from: k + 1, total, step } }).on('message', ok).on('error', fail);
  })));
  const all = parts.flat();
  const count = (list, f) => list.reduce((a, s) => ({ ...a, [f(s)]: (a[f(s)] || 0) + 1 }), {});
  const won = all.filter((s) => s.phase === 'won'), dead = all.filter((s) => s.phase === 'dead');
  console.log({
    partidas: all.length, victoriasPorPersonaje: count(won, (s) => s.cls), victorias: won.length, atascadas: all.length - won.length - dead.length,
    turnosPorVictoria: Math.round(won.reduce((a, s) => a + s.turn, 0) / (won.length || 1)),
    muertesPorPlanta: count(dead, (s) => s.floor), causas: count(dead, (s) => s.cause),
  });
}
