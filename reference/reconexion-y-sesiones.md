# Reconnection and sessions

A WhatsApp session linked by QR is one more device on the line. Treating it with care is caring for the line.

## Backoff

| Attempt | Wait |
|---|---|
| 0 | 3 s |
| 1 | 6 s |
| 2 | 12 s |
| 3 | 24 s |
| … | doubles |
| 7 onward | 5 min (cap) |

```ts
export const RECONNECT_BASE_MS = 3000;
export const RECONNECT_MAX_MS = 5 * 60_000;
export const backoffDelay = (attempt: number) =>
  Math.min(RECONNECT_BASE_MS * 2 ** Math.max(0, attempt), RECONNECT_MAX_MS);
```

The attempt counter resets to 0 only if the previous connection was **stable** (lasted at least 60 s). A connection that opens and drops at once does not reset the counter: that is what prevents the "connect, drop, connect, drop" loop every 3 seconds.

## Terminal codes: do not reconnect

| Code (`DisconnectReason`) | Meaning | What the bot does |
|---|---|---|
| **401** `loggedOut` | The session was closed from the phone. | Stops. Reports: "delete the auth folder and link again by scanning the QR". |
| **403** `forbidden` | WhatsApp refused the connection; may be a restriction on the line. | Stops. Reports: "check the line on the phone and restart when it is resolved". |
| **440** `connectionReplaced` | Another connection with the same session replaced this one. | Stops. Reports: "is another bot running? close the other process and restart". Does not fight for the session. |
| Anything else (428, 515, `undefined`…) | Normal drop, restart requested by WhatsApp after linking, network. | Reconnects with the attempt's backoff. |

Reconnecting in a loop on 401 or 403 is exactly what not to do to a line: it insists against an explicit refusal.

## `isNewLogin`

Right after linking, WhatsApp asks to reconnect immediately (515). That drop must not carry the wait accumulated from the QRs shown before: on `isNewLogin`, the counter goes back to 0.

## Visible state

Expose a simple state: `connected`, `disconnected`, `waiting_qr`, `stopped`. `stopped` means "I will not reconnect on my own": whoever looks at the panel or the log must tell it apart from a transient drop.

## Session on disk

- `useMultiFileAuthState` in a project folder of its own (`data/wa/`), restrictive permissions, **outside git**.
- One instance per session. If two bots are needed, they are two separate links; never copy the credentials folder to another machine and run both.
- To "reset": delete the folder and scan again. There is no shortcut.

## Downtime notice

If the disconnection lasts longer than a threshold (10 min), one notice **once** to the work chat when it comes back, or through another channel if there is one. Never a notice per retry.

## Tests

`planReconnect(code, attempt)` and `nextAttempt(attempt, openedAt, closedAt)` are pure functions: test them with a table of cases and no socket. The `setTimeout(connect, delay)` stays in the glue layer, which is not tested with real time.
