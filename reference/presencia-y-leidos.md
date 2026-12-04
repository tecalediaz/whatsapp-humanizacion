# Presence and read receipts

## Never "online"

```ts
makeWASocket({
  auth: state,
  logger,
  syncFullHistory: false,
  markOnlineOnConnect: false,
});
```

`markOnlineOnConnect: false` is mandatory when the line is also used from a phone. If the bot shows as "online", WhatsApp assumes someone is looking at that session and **the phone stops receiving notifications**. The team finds out late and blames the bot, rightly.

Do not send `sendPresenceUpdate('available')` or `'unavailable'` on your own either. The only presences the bot uses are `composing` and `paused`, always aimed at a specific chat and always around a text that is actually sent.

## Never automatic read receipts

Do not call `readMessages` or `sendReceipt` automatically. Blue ticks are a signal between people: they mean "someone read it". A bot that marks everything incoming as read is lying, and it makes the writer wait for an answer that is not coming.

If the flow needs the person in charge to see the messages, they will see them on the phone and mark them themselves.

## `syncFullHistory: false`

The bot does not need the line's full history to work, and downloading it on every link is needless traffic. Fewer third-party data on disk is also less privacy risk.

## Logger at `warn`

Baileys at `info` or `debug` writes one line per event, chat contents included. In production keep a minimal logger that drops `trace`/`debug`/`info` and sends `warn`/`error` to stderr. Messages from other people that reach the line are neither stored nor displayed.

## Guard test

A test that reads the source and fails if someone removes the option is cheap and prevents a silent regression:

```ts
test('the socket never marks the line online', () => {
  const src = readFileSync(new URL('../src/whatsapp/client.ts', import.meta.url), 'utf8');
  assert.match(src, /markOnlineOnConnect: false/);
  assert.doesNotMatch(src, /readMessages|'available'|'unavailable'/);
});
```
