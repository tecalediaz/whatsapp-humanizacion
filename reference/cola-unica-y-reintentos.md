# Single queue and retries

## Why one queue

A bot has several reasons to write at once: the preview to the chat, an error notice, the assistant's reply. If each one calls `sendMessage` on its own, they go out in parallel, arrive out of order and the human pacing disappears. The fix is a single queue where every job starts when the previous one finished, **whether it succeeded or failed**.

```ts
let tail: Promise<unknown> = Promise.resolve();

const enqueue = <T>(job: () => Promise<T>): Promise<T> => {
  const run = tail.then(job, job); // starts even if the previous one rejected
  tail = run.catch(() => {});      // the queue itself never stays rejected
  return run;                       // the caller sees its own result or error
};
```

Three details that matter:

- `tail.then(job, job)`: the next job also runs if the previous one rejected. Otherwise one failed send would jam the queue forever.
- `tail = run.catch(() => {})`: the internal queue never holds a rejection; the rejection goes only to the caller.
- The waits (reaction, typing, pauses) go **inside** the queued job, not before enqueueing.

Texts and photos share the **same** queue. Two separate queues allow a text and a photo at the same time again.

## Inbound queue too

Input is processed in order for the same reason: resolving the sender (LID → number) is asynchronous, and if two messages resolve in parallel they may reach the handler in a different order than the person wrote them. A confirmation ("yes") processed before the question that caused it is a real bug.

```ts
let inbox: Promise<void> = Promise.resolve();
s.ev.on('messages.upsert', ({ messages, type }) => {
  if (type !== 'notify' && type !== 'append') return;
  for (const raw of messages) {
    const m = toIncoming(raw);
    if (!m) continue;
    inbox = inbox.then(async () => {
      const resolved = await resolveSender(m, (lid) => s.signalRepository.lidMapping.getPNForLID(lid));
      safeDispatch(onMessage, resolved);
    });
  }
});
```

`safeDispatch` runs the handler without letting an error (synchronous or rejected promise) escape and kill the process.

## Retries: few, spaced, never automatic outward

- **WhatsApp message that fails to send:** do not retry in a loop. Log, let the queue continue and, if needed, notify once in the work chat. If the connection dropped, reconnection will take care of it; if not, retrying every second only adds noise.
- **Stuck media upload:** `mediaUploadTimeoutMs: 60_000` so a photo that will not upload does not stall the single queue indefinitely.
- **Outward action that failed (publish):** the retry is requested by a person ("retry #12") and goes through confirmation like any action.
- **Reconnection:** the only automatic retry, with backoff and terminal codes. See [reconexion-y-sesiones.md](reconexion-y-sesiones.md).

## Take the socket at send time, not at enqueue time

Between a send entering the queue and its turn, several seconds and a reconnection may pass. Keep a `live()` function that returns the current socket and call it inside the job, right before `sendMessage`. Call it when enqueueing too, to fail fast when there is no connection.

## Quoting messages

Replying with a quote (`quoted`) needs the full original message. Keep the last N messages (500 is enough) in a `Map` bounded by id; if the requested id is gone, send without the quote and log it. Never fail a send because you could not quote.
