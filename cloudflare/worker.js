// ON THE BEAT — the relay on Cloudflare: a Worker in front, and one Durable Object that is the relay.
//
// Every room lives in one relay's memory, so there is one object, always asked for by the same name. It runs
// relay/server.js itself, unchanged, over the stand-ins beside this file (wrangler.jsonc, `alias`).
//
// The object is let go a minute or two after the last socket closes, and costs nothing while it is gone. A night that
// still holds something (a phone asleep that is owed a notification, a report, a clip due off the floor) needs its
// clocks, so while there is one an alarm keeps the object here, or brings it back with the night read from storage.

import { DurableObject } from 'cloudflare:workers';
import { createRelay } from '../relay/server.js';
import { mount, tend } from './fs.js';
import { nightOf } from '../relay/night.js';
import { createSeal } from './seal.js';
import { answer, openSockets } from './http.js';

const STAY_MS = 30_000;
// Half of what the Fly machine held: an object has 128 MB for everything.
const ALL_CLIPS_MAX = 20_000_000;
// The free plan writes 100,000 rows a day and the night is one or two, so it is saved every two seconds, not every one.
const SAVE_EVERY_MS = 2000;

export class Relay extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      const seal = createSeal({ kv: env.NIGHT_KEY, nightOf: (ms) => nightOf(ms, env.NIGHT_TZ) });
      await mount(ctx.storage, seal, {
        save: () => this.relay?.save(),
        // Every socket closes with it, and each phone, wristband and staff page is back in a second or two.
        again: async () => { await ctx.storage.sync(); ctx.abort('the night so far can be read again'); },
      });
      this.relay = await createRelay({
        nightTz: env.NIGHT_TZ,
        appCsp: env.APP_CSP || 'full',
        staffCodes: env.STAFF_CODES,
        clientIpHeader: 'cf-connecting-ip',
        nightFile: '/data/night.json',
        pushKeysFile: '/data/push-keys.json',
        saveEveryMs: SAVE_EVERY_MS,
        keeping: seal.status,
        allClipsMax: ALL_CLIPS_MAX,
        // A Worker's clock stands still while its code runs, so timing a push would say every one is free.
        pushClock: null,
      });
    });
  }

  async fetch(request) {
    if (request.headers.get('upgrade') && (await this.ctx.storage.getAlarm()) === null) {
      await this.ctx.storage.setAlarm(Date.now() + STAY_MS);
    }
    return answer(request);
  }

  // An open socket counts too: whoever is still choosing a venue holds no room yet, and may be asleep in one a minute later.
  async alarm() {
    if (openSockets() || this.relay.roomCount() || this.relay.bandCount()) await this.ctx.storage.setAlarm(Date.now() + STAY_MS);
    await tend();
  }
}

export default {
  fetch(request, env) {
    const url = new URL(request.url);
    if (url.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(url.hostname)) {
      url.protocol = 'https:';
      return Response.redirect(url.href, 301);
    }
    // Sydney, as the Fly machine was: the venues are in Brisbane.
    const relay = env.RELAY.get(env.RELAY.idFromName('relay'), { locationHint: 'oc' });
    return relay.fetch(request);
  },
};
