/**
 * Pacer tests with fake clocks: `sleep` records instead of waiting and `random` is fixed.
 * They run in milliseconds and assert exact numbers. `node --test examples/pacer.test.ts`.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPacer, type PresenceState } from './pacer.ts';

function setup(r: number) {
  const log: string[] = [];
  const waits: number[] = [];
  const pacer = createPacer({
    sleep: async (ms) => {
      waits.push(ms);
      log.push(`sleep ${ms}`);
    },
    random: () => r,
  });
  const presence = async (state: PresenceState, jid: string) => {
    log.push(`${state} ${jid}`);
  };
  return { log, waits, pacer, presence };
}

test('text with random 0: minimum reaction, clamped typing and exact order', async () => {
  const { log, pacer, presence } = setup(0);
  // 100 characters × 25 ms = 2500 ms, inside [1200, 6000]
  const out = await pacer.text('g@g.us', 100, presence, async () => {
    log.push('send');
    return 'ok';
  });
  assert.equal(out, 'ok');
  assert.deepEqual(log, ['sleep 1500', 'composing g@g.us', 'sleep 2500', 'paused g@g.us', 'send']);
});

test('text with random 0.999: maximum reaction and typing', async () => {
  const { waits, pacer, presence } = setup(0.999);
  await pacer.text('g@g.us', 100, presence, async () => 'x');
  assert.equal(waits[0], 1500 + 0.999 * 2500);
  assert.equal(waits[1], 100 * (25 + 0.999 * 20));
});

test('typing is clamped to [1200, 6000]', async () => {
  const short = setup(0);
  await short.pacer.text('j', 3, short.presence, async () => 'x');
  assert.equal(short.waits[1], 1200);
  const long = setup(0.999);
  await long.pacer.text('j', 5000, long.presence, async () => 'x');
  assert.equal(long.waits[1], 6000);
});

test('two text() fired at once do not overlap and go out in order', async () => {
  const log: string[] = [];
  const pacer = createPacer({
    sleep: (ms) => new Promise((r) => setTimeout(r, ms > 0 ? 1 : 0)),
    random: () => 0,
  });
  const presence = async () => {};
  const job = (name: string) => async () => {
    log.push(`start ${name}`);
    await new Promise((r) => setTimeout(r, 15));
    log.push(`end ${name}`);
    return name;
  };
  const [a, b] = await Promise.all([
    pacer.text('j', 10, presence, job('A')),
    pacer.text('j', 10, presence, job('B')),
  ]);
  assert.deepEqual([a, b], ['A', 'B']);
  assert.deepEqual(log, ['start A', 'end A', 'start B', 'end B']);
});

test('if presence fails it is logged and the text is sent anyway', async (t) => {
  const errors = t.mock.method(console, 'error', () => {});
  const { pacer } = setup(0);
  let sent = false;
  const out = await pacer.text(
    'j',
    10,
    async () => {
      throw new Error('no presence');
    },
    async () => {
      sent = true;
      return 'ok';
    },
  );
  assert.equal(out, 'ok');
  assert.ok(sent);
  assert.ok(errors.mock.callCount() >= 1);
});

test('if send fails, the queue continues with the next', async () => {
  const { pacer, presence } = setup(0);
  const first = pacer.text('j', 10, presence, async () => {
    throw new Error('failed');
  });
  const second = pacer.text('j', 10, presence, async () => 'second');
  await assert.rejects(first, /failed/);
  assert.equal(await second, 'second');
});

test('images(3): reaction, photo, pause, photo, pause, photo', async () => {
  const { log, pacer } = setup(0);
  const out = await pacer.images(3, async (i) => {
    log.push(`photo ${i}`);
    return `id${i}`;
  });
  assert.deepEqual(out, ['id0', 'id1', 'id2']);
  assert.deepEqual(log, ['sleep 1500', 'photo 0', 'sleep 800', 'photo 1', 'sleep 800', 'photo 2']);
});

test('images(0) returns [] without waiting', async () => {
  const { waits, pacer } = setup(0);
  assert.deepEqual(await pacer.images(0, async (i) => i), []);
  assert.deepEqual(waits, []);
});

test('images and text share the same queue', async () => {
  const log: string[] = [];
  const pacer = createPacer({ sleep: async () => {}, random: () => 0 });
  const presence = async () => {};
  const slow = async (name: string) => {
    log.push(`start ${name}`);
    await new Promise((r) => setTimeout(r, 15));
    log.push(`end ${name}`);
    return name;
  };
  await Promise.all([
    pacer.images(1, () => slow('photos')),
    pacer.text('j', 5, presence, () => slow('text')),
  ]);
  assert.deepEqual(log, ['start photos', 'end photos', 'start text', 'end text']);
});
