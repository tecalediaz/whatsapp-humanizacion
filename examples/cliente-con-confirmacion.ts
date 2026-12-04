/**
 * Baileys socket wrapper with human pacing, and a confirmation flow with expiry.
 *
 * Two independent pieces:
 *   1. `wrapSocket`: `sendText` / `sendImages` that go through the pacer and take the current
 *      socket only at send time (a reconnection may have happened while they waited their turn).
 *   2. `createConfirmations`: outward actions that wait for a "yes" from the same person, sent
 *      after the question and within 10 minutes.
 *
 * Requires `baileys` ^7 only for the socket types. User-facing strings are Rioplatense Spanish
 * (the language of the line this comes from): translate them to yours.
 */
import type { WASocket } from 'baileys';
import { generateMessageIDV2 } from 'baileys';
import { createPacer } from './pacer.ts';

// ───────────────────────────── 1. Paced client ─────────────────────────────

export interface WaClient {
  sendText(jid: string, text: string): Promise<string>;
  sendImages(jid: string, paths: string[], caption: string): Promise<string>;
}

export interface WrapOptions {
  /** Returns the current socket or throws when there is no connection. */
  live(): WASocket;
  /** Called BEFORE sending: so the echo in `messages.upsert` is already known as own. */
  onSent?(msgId: string): void;
  sleep?(ms: number): Promise<void>;
  random?(): number;
}

export function wrapSocket(o: WrapOptions): WaClient {
  const pacer = createPacer({
    sleep: o.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms))),
    random: o.random ?? Math.random,
  });
  const newId = (s: WASocket) => {
    const id = generateMessageIDV2(s.user?.id);
    o.onSent?.(id);
    return id;
  };

  return {
    async sendText(jid, text) {
      o.live(); // fail fast when there is no connection; the real socket is taken at send time
      return pacer.text(
        jid,
        [...text].length, // code points: an emoji counts as one typed character
        (state, to) => o.live().sendPresenceUpdate(state, to),
        async () => {
          const s = o.live();
          const messageId = newId(s);
          await s.sendMessage(jid, { text }, { messageId });
          return messageId;
        },
      );
    },
    /** An empty caption sends the photos without text. Returns the id of the first photo. */
    async sendImages(jid, paths, caption) {
      o.live();
      const ids = await pacer.images(paths.length, async (i) => {
        const path = paths[i];
        if (path === undefined) throw new Error(`photo ${i} is missing`);
        const s = o.live();
        const messageId = newId(s);
        await s.sendMessage(
          jid,
          i === 0 && caption ? { image: { url: path }, caption } : { image: { url: path } },
          // A stuck upload must not stall the single queue.
          { messageId, mediaUploadTimeoutMs: 60_000 },
        );
        return messageId;
      });
      return ids[0] ?? '';
    },
  };
}

/** In test mode everything that goes out carries a prefix impossible to mistake for the real thing. */
export const DRY_PREFIX = '🧪 PRUEBA — ';
export function withDryRunPrefix(wa: WaClient): WaClient {
  return {
    sendText: (jid, text) => wa.sendText(jid, DRY_PREFIX + text),
    sendImages: (jid, paths, caption) =>
      wa.sendImages(jid, paths, caption ? DRY_PREFIX + caption : caption),
  };
}

// ──────────────────────── 2. Human confirmation with expiry ────────────────────────

const CONFIRM_TTL_MS = 10 * 60_000;
const YES = new Set(['si', 'dale', 'ok', 'confirmo']);
const NO = new Set(['no', 'cancelar']);

/** Lowercase, no accents or punctuation: "Sí!" → "si". */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

interface Pending {
  question: string;
  run(): Promise<string>;
  at: number;
  senderJid: string;
  /** Number of the last message arrived when the question went out: only later ones answer it. */
  askedSeq: number;
}

export interface ConfirmationsDeps {
  send(text: string): Promise<void>;
  now(): number;
}

export interface Confirmations {
  /**
   * Asks for confirmation for `run`. If one is already pending, notifies and keeps the earlier one.
   * Returns `true` if the question went out.
   */
  ask(senderJid: string, question: string, run: () => Promise<string>): Promise<boolean>;
  /**
   * Handles an incoming message. Returns `true` if it consumed it as an answer (yes/no);
   * `false` if the message should follow its normal path.
   */
  handle(m: { senderJid: string; text: string }): Promise<boolean>;
  hasPending(): boolean;
}

export function createConfirmations(d: ConfirmationsDeps): Confirmations {
  let pending: Pending | undefined;
  /** Counts messages in arrival order. */
  let arrived = 0;

  const live = (): Pending | undefined => {
    if (pending && d.now() - pending.at > CONFIRM_TTL_MS) pending = undefined;
    return pending;
  };

  return {
    async ask(senderJid, question, run) {
      if (live()) {
        await d.send('Ya hay una confirmación pendiente; esperá la respuesta.');
        return false;
      }
      // `askedSeq` stays open until the question goes out: no message can answer it before.
      const p: Pending = { question, run, at: d.now(), senderJid, askedSeq: Number.POSITIVE_INFINITY };
      pending = p;
      await d.send(question);
      p.askedSeq = arrived;
      return true;
    },

    async handle(m) {
      const seq = ++arrived;
      const p = live();
      // Only whoever requested the action answers, and only with a message after the question.
      if (!p || seq <= p.askedSeq || m.senderJid !== p.senderJid) return false;
      const word = fold(m.text);
      if (YES.has(word)) {
        pending = undefined;
        let result: string;
        try {
          result = await p.run();
        } catch (err) {
          console.error('A confirmed action failed:', err);
          result = 'No pude hacerlo; fijate el detalle en el panel o el log.';
        }
        await d.send(result);
        return true;
      }
      if (NO.has(word)) {
        pending = undefined;
        await d.send('Listo, no hago nada.');
        return true;
      }
      return false; // "sí pero cambiá la foto" is not a yes: it stays pending and the message goes on
    },

    hasPending: () => live() !== undefined,
  };
}

/*
 * Usage (sketch):
 *
 *   const confirm = createConfirmations({ send: (t) => wa.sendText(workChat, t), now: Date.now });
 *
 *   onMessage(async (m) => {
 *     if (!isFromWorkChat(m, target)) return;
 *     if (await confirm.handle(m)) return;          // it was a yes/no
 *     if (quierePublicar(m.text)) {
 *       await confirm.ask(m.senderJid,
 *         `¿Confirmás publicar el #${id} (${cuenta}, ${redes})? Respondé *sí* o *no*.`,
 *         () => publicar(id));
 *     }
 *   });
 */
