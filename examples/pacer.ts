/**
 * Human pacing for WhatsApp sends: a single queue, random waits and "typing…".
 *
 * Copy this file as is. The only things to inject are `sleep` and `random`
 * (`setTimeout` and `Math.random` in production; non-waiting doubles in tests).
 */

export type PresenceState = 'composing' | 'paused';

export interface Pacer {
  /** One text: reaction, "typing…" proportional to length, pause and send. */
  text<T>(
    jid: string,
    length: number,
    presence: (state: PresenceState, jid: string) => Promise<void>,
    send: () => Promise<T>,
  ): Promise<T>;
  /** Several photos: reaction before the first, short pause between the rest. */
  images<T>(count: number, sendOne: (i: number) => Promise<T>): Promise<T[]>;
}

export interface PacerOptions {
  sleep: (ms: number) => Promise<void>;
  random: () => number;
}

/** Time to read and think before starting to type. */
const REACTION_MS = [1500, 4000] as const;
/** Typing speed, per character (code point). */
const TYPING_MS_PER_CHAR = [25, 45] as const;
/** "typing…" never lasts less than 1.2 s nor more than 6 s. */
const TYPING_CLAMP_MS = [1200, 6000] as const;
/** Between one photo and the next of the same send. */
const BETWEEN_PHOTOS_MS = [800, 2500] as const;

export function createPacer(o: PacerOptions): Pacer {
  const between = ([min, max]: readonly [number, number]) => min + o.random() * (max - min);
  let tail: Promise<unknown> = Promise.resolve();

  // Each send starts when the previous one finished, whether it succeeded or failed.
  // The internal queue never holds a rejection; the error goes only to the caller.
  const enqueue = <T>(job: () => Promise<T>): Promise<T> => {
    const run = tail.then(job, job);
    tail = run.catch(() => {});
    return run;
  };

  return {
    text: (jid, length, presence, send) =>
      enqueue(async () => {
        await o.sleep(between(REACTION_MS));
        // Presence is cosmetic: if it fails, the text goes out anyway.
        try {
          await presence('composing', jid);
        } catch (err) {
          console.error('WhatsApp: could not show "typing…":', err);
        }
        const [minTyping, maxTyping] = TYPING_CLAMP_MS;
        const typing = Math.min(
          maxTyping,
          Math.max(minTyping, length * between(TYPING_MS_PER_CHAR)),
        );
        await o.sleep(typing);
        try {
          await presence('paused', jid);
        } catch (err) {
          console.error('WhatsApp: could not clear "typing…":', err);
        }
        return send();
      }),
    images: <T>(count: number, sendOne: (i: number) => Promise<T>) =>
      enqueue(async () => {
        const out: T[] = [];
        for (let i = 0; i < count; i++) {
          await o.sleep(between(i === 0 ? REACTION_MS : BETWEEN_PHOTOS_MS));
          out.push(await sendOne(i));
        }
        return out;
      }),
  };
}
