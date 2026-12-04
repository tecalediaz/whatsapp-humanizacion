# Pacing and pauses

What sets a person apart from a script is not that they type slowly: it is that **they never type the same way twice**. So every wait is a random number inside a range, and the ranges come from how someone types on a phone.

## Reference numbers

| Moment | Range | How it is computed |
|---|---|---|
| Reaction before starting to type | **1.5 – 4 s** | Uniform in the range. Time to read and think. |
| "typing…" for a text | **25 – 45 ms per character**, clamped to **1.2 – 6 s** | `clamp(length × U(25, 45), 1200, 6000)`. The 6 s cap keeps a long text from taking a minute; the 1.2 s floor avoids a 100 ms "typing…". |
| Between photos of one send | **0.8 – 2.5 s** | Uniform. The first photo carries the reaction wait, the rest the short pause. |
| Between two outward actions (publish to a network, open another profile) | **60 – 180 s** | See [limites-y-topes.md](limites-y-topes.md). |
| Reopening the same profile or account | **300 – 600 s** | Same. |

These are the values a production bot uses on a WhatsApp Business line. They are not magic: they make a preview with 20 photos take about half a minute to arrive, which is what a person would take sending them from the gallery.

## How to measure length

Use `[...text].length` (code points), not `text.length`: emojis and composed accents count as one typed character, not two or four UTF-16 units.

## Order for a text

1. Wait the reaction.
2. `sendPresenceUpdate('composing', jid)`.
3. Wait the typing time.
4. `sendPresenceUpdate('paused', jid)`.
5. `sendMessage`.

If step 2 or 4 fails (presence sometimes fails right after a reconnection), log it and **send anyway**: presence is cosmetic; the message is what matters.

## Order for several photos

1. Wait the reaction.
2. Photo 1 (with the caption, if any).
3. Short pause, photo 2. Short pause, photo 3…

No "typing…" for photos: on the phone it would show "recording" or nothing; the natural thing is photos appearing one by one with a small gap.

## What not to do with pacing

- A fixed `setTimeout(send, 2000)`. It is as detectable as no wait and it shows in the conversation.
- Waits outside the queue: if each caller waits on its own, two callers wait in parallel and go out together. The wait lives **inside** the queued job.
- Speeding up "because it is a test". Test mode changes the destination and the prefix, not the pacing: if pacing is not tested, it is discovered live.

## Injecting `sleep` and `random`

```ts
const pacer = createPacer({
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  random: Math.random,
});
```

In tests, `sleep` records the number and resolves immediately; `random` returns a fixed value (0 for the minimums, 0.999 for the maximums). A test that walks through 20 photos runs in milliseconds and checks exact numbers. See [dry-run-y-pruebas.md](dry-run-y-pruebas.md).
