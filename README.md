<div align="center">

<img src="assets/tecalediaz.svg" alt="TecAlediaz" width="280">

# whatsapp-humanizacion

**An agent skill for WhatsApp bots on Baileys that behave like a person: one queue, human pacing, confirmation before acting, and tests that run offline.**

<a href="SKILL.md"><img src="https://img.shields.io/badge/Agent-skill-0066CC?style=for-the-badge" alt="Agent skill"/></a>
<img src="https://img.shields.io/badge/Baileys-7.x-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" alt="Baileys 7"/>
<img src="https://img.shields.io/badge/TypeScript-examples-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript examples"/>
<a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-0A0D14?style=for-the-badge" alt="MIT License"/></a>
<a href="https://tecalediaz.com"><img src="https://img.shields.io/badge/by-TecAlediaz-e94560?style=for-the-badge&labelColor=0A0D14" alt="by TecAlediaz"/></a>

</div>

<br/>

## What is it?

A **skill** (a folder with a `SKILL.md`, topic references and copy-ready examples) that teaches a coding agent, or anyone who reads it, how to build and review a WhatsApp bot on a line you own without it looking like a machine or putting the line at risk:

- **One outgoing queue** with random waits: 1.5–4 s reaction, "typing…" proportional to the text, pauses between photos.
- **Nothing automatic that lies:** no "online" presence, no read receipts from code, no bursts.
- **The bot only writes in its work chat** and never starts conversations with third parties.
- **Human confirmation** (a "yes" that expires) before publishing, broadcasting, cancelling or retrying.
- **Hourly caps, a brake on blocks, reconnection with backoff** and terminal codes that are never retried.
- **LID/PN senders in Baileys 7** resolved to phone numbers.
- **Dry-run mode** and tests with fake clocks that run without the network.

It comes from running [AlContent](https://github.com/tecalediaz/AlContent) in production: a local bot that receives post templates over WhatsApp and publishes to Instagram and Facebook once a person approves.

> **Legitimate scope.** This skill is for a line you own serving its own contacts with respect. It does not include, and explicitly rejects, techniques to evade spam detection, bulk sends, number rotation or "anti-ban" packages. See [`reference/que-no-hacer.md`](reference/que-no-hacer.md).

## What is it for?

| Situation | What the skill gives you |
|---|---|
| You are writing a bot's WhatsApp client | A pacer and a socket wrapper ready to copy. |
| "The line sends everything in a burst" | The single queue and the pacing numbers. |
| "It does not recognize who writes" (`@lid`) | How to resolve LID to a number and what counts as the work chat. |
| "It published without anyone approving" | The confirmation flow: expiry, same requester, message after the question. |
| "It disconnects and reconnects in a loop" | Backoff 3 s → 5 min and the 401/403/440 codes that are never retried. |
| You need to test without the real line | Injected `sleep`/`random`/`now`, fixtures and `DRY_RUN` mode. |

## Install

The skill follows the open `SKILL.md` format, so any agent that loads skills from a folder can use it.

**As a personal skill** (available in all your projects):

```bash
git clone https://github.com/tecalediaz/whatsapp-humanizacion.git ~/.claude/skills/whatsapp-humanizacion
```

**In one project only:**

```bash
git clone https://github.com/tecalediaz/whatsapp-humanizacion.git .claude/skills/whatsapp-humanizacion
```

Other agents read `~/.agents/skills/` as well; clone it there if that is your runtime.

The skill triggers on its own when the request matches its `description` (WhatsApp bot, Baileys, human pacing, LID, confirmation). You can also invoke it by name: `/whatsapp-humanizacion`.

## Use

Ask your agent for something like:

- "Build the bot's WhatsApp client with human pacing."
- "Review `src/whatsapp/` against the humanization skill."
- "The bot does not recognize me when I write from my phone: it arrives as `@lid`."
- "Add confirmation before publishing."

The agent follows the workflow in `SKILL.md`, reads the reference for the topic and copies the examples it needs. The **review checklist** in `SKILL.md` is what decides whether it is done.

The examples also work on their own:

```bash
node --test examples/pacer.test.ts
```

## Principles at a glance

| # | Principle | Number or rule |
|---|---|---|
| 1 | One outgoing queue | Texts and photos share a queue; a failure does not stop the next |
| 2 | Random waits, never fixed | Reaction 1.5–4 s · typing 25–45 ms/char clamped to 1.2–6 s · photos 0.8–2.5 s |
| 3 | No presence or read receipts from code | `markOnlineOnConnect: false`; never `available`/`readMessages` |
| 4 | Work chat only | Ignores `fromMe`, statuses, channels; never starts conversations |
| 5 | Human confirmation | "yes"/"no" · expires in 10 min · same person · message after the question |
| 6 | Caps and brake | 3 actions/hour/account with random release · 24 h persisted pause on block |
| 7 | Cautious reconnection | 3 s doubling up to 5 min · 401/403/440 never reconnect |
| 8 | Sender by number | `participantAlt`/`remoteJidAlt`, else `lidMapping.getPNForLID` |
| 9 | Natural texts | Short, conversational, WhatsApp `*bold*`, every error says what to do |
| 10 | Everything injectable | `sleep`/`random`/`now` injected · `DRY_RUN` with the `🧪 PRUEBA — ` prefix |

## Repository layout

```
whatsapp-humanizacion/
├── SKILL.md                         # Principles, workflow and review checklist
├── reference/
│   ├── ritmo-y-pausas.md            # Concrete pacing numbers
│   ├── presencia-y-leidos.md        # No "online", no automatic read receipts
│   ├── cola-unica-y-reintentos.md   # Outbound and inbound queues
│   ├── limites-y-topes.md           # Hourly/daily caps and the brake on blocks
│   ├── confirmacion-humana.md       # An expiring "yes" before acting
│   ├── textos-naturales.md          # How the bot writes
│   ├── reconexion-y-sesiones.md     # Backoff and terminal codes
│   ├── lid-y-pn-baileys7.md         # Identifying senders in Baileys 7
│   ├── dry-run-y-pruebas.md         # Offline tests and test mode
│   └── que-no-hacer.md              # Ethical and technical limits
├── examples/
│   ├── pacer.ts                     # Single queue with human pacing
│   ├── pacer.test.ts                # Tests with fake clocks (node:test)
│   ├── cliente-con-confirmacion.ts  # Socket wrapper + confirmations
│   ├── reconexion.ts                # planReconnect / backoffDelay / nextAttempt
│   └── jid.ts                       # Work chat, userPart, LID → number
├── assets/                          # Logo
├── LICENSE
└── README.md
```

The reference and example file names are in Spanish (they match the project this was extracted from); their content is in English. User-facing strings inside the examples are Rioplatense Spanish, the language of that line: translate them to yours.

## License

[MIT](LICENSE) © 2026 [TecAlediaz](https://tecalediaz.com)
