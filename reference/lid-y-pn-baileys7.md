# LID and PN in Baileys 7

Since 2025 WhatsApp identifies users with a **LID** (`123456789012345@lid`) besides the phone number (**PN**, `5491155550001@s.whatsapp.net`). In Baileys 7 a message may arrive with the sender in either format, and if the bot compares against a number it fails silently: "it does not recognize me" is the typical symptom.

## Where each thing comes from

| Field of `WAMessage.key` | What it is |
|---|---|
| `remoteJid` | The chat: group (`@g.us`), private (`@s.whatsapp.net` or `@lid`), status (`status@broadcast`). |
| `remoteJidAlt` | If `remoteJid` is `@lid`, the number comes here (and vice versa). May be missing. |
| `participant` | In groups, who wrote. May be `@lid`. |
| `participantAlt` | The counterpart of `participant` in the other format. May be missing. |
| `fromMe` | Sent by this same line (from the phone or another device). |

## Rule: always work with the number

```ts
const key = raw.key;
const senderJid = key.participant
  ? (key.participantAlt ?? key.participant)
  : (key.remoteJidAlt ?? key.remoteJid);
```

If after that the sender is still `@lid` (the `*Alt` did not come), translate it with the Baileys table. It is asynchronous, so it goes in the inbound queue:

```ts
export async function resolveSender(m, pnForLid) {
  if (!m.senderJid.endsWith('@lid')) return m;
  try {
    const pn = await pnForLid(m.senderJid); // sock.signalRepository.lidMapping.getPNForLID(lid)
    return pn ? { ...m, senderJid: pn } : m;
  } catch {
    return m; // no translation: the message stays as it came
  }
}
```

If it could not be translated, the message **does not count** as from the work chat: better not to answer than to answer the wrong person.

## `userPart`

The user part of a JID is what comes before `@` **and before `:`** (the `:12` suffix is the device):

```ts
export const userPart = (jid: string) => (jid.split('@')[0] ?? '').split(':')[0] ?? '';
```

Compare numbers with `userPart(senderJid) === expectedNumber`, never with the full JID.

## What counts as the "work chat"

- **Group:** `remoteJid === configuredGroup`, done.
- **Private with a number:** `!fromMe`, the chat is `@s.whatsapp.net` or `@lid`, and `userPart(senderJid)` is the configured number. Statuses (`@broadcast`), channels (`@newsletter`) and groups do not count.

In a **group** the chat is recognized by `remoteJid`, but the sender is still resolved to a number (`participantAlt` or the table): it is needed to know who requested an action and who confirms it. If it could not be translated, the message is processed as from the group but it can neither open nor answer a confirmation.

`fromMe` is excluded in private because what the person writes **from the line's own phone** shows up as own: the bot must never answer itself nor take its own messages as requests.

## Recognizing the echo of what the bot sent

When sending, generate the id with `generateMessageIDV2(sock.user?.id)` and register it **before** `sendMessage`. When the echo comes back through `messages.upsert`, it is already known as the bot's and is not processed as input.

## Fixtures for tests

Keep real (anonymized) JSON for: text in group, quoted text, image with caption, own message, `protocolMessage`, LID participant with `participantAlt`, LID participant **without** `participantAlt`, private by number, private by LID. One test per case keeps a Baileys change from breaking recognition unnoticed.
