const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Readable } = require('node:stream');
const { generateDerangement, createStore } = require('../lib/santa');
const { createServer } = require('../server');

function invokeServer(server, method, url, body = null) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : '';
    const req = Readable.from(payload ? [Buffer.from(payload)] : []);
    req.method = method;
    req.url = url;
    req.headers = { host: 'localhost' };

    const chunks = [];
    let statusCode = 200;
    let headers = {};
    const res = {
      writeHead(code, hdrs = {}) {
        statusCode = code;
        headers = hdrs;
      },
      end(chunk) {
        if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
        const text = Buffer.concat(chunks).toString('utf8');
        resolve({ status: statusCode, headers, text, json: () => JSON.parse(text) });
      },
    };

    try {
      server.emit('request', req, res);
    } catch (err) {
      reject(err);
    }
  });
}

function makeTempDataFile() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'santa-test-'));
  return path.join(dir, 'parties.json');
}

test('generateDerangement produces valid derangement for sizes 2..10', () => {
  for (let size = 2; size <= 10; size += 1) {
    const ids = Array.from({ length: size }, (_, i) => `p_${i}`);
    for (let round = 0; round < 10; round += 1) {
      const mapping = generateDerangement(ids);
      assert.equal(mapping.size, size);
      const recipients = new Set();
      for (const id of ids) {
        const target = mapping.get(id);
        assert.ok(target, 'every participant has a recipient');
        assert.notEqual(target, id, 'nobody draws themselves');
        recipients.add(target);
      }
      assert.equal(recipients.size, size, 'every participant is drawn once');
    }
  }
});

test('party lifecycle: create, join, wishlist update, spin, and What Help wishlist retrieval', () => {
  const store = createStore(makeTempDataFile());

  const created = store.createParty({
    name: 'Holiday Bash',
    hostName: 'Alex',
    hostWishlist: 'Wool socks, Coffee',
    participants: [{ name: 'Maya', wishlist: 'Candle, Novel' }],
  });

  const code = created.party.code;
  assert.match(code, /^[A-Z]+-[0-9A-Z]{4}$/);
  assert.equal(created.party.participants.length, 2);

  // Public party view must not leak hostSecret or assignedToId
  const publicParty = store.getParty(code);
  assert.equal(publicParty.hostSecret, undefined);
  assert.equal(publicParty.participants[0].assignedToId, undefined);

  // Guest joins with code
  const joined = store.joinParty(code, {
    name: 'Liam',
    wishlist: ['Headphones', 'Dark chocolate'],
    notes: 'Size M',
  });
  assert.equal(joined.party.participants.length, 3);

  // Before spinning, match must be null even if someone else spins first
  const alexId = created.hostParticipantId;
  const mayaId = created.party.participants[1].id;
  const liamId = joined.participant.id;

  const alexSpin = store.spinForParticipant(code, alexId);
  assert.ok(alexSpin.match);
  assert.notEqual(alexSpin.match.id, alexId);

  // Liam has not spun yet -> must NOT see his match
  const liamBefore = store.getParticipantView(code, liamId);
  assert.equal(liamBefore.me.hasSpun, false);
  assert.equal(liamBefore.match, null);

  // Maya updates her wishlist after spins started
  store.updateWishlist(code, mayaId, {
    wishlist: ['Scented pine candle', 'Tea sampler'],
    notes: 'Love peppermint!',
  });

  // Remaining guests spin
  const mayaSpin = store.spinForParticipant(code, mayaId);
  const liamSpin = store.spinForParticipant(code, liamId);

  const drawnIds = new Set([alexSpin.match.id, mayaSpin.match.id, liamSpin.match.id]);
  assert.equal(drawnIds.size, 3);

  // Whoever drew Maya sees Maya's updated wishlist when opening What Help?
  const mayaGiverId = [alexSpin, mayaSpin, liamSpin].find((r) => r.match.id === mayaId).me.id;
  const whatHelpView = store.getParticipantView(code, mayaGiverId);
  assert.equal(whatHelpView.match.name, 'Maya');
  assert.deepEqual(whatHelpView.match.wishlist, ['Scented pine candle', 'Tea sampler']);
  assert.equal(whatHelpView.match.notes, 'Love peppermint!');

  // Host can reset spins
  const resetParty = store.resetSpins(code, created.hostSecret);
  assert.equal(resetParty.locked, false);
  assert.ok(resetParty.participants.every((p) => p.hasSpun === false));
});

