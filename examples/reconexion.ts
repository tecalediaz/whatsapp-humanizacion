/**
 * Reconnection decision, pure and testable: what to do when the connection closes.
 * The `setTimeout(connect, delayMs)` stays outside, in the glue with the socket.
 */

/** Baileys close codes (`DisconnectReason`) that decide whether to reconnect. */
export const LOGGED_OUT = 401;
export const FORBIDDEN = 403;
export const CONNECTION_REPLACED = 440;

export const RECONNECT_BASE_MS = 3000;
export const RECONNECT_MAX_MS = 5 * 60_000;
/** A connection that lasted this long is stable: the next drop starts again at 3 s. */
export const STABLE_MS = 60_000;

export type ReconnectPlan =
  | { reconnect: true; delayMs: number }
  | { reconnect: false; reason: string };

/** Wait before attempt `attempt` (0, 1, 2…): 3 s, doubling, capped at 5 min. */
export function backoffDelay(attempt: number): number {
  return Math.min(RECONNECT_BASE_MS * 2 ** Math.max(0, attempt), RECONNECT_MAX_MS);
}

/**
 * `attempt` counts consecutive drops without a stable connection. Reconnecting in a loop risks
 * the line: on a logged-out, replaced or forbidden session there is no retry; the reason says
 * what to do. The reasons are user-facing strings (here in Rioplatense Spanish): translate them.
 */
export function planReconnect(code: number | undefined, attempt: number): ReconnectPlan {
  if (code === LOGGED_OUT) {
    return {
      reconnect: false,
      reason:
        'la sesión fue cerrada desde el teléfono. Borrá la carpeta de autenticación y volvé a vincular el dispositivo escaneando el QR.',
    };
  }
  if (code === CONNECTION_REPLACED) {
    return {
      reconnect: false,
      reason:
        'otra conexión con la misma sesión reemplazó a esta (¿hay otro bot corriendo?). No reconecto para no pelear por la sesión: cerrá el otro proceso y reiniciá.',
    };
  }
  if (code === FORBIDDEN) {
    return {
      reconnect: false,
      reason:
        'WhatsApp rechazó la conexión (prohibido): puede ser una restricción de la línea. No reconecto; revisá la línea en el teléfono y reiniciá cuando esté resuelto.',
    };
  }
  return { reconnect: true, delayMs: backoffDelay(attempt) };
}

/** How many consecutive drops so far: back to 0 if the previous connection was stable. */
export function nextAttempt(
  attempt: number,
  openedAt: number | undefined,
  closedAt: number,
): number {
  return openedAt !== undefined && closedAt - openedAt >= STABLE_MS ? 0 : attempt;
}

/*
 * Usage in the glue with the socket (sketch):
 *
 *   s.ev.on('connection.update', (u) => {
 *     if (u.isNewLogin) attempt = 0;             // just linked: do not carry the wait from the QRs
 *     if (u.connection === 'open') openedAt = Date.now();
 *     if (u.connection === 'close') {
 *       const code = (u.lastDisconnect?.error as { output?: { statusCode?: number } })?.output?.statusCode;
 *       attempt = nextAttempt(attempt, openedAt, Date.now());
 *       openedAt = undefined;
 *       const plan = planReconnect(code, attempt);
 *       if (!plan.reconnect) { status = 'stopped'; console.error(`WhatsApp: ${plan.reason}`); return; }
 *       attempt += 1;
 *       status = 'disconnected';
 *       setTimeout(connect, plan.delayMs);
 *     }
 *   });
 */
