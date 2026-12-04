/**
 * Identify who writes and whether it is the work chat, with LID and phone number (Baileys 7).
 */

export interface IncomingMessage {
  id: string;
  /** The chat it arrived in: group, private by number or by LID, status… */
  chatJid: string;
  /** Who wrote, already converted to a number when possible. */
  senderJid: string;
  fromMe: boolean;
  text: string;
  quotedId?: string;
  timestamp: number;
}

export interface ChatTarget {
  jid: string;
  /** Private chat only: the number (without `+`) of the person you work with. */
  privateNumber?: string;
}

/** The user part of a JID: what comes before `@` and before `:` (device). */
export function userPart(jid: string): string {
  return (jid.split('@')[0] ?? '').split(':')[0] ?? '';
}

/** A group is used as is; a personal JID or a number (with or without `+`) is a private chat. */
export function chatTarget(value: string): ChatTarget {
  const v = value.trim();
  if (v.endsWith('@g.us')) return { jid: v };
  if (v.endsWith('@s.whatsapp.net')) {
    const number = userPart(v);
    if (/^\d+$/.test(number) && v === `${number}@s.whatsapp.net`) {
      return { jid: v, privateNumber: number };
    }
  }
  const digits = /^\+?(\d+)$/.exec(v)?.[1];
  if (digits) return { jid: `${digits}@s.whatsapp.net`, privateNumber: digits };
  throw new Error(`Invalid chat: "${value}" (use a group id or a number without +)`);
}

/**
 * Whether the message comes from the work chat. In private it must not be own (`fromMe`) and
 * the sender must arrive as a number: an `@lid` without a number does not count. Only a personal
 * chat counts (`@s.whatsapp.net` or `@lid`): statuses (`@broadcast`), channels and groups do not.
 */
export function isFromWorkChat(m: IncomingMessage, target: ChatTarget): boolean {
  if (target.privateNumber === undefined) return m.chatJid === target.jid;
  if (m.fromMe) return false;
  if (!m.chatJid.endsWith('@s.whatsapp.net') && !m.chatJid.endsWith('@lid')) return false;
  const sender = userPart(m.senderJid);
  return sender !== '' && sender === target.privateNumber;
}

/**
 * Sender from a Baileys 7 `WAMessage.key`: in LID, the phone-number counterpart travels in `*Alt`.
 * Typed by hand so this example does not depend on `baileys`.
 */
export function senderFromKey(key: {
  remoteJid?: string | null;
  remoteJidAlt?: string | null;
  participant?: string | null;
  participantAlt?: string | null;
}): string {
  return key.participant
    ? (key.participantAlt ?? key.participant)
    : (key.remoteJidAlt ?? key.remoteJid ?? '');
}

/**
 * If the sender arrived only as `@lid` (no number in `*Alt`), translate it with the Baileys table
 * (`sock.signalRepository.lidMapping.getPNForLID`). If it cannot be done, it stays as it came.
 */
export async function resolveSender(
  m: IncomingMessage,
  pnForLid: (lid: string) => Promise<string | null | undefined>,
): Promise<IncomingMessage> {
  if (!m.senderJid.endsWith('@lid')) return m;
  try {
    const pn = await pnForLid(m.senderJid);
    return pn ? { ...m, senderJid: pn } : m;
  } catch {
    return m;
  }
}