test('HTTP server serves static page and REST endpoints', async () => {
  const server = createServer({ dataFile: makeTempDataFile() });

  const htmlRes = await invokeServer(server, 'GET', '/');
  assert.equal(htmlRes.status, 200);
  assert.match(htmlRes.text, /What Help\?/);
  assert.match(htmlRes.text, /snow-canvas/);

  const cssRes = await invokeServer(server, 'GET', '/styles.css');
  assert.equal(cssRes.status, 200);
  assert.match(cssRes.headers['Content-Type'], /text\/css/);

  const createRes = await invokeServer(server, 'POST', '/api/parties', {
    name: 'Team Santa',
    hostName: 'Sam',
    hostWishlist: 'Mug, Tea',
    participants: [{ name: 'Jordan', wishlist: 'Book' }, { name: 'Taylor', wishlist: 'Scarf' }],
  });
  assert.equal(createRes.status, 201);
  const created = createRes.json();
  assert.ok(created.party.code);

  const spinRes = await invokeServer(
    server,
    'POST',
    `/api/parties/${created.party.code}/spin`,
    { participantId: created.hostParticipantId }
  );
  assert.equal(spinRes.status, 200);
  const spinData = spinRes.json();
  assert.ok(spinData.match);
  assert.notEqual(spinData.match.id, created.hostParticipantId);
  assert.ok(Array.isArray(spinData.match.wishlist));
  assert.ok(spinData.match.wishlist.length > 0);

  // Allowlisted static serving must never expose server source files
  const secretLeakRes = await invokeServer(server, 'GET', '/server.js');
  assert.equal(secretLeakRes.status, 200);
  assert.match(secretLeakRes.text, /<!DOCTYPE html>/);
});

test('static-store.js supports cross-device SANTA share tokens for GitHub Pages', () => {
  const vm = require('node:vm');
  const code = fs.readFileSync(path.join(__dirname, '..', 'static-store.js'), 'utf8');

  function makeBrowserEnv() {
    const store = new Map();
    const sandbox = {
      window: {},
      localStorage: {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k),
      },
      TextEncoder,
      TextDecoder,
      btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
      atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    };
    vm.runInNewContext(code, sandbox);
    return sandbox.window.StaticSantaStore;
  }

  const hostBrowser = makeBrowserEnv();
  const friendBrowser = makeBrowserEnv();

  const created = hostBrowser.createParty({
    name: 'GitHub Pages Party',
    hostName: 'Alex',
    hostWishlist: 'Socks, Coffee',
    participants: [
      { name: 'Maya', wishlist: 'Candle' },
      { name: 'Liam', wishlist: 'Book' },
    ],
  });

  assert.ok(created.shareToken.startsWith('SANTA-'));

  // Friend on a completely separate browser decodes the shareToken
  const friendLoaded = friendBrowser.getParty(created.shareToken);
  assert.equal(friendLoaded.party.name, 'GitHub Pages Party');
  assert.equal(friendLoaded.party.participants.length, 3);

  const alexId = created.hostParticipantId;
  const mayaId = created.party.participants[1].id;
  const liamId = created.party.participants[2].id;

  const hostSpin = hostBrowser.spinForParticipant(created.party.code, alexId);
  const friendSpinMaya = friendBrowser.spinForParticipant(created.party.code, mayaId);
  const friendSpinLiam = friendBrowser.spinForParticipant(created.party.code, liamId);

  // All 3 assignments across separate browsers must form an exact 1-to-1 derangement
  const drawn = new Set([hostSpin.match.id, friendSpinMaya.match.id, friendSpinLiam.match.id]);
  assert.equal(drawn.size, 3);
  assert.notEqual(hostSpin.match.id, alexId);
  assert.notEqual(friendSpinMaya.match.id, mayaId);
  assert.notEqual(friendSpinLiam.match.id, liamId);
  assert.ok(friendSpinMaya.match.wishlist.length > 0);
});
