// vim: set ts=2 sts=2 sw=2 et:
//
// GR Cup fork: the same desk open on several computers. Every browser sends its changes to GR Cup (sync.ts); the
// server then publishes the admin event «openlifter.mesa» on the competition stream. The other browsers of that
// meet ask for the entries changed since their last look (GET …/openlifter/cambios) and apply only the fields that
// differ, so OpenLifter re-renders just the rows that changed. The browser that made the change ignores its own
// event. A reconnection or a tab shown again catches up with the same request.

import { api, tokenActual } from "./api";
import { aplicarCambiosRemotos, CambiosMesa, getGrcup, miDispositivo, subscribeGrcup } from "./sync";

let cid = ""; // competition whose stream is open
let ctrl: AbortController | null = null;
let desde = ""; // «ahora» of the last answer, minus a margin (a sync that committed late is not missed)
let mesaDesde = "";
let enVuelo = false;
let otraVez = false;
let timer: ReturnType<typeof setTimeout> | null = null;

const esperar = (ms: number, signal: AbortSignal) =>
  new Promise<void>((r) => {
    const t = setTimeout(r, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(t);
      r();
    });
  });

function listo(): boolean {
  const g = getGrcup();
  return !!(g.usuario && g.competicion && g.activo && g.mesa && !g.abriendo);
}

// ponerAlDia fetches what changed in this browser's meet and applies it. One request at a time; a call while one
// flies runs once more afterwards.
export async function ponerAlDia(): Promise<void> {
  if (!listo()) return;
  if (enVuelo) {
    otraVez = true;
    return;
  }
  enVuelo = true;
  try {
    const g = getGrcup();
    if (mesaDesde !== g.mesa) {
      desde = ""; // another meet: start from all its entries (the diff keeps it to what really differs)
      mesaDesde = g.mesa;
    }
    const q = "mesa=" + encodeURIComponent(g.mesa) + (desde ? "&desde=" + encodeURIComponent(desde) : "");
    const r = await api<CambiosMesa>("GET", `/api/admin/competiciones/${g.competicion!.id}/openlifter/cambios?${q}`);
    if (getGrcup().mesa !== mesaDesde) return; // the meet changed while the request flew
    desde = new Date(Date.parse(r.ahora) - 5000).toISOString();
    aplicarCambiosRemotos(r);
  } catch (e) {
    // no network or an old platform without the endpoint: the next event or reconnection retries
  } finally {
    enVuelo = false;
    if (otraVez) {
      otraVez = false;
      void ponerAlDia();
    }
  }
}

function programar(ms: number) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void ponerAlDia();
  }, ms);
}

// procesar handles one SSE frame of the competition stream. Returns false when the server asks to reconnect.
function procesar(frame: string): boolean {
  let evento = "";
  let datos = "";
  frame.split("\n").forEach((linea) => {
    if (linea.startsWith("event: ")) evento = linea.slice(7).trim();
    else if (linea.startsWith("data: ")) datos += linea.slice(6);
  });
  if (evento === "reautenticar" || evento === "reconectar") return false;
  if (evento !== "openlifter.mesa" || !datos) return true;
  try {
    const d = (JSON.parse(datos).datos || {}) as { mesa?: string; dispositivo?: string };
    if (d.mesa === getGrcup().mesa && d.dispositivo !== miDispositivo()) programar(120);
  } catch (e) {
    // malformed frame: ignored
  }
  return true;
}

async function escuchar(competicion: string, signal: AbortSignal): Promise<void> {
  let fallos = 0;
  while (!signal.aborted) {
    try {
      const token = await tokenActual();
      if (!token) throw new Error("sin sesión");
      const res = await fetch(`/api/admin/competiciones/${competicion}/stream`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "text/event-stream" },
        credentials: "same-origin",
        cache: "no-store",
        signal,
      });
      if (!res.ok || !res.body) throw new Error(String(res.status));
      fallos = 0;
      programar(0); // catch up with what changed while disconnected
      const lector = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      let seguir = true;
      while (seguir) {
        const { value, done } = await lector.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i = buf.indexOf("\n\n");
        while (seguir && i >= 0) {
          seguir = procesar(buf.slice(0, i));
          buf = buf.slice(i + 2);
          i = buf.indexOf("\n\n");
        }
      }
      lector.cancel().catch(() => undefined);
    } catch (e) {
      if (signal.aborted) return;
      fallos++;
    }
    // back-off with jitter, capped at 30 s (a stream closed by the server reconnects at once)
    const base = fallos === 0 ? 300 : Math.min(30000, 1000 * 2 ** Math.min(fallos, 5));
    await esperar(Math.round(base * (0.8 + Math.random() * 0.4)), signal);
  }
}

// Opens the stream while the desk is signed in with an open meet, and closes it otherwise.
function revisar() {
  const g = getGrcup();
  const quiere = listo() ? g.competicion!.id : "";
  if (quiere === cid) return;
  if (ctrl) ctrl.abort();
  ctrl = null;
  cid = quiere;
  if (cid) {
    ctrl = new AbortController();
    void escuchar(cid, ctrl.signal);
  }
}

if (typeof window !== "undefined") {
  subscribeGrcup(revisar);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") programar(0);
  });
}
