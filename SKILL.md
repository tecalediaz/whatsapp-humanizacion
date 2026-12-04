---
name: whatsapp-humanizacion
description: "Builds and reviews WhatsApp bots on Baileys (or similar) that run on a line you own and must behave like a person: a single send queue with human pacing, no automatic presence or read receipts, human confirmation before any outward action, cautious reconnection, LID/PN sender resolution in Baileys 7, and tests that run without the network. Use when writing or fixing a WhatsApp client, when messages go out in bursts, when the bot does not recognize an @lid sender, when something was published without approval, or when someone asks for 'human pacing' or 'so it does not look like a bot'."
version: 1.0.0
license: MIT
---

# WhatsApp with human pacing (Baileys)

A WhatsApp line that serves its own contacts through a bot has to behave like the person who would be using it: one message at a time, a moment before answering, "typing…" for a while proportional to the text, no twenty photos in a blink, and nothing published or broadcast without someone approving it. That is not "dodging controls": it is respect for the person on the other side and for the line in use.

**Core principle:** everything the bot does outward goes through a single queue, with random waits inside human ranges, and actions with consequences (publish, broadcast, cancel) wait for a person's "yes".

**Out of scope, always:** bulk sends, messages to strangers, number rotation, hiding automation, "anti-ban" packages. See [reference/que-no-hacer.md](reference/que-no-hacer.md). If the request goes that way, say so and do not build it.

## When this applies

