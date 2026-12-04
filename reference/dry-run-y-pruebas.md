# Dry run and offline tests

If it cannot be tested dry, it ends up tested on the real line with real people on the other side. The rule: **every wait, every random value and every clock is injected**, and there is a test mode that walks the whole flow without publishing.

## Injection

```ts
interface Clock { now(): number; sleep(ms: number): Promise<void>; random(): number }
```

- Production: `Date.now`, `setTimeout`, `Math.random`.
- Tests: `now` advances by hand, `sleep` records the number and resolves at once, `random` returns a fixed value.

With that, a test that simulates an hour of caps runs in milliseconds and asserts exact numbers (`1500`, `2500`, `6000`), not "roughly".

## Pacing test pattern

```ts
function setup(r: number) {
  const log: string[] = [];
  const pacer = createPacer({
    sleep: async (ms) => { log.push(`sleep ${ms}`); },
    random: () => r,
  });
  const presence = async (state: string, jid: string) => { log.push(`${state} ${jid}`); };
  return { log, pacer, presence };
}

test('text: reaction, composing, typing, paused, send', async () => {
  const { log, pacer, presence } = setup(0);
  await pacer.text('g@g.us', 100, presence, async () => { log.push('send'); return 'ok'; });
  assert.deepEqual(log, ['sleep 1500', 'composing g@g.us', 'sleep 2500', 'paused g@g.us', 'send']);
});
```

`r = 0` tests the minimums; `r = 0.999` the maximums; the `clamp` is tested with a 3-character and a 5000-character text. See [../examples/pacer.test.ts](../examples/pacer.test.ts).

## What to test offline

| Piece | How |
|---|---|
| Pacer | Fake `sleep`/`random`; two sends at once do not overlap; a failed send does not stop the next. |
| Reconnection | Code → plan table; backoff per attempt; counter reset after 60 s stable. |
| Input | JSON fixtures of `WAMessage` (text, quoted, image, own, LID with and without `*Alt`). |
| Work chat | `isFromWorkChat` with group, private by number, private by LID, status, `fromMe`. |
| Confirmation | Fake clock: "yes" before, from another, expired, valid; two pending. |
| Caps | Fake clock: 3 in an hour, the fourth waits `remaining + U(1,60) s`. |
| Block pauses | Temp folder; a corrupt file is treated as empty and reported. |
| Guards | The source contains `markOnlineOnConnect: false` and does not contain `readMessages`. |

Tests **never** open real WhatsApp nor write to the real `data/`: temp folders and doubles.

## Test mode (`DRY_RUN=1` or `--dry-run`)

Walks the real flow, with the real line connected, but:

- **It neither publishes nor broadcasts.** Outward actions return a marked result (`url: 'dry-run'`) and, if there is a browser, leave a screenshot instead of pressing "publish".
- **Everything it sends carries the prefix** `🧪 PRUEBA — ` (texts and captions). It is a wrapper around the client, not an `if` in every caller:

```ts
export function withDryRunPrefix<T extends Pick<WaClient, 'sendText' | 'sendImages'>>(wa: T): T {
  return {
    ...wa,
    sendText: (jid, text, quotedId) => wa.sendText(jid, DRY_PREFIX + text, quotedId),
    sendImages: (jid, paths, caption) => wa.sendImages(jid, paths, caption ? DRY_PREFIX + caption : caption),
  };
}
```

- **Separate data:** `dry-run.db` database, `dry-run-jobs/` folder. Nothing from the test overwrites the real thing.
- **Safe destinations:** any broadcast to third parties is redirected to the work chat.
- **Pacing does not change.** If it runs fast dry, you do not know how it runs live.

## Before going live

1. Tests, lint and typecheck green.
2. One full dry run, twice in a row (the second catches leftover state).
3. First real run with a test account or an unhurried post, and the broadcast chat pointing at a test group.
