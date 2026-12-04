# Limits and caps

A cap is not a punishment: it is what makes the line behave like a person with a working day and not like a process that can send 400 messages at 3 a.m.

## Reference caps

| What | Starting value | Note |
|---|---|---|
| Publications (or outward actions) per hour per account | **3** | A production bot went from 6 down to 3 when humanizing. Configurable, never unlimited. |
| WhatsApp messages per hour in the work chat | **~30–40** | Counts only what the bot sends. Beyond that, queue and notify once ("I have a few things for you, sending them bit by bit"). |
| Photos per send | **20** | Beyond that, two batches with a long pause, or ask the person to pick. |
| Messages to contacts who did not write first | **0** | Not a cap: a rule. See [que-no-hacer.md](que-no-hacer.md). |
| Pause after a block notice | **24 h**, persisted | Survives a restart. |

## Cap release with random slack

When the hourly cap is reached, the next send does not go out exactly 60 minutes after the first: a uniform slack of **1 to 60 s** is added. A cap that always releases at exactly 3600 s is as visible a pattern as the burst it avoids.

```ts
const uniform = (random: () => number, minS: number, maxS: number) =>
  (minS + random() * (maxS - minS)) * 1000;

async function waitForSlot(key: string) {
  for (;;) {
    const recent = (starts.get(key) ?? []).filter((t) => now() - t < HOUR_MS);
    starts.set(key, recent);
    const oldest = recent[0];
    if (recent.length < perHour || oldest === undefined) return;
    await sleep(Math.max(0, oldest + HOUR_MS - now()) + uniform(random, 1, 60));
  }
}
```

## Pacing between outward actions

If the bot also publishes to social networks or opens browser sessions:

- **60–180 s** from the end of the previous action to the start of the next.
- **300–600 s** before reopening the same profile or account.
- A global mutex: one outward action at a time, in request order.

Log the wait with its reason ("Waiting 94 s before opening fb-admin (human pacing)") so nobody thinks the bot hung.

## Brake on block

If the platform shows "action blocked", "try again later", a verification or a captcha:

1. **Stop** that action (no retry).
2. **Report** in the work chat what happened and what to do ("Instagram blocked the action on account X; pausing it for 24 h. Open it from the phone and check whether it asks for verification").
3. **Pause** that account or profile for 24 h, saved on disk with an atomic write (`write tmp` + `rename`) so a restart does not forget it.
4. A corrupt pause file is treated as empty **and reported**: it never silently prevents work nor silently fixes itself.

While the pause lasts, the bot does not open that profile even if someone asks to retry: it answers that it is paused and until when.

## Daily window

If the line works office hours, add a window (say 8 to 21) outside which the bot queues and does not send, except a downtime notice. A team line writing at 4 a.m. is neither believable nor respectful.
