(function () {
  const STORAGE_PREFIX = 'santa_static_party_';
  const CODE_PREFIXES = ['XMAS', 'NOEL', 'GIFT', 'SNOW', 'BELL', 'STAR'];

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      let t = (a += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffleSeeded(list, rng) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function generateSeededDerangement(participantIds, seed) {
    const n = participantIds.length;
    if (n < 2) {
      throw new Error('At least 2 participants are required to spin Secret Santa.');
    }
    const rng = mulberry32(seed);
    for (let attempt = 0; attempt < 64; attempt += 1) {
      const shuffled = shuffleSeeded(participantIds, rng);
      let valid = true;
      for (let i = 0; i < n; i += 1) {
        if (shuffled[i] === participantIds[i]) {
          valid = false;
          break;
        }
      }
      if (valid) {
        const map = new Map();
        for (let i = 0; i < n; i += 1) map.set(participantIds[i], shuffled[i]);
        return map;
      }
    }
    const cycle = shuffleSeeded(participantIds, rng);
    const map = new Map();
    for (let i = 0; i < n; i += 1) map.set(cycle[i], cycle[(i + 1) % n]);
    return map;
  }

  function toBase64Url(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromBase64Url(b64) {
    const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }

  function normalizeName(name) {
    return String(name || '').trim().replace(/\s+/g, ' ');
  }

  function sanitizeWishlist(items) {
    if (Array.isArray(items)) {
      return items.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 20);
    }
    if (typeof items === 'string') {
      return items.split(/\r?\n|,/).map((s) => s.trim()).filter(Boolean).slice(0, 20);
    }
    return [];
  }

  function randId(prefix) {
    return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
  }

  function loadPartyRaw(code) {
    const clean = String(code || '').trim().toUpperCase();
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${clean}`);
    return raw ? JSON.parse(raw) : null;
  }

  function savePartyRaw(party) {
    localStorage.setItem(`${STORAGE_PREFIX}${party.code}`, JSON.stringify(party));
  }

  function toPublicParty(party) {
    return {
      code: party.code,
      name: party.name,
      hostName: party.hostName,
      dateText: party.dateText,
      locationText: party.locationText,
      budgetText: party.budgetText,
      allowSelfJoin: Boolean(party.allowSelfJoin),
      locked: Boolean(party.locked),
      createdAt: party.createdAt,
      participants: party.participants.map((p) => ({
        id: p.id,
        name: p.name,
        hasSpun: Boolean(p.hasSpun),
        wishlistCount: Array.isArray(p.wishlist) ? p.wishlist.length : 0,
        hasNotes: Boolean(p.notes && p.notes.trim()),
      })),
    };
  }

  function encodeShareToken(party) {
    const compact = {
      c: party.code,
      n: party.name,
      h: party.hostName,
      d: party.dateText,
      l: party.locationText,
      b: party.budgetText,
      s: party.seed,
      k: party.locked ? 1 : 0,
      p: party.participants.map((g) => [g.id, g.name, g.wishlist || [], g.notes || '']),
    };
    return `SANTA-${toBase64Url(JSON.stringify(compact))}`;
  }

  function decodeShareToken(input) {
    const trimmed = String(input || '').trim();
    if (!trimmed.toUpperCase().startsWith('SANTA-')) return null;
    const payload = trimmed.slice(6);
    try {
      const data = JSON.parse(fromBase64Url(payload));
      if (!data || !data.c || !Array.isArray(data.p)) return null;
      const existing = loadPartyRaw(data.c);
      const existingById = new Map((existing?.participants || []).map((p) => [p.id, p]));
      const party = {
        code: String(data.c).toUpperCase(),
        name: data.n || 'Christmas Party!',
        hostName: data.h || 'Host',
        hostSecret: existing?.hostSecret || null,
        dateText: data.d || '25th December • 8:00 PM',
        locationText: data.l || '',
        budgetText: data.b || '',
        allowSelfJoin: true,
        locked: Boolean(data.k) || Boolean(existing?.locked),
        seed: Number(data.s) || 12345,
        createdAt: existing?.createdAt || new Date().toISOString(),
        participants: data.p.map((row) => {
          const prev = existingById.get(row[0]);
          return {
            id: row[0],
            name: row[1],
            wishlist: prev?.wishlist?.length ? prev.wishlist : (row[2] || []),
            notes: prev?.notes || row[3] || '',
            hasSpun: Boolean(prev?.hasSpun),
            assignedToId: prev?.assignedToId || null,
          };
        }),
      };
      savePartyRaw(party);
      return party;
    } catch {
      return null;
    }
  }

  function getPartyOrThrow(codeOrToken) {
    const decoded = decodeShareToken(codeOrToken);
    if (decoded) return decoded;
    const party = loadPartyRaw(codeOrToken);
    if (!party) {
      throw new Error(
        `Party "${String(codeOrToken || '').trim().toUpperCase()}" was not found. Ask the host for the invite link or full share code!`
      );
    }
    return party;
  }

  function ensureAssignments(party) {
    if (party.participants.length < 2) {
      throw new Error('Need at least 2 participants before anyone can spin!');
    }
    const ids = party.participants.map((p) => p.id);
    const map = generateSeededDerangement(ids, party.seed);
    for (const p of party.participants) {
      p.assignedToId = map.get(p.id);
    }
    party.locked = true;
  }

  function buildMatchResponse(party, participant) {
    const recipient =
      participant.hasSpun && participant.assignedToId
        ? party.participants.find((p) => p.id === participant.assignedToId)
        : null;
    return {
      party: toPublicParty(party),
      shareToken: encodeShareToken(party),
      me: {
        id: participant.id,
        name: participant.name,
        hasSpun: Boolean(participant.hasSpun),
        wishlist: participant.wishlist || [],
        notes: participant.notes || '',
      },
      match: recipient
        ? {
            id: recipient.id,
            name: recipient.name,
            wishlist: recipient.wishlist || [],
            notes: recipient.notes || '',
          }
        : null,
    };
  }

  window.StaticSantaStore = {
    createParty(input) {
      const prefix = CODE_PREFIXES[Math.floor(Math.random() * CODE_PREFIXES.length)];
      const digits = String(1000 + Math.floor(Math.random() * 9000));
      const code = `${prefix}-${digits}`;
      const hostSecret = randId('host');
      const hostName = normalizeName(input?.hostName) || 'Santa Host';
      const includeHost = input?.includeHost !== false;

      const participants = [];
      const seen = new Set();

      function pushGuest(rawName, wish, notes) {
        const clean = normalizeName(rawName);
        if (!clean) return;
        const key = clean.toLowerCase();
        if (seen.has(key)) return;
        seen.add(key);
        participants.push({
          id: randId('p'),
          name: clean,
          wishlist: sanitizeWishlist(wish),
          notes: String(notes || '').trim().slice(0, 400),
          hasSpun: false,
          assignedToId: null,
        });
      }

      if (includeHost) {
        pushGuest(hostName, input?.hostWishlist, input?.hostNotes);
      }
      if (Array.isArray(input?.participants)) {
        for (const entry of input.participants) {
          if (typeof entry === 'string') pushGuest(entry, [], '');
          else if (entry) pushGuest(entry.name, entry.wishlist, entry.notes);
        }
      }

      const party = {
        code,
        name: normalizeName(input?.name) || 'BIG Christmas Party!',
        hostName,
        hostSecret,
        dateText: normalizeName(input?.dateText) || '25th December • 8:00 PM',
        locationText: normalizeName(input?.locationText) || 'Winter Wonderland',
        budgetText: normalizeName(input?.budgetText) || '',
        allowSelfJoin: true,
        locked: false,
        seed: Math.floor(Math.random() * 0x7fffffff) + 1,
        createdAt: new Date().toISOString(),
        participants,
      };

      savePartyRaw(party);
      return {
        party: toPublicParty(party),
        hostSecret,
        hostParticipantId: includeHost && participants[0] ? participants[0].id : null,
        shareToken: encodeShareToken(party),
      };
    },

    getParty(codeOrToken) {
      const party = getPartyOrThrow(codeOrToken);
      return {
        party: toPublicParty(party),
        shareToken: encodeShareToken(party),
      };
    },

    joinParty(code, input) {
      const party = getPartyOrThrow(code);
      const guestName = normalizeName(input?.name);
      if (!guestName) throw new Error('Please enter your name to join the party.');
      if (party.locked) throw new Error('Spinning has already started for this party.');
      if (party.participants.some((p) => p.name.toLowerCase() === guestName.toLowerCase())) {
        throw new Error(`"${guestName}" is already on the guest list.`);
      }
      const participant = {
        id: randId('p'),
        name: guestName,
        wishlist: sanitizeWishlist(input?.wishlist),
        notes: String(input?.notes || '').trim().slice(0, 400),
        hasSpun: false,
        assignedToId: null,
      };
      party.participants.push(participant);
      savePartyRaw(party);
      return {
        party: toPublicParty(party),
        shareToken: encodeShareToken(party),
        participant,
      };
    },

    addGuest(code, hostSecret, input) {
      const party = getPartyOrThrow(code);
      if (!hostSecret || party.hostSecret !== hostSecret) {
        throw new Error('Only the host can add guests.');
      }
      if (party.locked) throw new Error('Reset spins first before adding new guests.');
      const guestName = normalizeName(input?.name);
      if (!guestName) throw new Error('Please enter a guest name.');
      if (party.participants.some((p) => p.name.toLowerCase() === guestName.toLowerCase())) {
        throw new Error(`"${guestName}" is already in this party.`);
      }
      const participant = {
        id: randId('p'),
        name: guestName,
        wishlist: sanitizeWishlist(input?.wishlist),
        notes: '',
        hasSpun: false,
        assignedToId: null,
      };
      party.participants.push(participant);
      savePartyRaw(party);
      return {
        party: toPublicParty(party),
        shareToken: encodeShareToken(party),
        participant,
      };
    },

    removeGuest(code, hostSecret, participantId) {
      const party = getPartyOrThrow(code);
      if (!hostSecret || party.hostSecret !== hostSecret) {
        throw new Error('Only the host can remove guests.');
      }
      if (party.locked) throw new Error('Reset spins before removing a guest.');
      party.participants = party.participants.filter((p) => p.id !== participantId);
      savePartyRaw(party);
      return {
        party: toPublicParty(party),
        shareToken: encodeShareToken(party),
      };
    },

    updateWishlist(code, participantId, input) {
      const party = getPartyOrThrow(code);
      const participant = party.participants.find((p) => p.id === participantId);
      if (!participant) throw new Error('Participant not found.');
      participant.wishlist = sanitizeWishlist(input?.wishlist);
      participant.notes = String(input?.notes || '').trim().slice(0, 400);
      savePartyRaw(party);
      return {
        party: toPublicParty(party),
        shareToken: encodeShareToken(party),
        wishlist: participant.wishlist,
        notes: participant.notes,
      };
    },

    getParticipantView(code, participantId) {
      const party = getPartyOrThrow(code);
      const participant = party.participants.find((p) => p.id === participantId);
      if (!participant) throw new Error('Participant not found.');
      if (party.locked && !participant.assignedToId && party.participants.length >= 2) {
        ensureAssignments(party);
        savePartyRaw(party);
      }
      return buildMatchResponse(party, participant);
    },

    spinForParticipant(code, participantId) {
      const party = getPartyOrThrow(code);
      const participant = party.participants.find((p) => p.id === participantId);
      if (!participant) throw new Error('Participant not found.');
      if (!party.locked || !participant.assignedToId) {
        ensureAssignments(party);
      }
      participant.hasSpun = true;
      savePartyRaw(party);
      return buildMatchResponse(party, participant);
    },

    resetSpins(code, hostSecret) {
      const party = getPartyOrThrow(code);
      if (!hostSecret || party.hostSecret !== hostSecret) {
        throw new Error('Only the host can reset spins.');
      }
      party.locked = false;
      party.seed = Math.floor(Math.random() * 0x7fffffff) + 1;
      for (const p of party.participants) {
        p.hasSpun = false;
        p.assignedToId = null;
      }
      savePartyRaw(party);
      return {
        party: toPublicParty(party),
        shareToken: encodeShareToken(party),
      };
    },
  };
})();