- You are creating or touching a bot's WhatsApp client (`makeWASocket`, `sendMessage`, `sendPresenceUpdate`, reconnection).
- The bot writes to real people from a line you own (the company's, the team's, the person's).
- Someone reports "the line keeps disconnecting", "messages arrive in bursts", "it does not recognize who writes" (`@lid`), "it published without anyone approving".
- You have to test without the network (no real WhatsApp, no real waits).

## Principles

| # | Principle | Why |
|---|---|---|
| 1 | **One outgoing queue.** Texts and photos share a queue: nothing goes out in parallel, even when two parts of the program send at once. | Two simultaneous sends are the clearest machine signature and they break the order of the conversation. |
| 2 | **Random waits inside ranges, never fixed.** Reaction 1.5–4 s; "typing…" 25–45 ms per character clamped to 1.2–6 s; 0.8–2.5 s between photos. | A fixed interval is as robotic as no wait at all. |
| 3 | **No "online" presence, no automatic read receipts.** `markOnlineOnConnect: false`; never `available`/`unavailable`; never `readMessages` from code. | If the bot shows as "online", the real phone stops getting notifications. Marking as read what nobody read is a lie. |
| 4 | **The bot only writes in its work chat.** It answers whoever talks to it there; it never starts conversations with third parties nor sends to lists. | A line that writes to people who did not write first is spam, however polite the text. |
| 5 | **Human confirmation before acting outward.** Publish, broadcast, cancel or retry ask for a "yes" that expires (10 min), only from whoever requested the action and only with a message sent after the question. | A model or a parser can be wrong; the person is the last barrier. |
| 6 | **Hourly and daily caps, with random slack.** And on any block notice: stop, report, pause (24 h, persisted). | Retrying against a block makes it worse. |
| 7 | **Reconnection with backoff and terminal codes.** 3 s doubling up to 5 min; on 401 (logged out), 403 (forbidden) or 440 (replaced) do not reconnect: report and stop. | Reconnecting in a loop against a closed session risks the line. |
| 8 | **Sender by phone number, not LID.** In Baileys 7 the sender may arrive as `@lid`: use `participantAlt`/`remoteJidAlt` and, if missing, the `lidMapping` table. | If you do not know who writes, you cannot decide whether to answer. |
| 9 | **Natural texts in the line's language.** Short, conversational, no Markdown headings or tables; WhatsApp `*bold*`. Every error says what happened and what to do. | It is a conversation, not a log. |
| 10 | **Everything injectable and tested offline.** `sleep`, `random`, `now` are injected; tests use doubles and fake clocks. A `--dry-run`/`DRY_RUN=1` mode with a visible prefix and separate data. | If it cannot be tested dry, it gets tested live on the real line. Bad. |

## Workflow

1. **Map the outputs.** List every place where the program sends something over WhatsApp or acts outward (publish, broadcast, reply). All of them must go through a single wrapped client.
2. **Put the pacer in front of the socket.** One `createPacer({ sleep, random })` with a single queue for `text()` and `images()`. Copy [examples/pacer.ts](examples/pacer.ts). Numbers in [reference/ritmo-y-pausas.md](reference/ritmo-y-pausas.md).
3. **Turn off the automatic stuff.** `markOnlineOnConnect: false`, `syncFullHistory: false`, no `readMessages`, logger at `warn`. [reference/presencia-y-leidos.md](reference/presencia-y-leidos.md).
4. **Filter the input.** Work chat only; ignore `fromMe`, statuses (`@broadcast`), channels; resolve `@lid` to a number. [reference/lid-y-pn-baileys7.md](reference/lid-y-pn-baileys7.md).
5. **Add confirmation.** Outward actions return a question and stay pending with a TTL; only a later "yes" from the same person runs them. [reference/confirmacion-humana.md](reference/confirmacion-humana.md) and [examples/cliente-con-confirmacion.ts](examples/cliente-con-confirmacion.ts).
6. **Add caps and the brake.** Hourly cap per account with random release; persisted pause on block. [reference/limites-y-topes.md](reference/limites-y-topes.md).
7. **Cautious reconnection.** A pure, tested `planReconnect(code, attempt)`. [reference/reconexion-y-sesiones.md](reference/reconexion-y-sesiones.md) and [examples/reconexion.ts](examples/reconexion.ts).
8. **Write the texts like a person.** [reference/textos-naturales.md](reference/textos-naturales.md).
9. **Test dry.** Tests with a `sleep` that records instead of waiting; `DRY_RUN` with the `🧪 PRUEBA — ` prefix and a separate database. [reference/dry-run-y-pruebas.md](reference/dry-run-y-pruebas.md) and [examples/pacer.test.ts](examples/pacer.test.ts).
10. **Review against the checklist** below before calling it done.

## Review checklist

- [ ] There is a single exit point (`sendText`/`sendImages`) and everything goes through it.
- [ ] Texts and photos share the same queue; a failed send does not stop the next one.
- [ ] Every wait is random inside a range; there are no fixed `setTimeout(fn, 2000)` toward the outside.
- [ ] "typing…" shows before the text and is cleared before sending; if `sendPresenceUpdate` fails, the text goes out anyway.
- [ ] `markOnlineOnConnect: false`; no `available`, `unavailable` or `readMessages` in the code.
- [ ] The bot ignores its own messages (`fromMe`), statuses and channels; it only serves the work chat.
- [ ] `@lid` senders are translated to a number (`*Alt` or `lidMapping`); without a number, the message does not count as from the work chat.
- [ ] Publish/broadcast/cancel/retry ask for confirmation; it expires after 10 min; only the requester answers; only a message after the question counts.
- [ ] There is an hourly cap per account and the release time carries random slack.
- [ ] On a block notice the bot stops, reports and pauses (persisted on disk).
- [ ] Reconnection: backoff 3 s → 5 min; 401/403/440 do not reconnect and explain what to do; the counter resets after 60 s of stable connection.
- [ ] Texts a person sees are natural in the line's language and every error says what to do.
- [ ] `sleep`, `random` and `now` are injected; tests run without network and without waiting.
- [ ] There is a test mode that does not publish, prefixes everything and uses separate data.
- [ ] No "anti-ban" packages, number rotation, bulk sends or broadcast lists to third parties.

## Reference by topic

| Topic | File |
|---|---|
| Pacing, waits and concrete numbers | [reference/ritmo-y-pausas.md](reference/ritmo-y-pausas.md) |
| Presence and read receipts | [reference/presencia-y-leidos.md](reference/presencia-y-leidos.md) |
| Single queue and retries | [reference/cola-unica-y-reintentos.md](reference/cola-unica-y-reintentos.md) |
| Hourly/daily limits and caps | [reference/limites-y-topes.md](reference/limites-y-topes.md) |
| Human confirmation before acting | [reference/confirmacion-humana.md](reference/confirmacion-humana.md) |
| Natural texts | [reference/textos-naturales.md](reference/textos-naturales.md) |
| Reconnection and sessions | [reference/reconexion-y-sesiones.md](reference/reconexion-y-sesiones.md) |
| LID and PN in Baileys 7 | [reference/lid-y-pn-baileys7.md](reference/lid-y-pn-baileys7.md) |
| Dry run and offline tests | [reference/dry-run-y-pruebas.md](reference/dry-run-y-pruebas.md) |
| What NOT to do | [reference/que-no-hacer.md](reference/que-no-hacer.md) |

## Examples ready to copy

| File | What it is |
|---|---|
| [examples/pacer.ts](examples/pacer.ts) | Single queue with reaction, "typing…" and pauses between photos. |
| [examples/cliente-con-confirmacion.ts](examples/cliente-con-confirmacion.ts) | Socket wrapper (`sendText`/`sendImages`) and confirmation flow with TTL. |
| [examples/reconexion.ts](examples/reconexion.ts) | Pure `planReconnect`, `backoffDelay` and `nextAttempt`. |
| [examples/jid.ts](examples/jid.ts) | Work chat, `userPart`, LID → number resolution. |
| [examples/pacer.test.ts](examples/pacer.test.ts) | Tests with fake `sleep` and `random` (`node:test`). |

The examples are TypeScript for Node ≥ 22 with ESM and `node:test`; they depend on no package except `baileys` where noted. User-facing strings in the examples are in Rioplatense Spanish because that is the language of the line they come from: translate them to yours.
