// Page helpers: visibility-aware refresh timers and cleanup registry.
export function every(ms, fn) {
  let busy = false;
  const id = setInterval(async () => { if (document.hidden || busy) return; busy = true; try { await fn(); } catch (e) { console.warn(e); } finally { busy = false; } }, ms);
  return () => clearInterval(id);
}
export function cleanup() { const fns = []; return { add: (f) => fns.push(f), run: () => { fns.splice(0).forEach((f) => { try { f(); } catch { /* ignore */ } }); } }; }
