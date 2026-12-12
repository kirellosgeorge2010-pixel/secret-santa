const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const CODE_PREFIXES = ['XMAS', 'NOEL', 'GIFT', 'SNOW', 'BELL', 'STAR'];

class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function normalizeCode(code) {
  return String(code || '').trim().toUpperCase();
}

function normalizeName(name) {
  return String(name || '').trim().replace(/\s+/g, ' ');
}

function sanitizeWishlist(items) {
  if (Array.isArray(items)) {
    return items
      .map((item) => String(item || '').trim())
      .filter(Boolean)
      .slice(0, 20);
  }
  if (typeof items === 'string') {
    return items
      .split(/\r?\n|,/)
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 20);
  }
  return [];
}

function generateId(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function generatePartyCode(existingCodes) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const prefix = CODE_PREFIXES[crypto.randomInt(CODE_PREFIXES.length)];
    const digits = String(crypto.randomInt(1000, 10000));
    const code = `${prefix}-${digits}`;
    if (!existingCodes.has(code)) {
      return code;
    }
  }
  return `SANTA-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

function shuffleCopy(list) {
  const arr = list.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Generates a derangement mapping each participant id to another participant id
 * such that no one is assigned to themselves and everyone receives exactly one giver.
 */
function generateDerangement(participantIds) {
  const n = participantIds.length;
  if (n < 2) {
    throw new AppError(400, 'At least 2 participants are required to spin Secret Santa.');
  }

  for (let attempt = 0; attempt < 64; attempt += 1) {
    const shuffled = shuffleCopy(participantIds);
    let valid = true;
    for (let i = 0; i < n; i += 1) {
      if (shuffled[i] === participantIds[i]) {
        valid = false;
        break;
      }
    }
    if (valid) {
      const mapping = new Map();
      for (let i = 0; i < n; i += 1) {
        mapping.set(participantIds[i], shuffled[i]);
      }
      return mapping;
    }
  }

  // Deterministic guaranteed fallback: random single-cycle derangement
  const cycle = shuffleCopy(participantIds);
  const mapping = new Map();
  for (let i = 0; i < n; i += 1) {
    mapping.set(cycle[i], cycle[(i + 1) % n]);
  }
  return mapping;
}

function createStore(dataFilePath) {
  const resolvedPath = path.resolve(dataFilePath);
  const dir = path.dirname(resolvedPath);

  function loadAll() {
    if (!fs.existsSync(resolvedPath)) {
      return {};
    }
    const raw = fs.readFileSync(resolvedPath, 'utf8').trim();
    if (!raw) {
      return {};
    }
    return JSON.parse(raw);
  }

  function saveAll(parties) {
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${resolvedPath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(parties, null, 2), 'utf8');
    fs.renameSync(tmpPath, resolvedPath);
  }

  function toPublicParticipant(p) {
    return {
      id: p.id,
      name: p.name,
      hasSpun: Boolean(p.hasSpun),
      wishlistCount: Array.isArray(p.wishlist) ? p.wishlist.length : 0,
      hasNotes: Boolean(p.notes && p.notes.trim()),
    };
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
      participants: party.participants.map(toPublicParticipant),
    };
  }

  function getPartyOrThrow(parties, code) {
    const normalized = normalizeCode(code);
    const party = parties[normalized];
    if (!party) {
      throw new AppError(404, `Party "${normalized}" was not found. Double-check the code!`);
    }
    return party;
  }

  function findParticipantOrThrow(party, participantId) {
    const participant = party.participants.find((p) => p.id === participantId);
    if (!participant) {
      throw new AppError(404, 'Participant not found in this party.');
    }
    return participant;
  }

  function createParty(input) {
    const name = normalizeName(input?.name) || 'BIG Christmas Party!';
    const hostName = normalizeName(input?.hostName) || 'Santa Host';
    const dateText = normalizeName(input?.dateText) || '25th December • 8:00 PM';
    const locationText = normalizeName(input?.locationText) || 'Winter Wonderland';
    const budgetText = normalizeName(input?.budgetText) || '$25 Gift Limit';
    const includeHost = input?.includeHost !== false;
    const allowSelfJoin = input?.allowSelfJoin !== false;

    const parties = loadAll();
    const existingCodes = new Set(Object.keys(parties));
    const code = generatePartyCode(existingCodes);
    const hostSecret = generateId('host');

    const participants = [];
    const seenNames = new Set();

    function addInitialParticipant(rawName, wishlistInput, notesInput) {
      const cleanName = normalizeName(rawName);
      if (!cleanName) return;
      const key = cleanName.toLowerCase();
      if (seenNames.has(key)) return;
      seenNames.add(key);
      participants.push({
        id: generateId('p'),
        name: cleanName,
        wishlist: sanitizeWishlist(wishlistInput),
        notes: String(notesInput || '').trim().slice(0, 400),
        hasSpun: false,
        assignedToId: null,
      });
    }

    if (includeHost) {
      addInitialParticipant(hostName, input?.hostWishlist, input?.hostNotes);
    }

    if (Array.isArray(input?.participants)) {
      for (const entry of input.participants) {
        if (typeof entry === 'string') {
          addInitialParticipant(entry, [], '');
        } else if (entry && typeof entry === 'object') {
          addInitialParticipant(entry.name, entry.wishlist, entry.notes);
        }
      }
    }

    const party = {
      code,
      name,
      hostName,
      hostSecret,
      dateText,
      locationText,
      budgetText,
      allowSelfJoin,
      locked: false,
      createdAt: new Date().toISOString(),
      participants,
    };

    parties[code] = party;
    saveAll(parties);

    return {
      party: toPublicParty(party),
      hostSecret,
      hostParticipantId: includeHost && participants[0] ? participants[0].id : null,
    };
  }

  function getParty(code) {
    const parties = loadAll();
    const party = getPartyOrThrow(parties, code);
    return toPublicParty(party);
  }

  function joinParty(code, input) {
    const parties = loadAll();
    const party = getPartyOrThrow(parties, code);

    const guestName = normalizeName(input?.name);
    if (!guestName) {
      throw new AppError(400, 'Please enter your name to join the party.');
    }

    const existing = party.participants.find(
      (p) => p.name.toLowerCase() === guestName.toLowerCase()
    );
    if (existing) {
      throw new AppError(
        409,
        `"${existing.name}" is already on the guest list. Pick your name from the list below!`
      );
    }

    if (party.locked) {
      throw new AppError(
        400,
        'Spinning has already started for this party. Ask the host to reset spins to add more guests.'
      );
    }

    if (!party.allowSelfJoin) {
      throw new AppError(
        403,
        'This party has an invite-only guest list. Please select your name from the list.'
      );
    }

    const participant = {
      id: generateId('p'),
      name: guestName,
      wishlist: sanitizeWishlist(input?.wishlist),
      notes: String(input?.notes || '').trim().slice(0, 400),
      hasSpun: false,
      assignedToId: null,
    };

    party.participants.push(participant);
    saveAll(parties);

    return {
      party: toPublicParty(party),
      participant: toPublicParticipant(participant),
    };
  }

  function addGuestByHost(code, hostSecret, input) {
    const parties = loadAll();
    const party = getPartyOrThrow(parties, code);

    if (!hostSecret || party.hostSecret !== hostSecret) {
      throw new AppError(403, 'Only the party host can manage the guest list.');
    }

    if (party.locked) {
      throw new AppError(400, 'Reset spins first before adding new guests.');
    }

    const guestName = normalizeName(input?.name);
    if (!guestName) {
      throw new AppError(400, 'Please enter a guest name.');
    }

    const existing = party.participants.find(
      (p) => p.name.toLowerCase() === guestName.toLowerCase()
    );
    if (existing) {
      throw new AppError(409, `"${existing.name}" is already in this party.`);
    }

    const participant = {
      id: generateId('p'),
      name: guestName,
      wishlist: sanitizeWishlist(input?.wishlist),
      notes: String(input?.notes || '').trim().slice(0, 400),
      hasSpun: false,
      assignedToId: null,
    };

    party.participants.push(participant);
    saveAll(parties);

    return {
      party: toPublicParty(party),
      participant: toPublicParticipant(participant),
    };
  }

  function removeGuestByHost(code, hostSecret, participantId) {
    const parties = loadAll();
    const party = getPartyOrThrow(parties, code);

    if (!hostSecret || party.hostSecret !== hostSecret) {
      throw new AppError(403, 'Only the party host can remove guests.');
    }

    if (party.locked) {
      throw new AppError(400, 'Reset spins before removing a guest.');
    }

    const idx = party.participants.findIndex((p) => p.id === participantId);
    if (idx === -1) {
      throw new AppError(404, 'Guest not found.');
    }

    party.participants.splice(idx, 1);
    saveAll(parties);

    return toPublicParty(party);
  }

  function updateWishlist(code, participantId, input) {
    const parties = loadAll();
    const party = getPartyOrThrow(parties, code);
    const participant = findParticipantOrThrow(party, participantId);

    participant.wishlist = sanitizeWishlist(input?.wishlist);
    participant.notes = String(input?.notes || '').trim().slice(0, 400);
    saveAll(parties);

    return {
      party: toPublicParty(party),
      wishlist: participant.wishlist,
      notes: participant.notes,
    };
  }

  function buildMatchResponse(party, participant) {
    const recipient =
      participant.hasSpun && participant.assignedToId
        ? party.participants.find((p) => p.id === participant.assignedToId)
        : null;
    return {
      party: toPublicParty(party),
      me: {
        id: participant.id,
        name: participant.name,
        hasSpun: participant.hasSpun,
        wishlist: participant.wishlist,
        notes: participant.notes,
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

  function getParticipantView(code, participantId) {
    const parties = loadAll();
    const party = getPartyOrThrow(parties, code);
    const participant = findParticipantOrThrow(party, participantId);
    return buildMatchResponse(party, participant);
  }

  function spinForParticipant(code, participantId) {
    const parties = loadAll();
    const party = getPartyOrThrow(parties, code);
    const participant = findParticipantOrThrow(party, participantId);

    if (party.participants.length < 2) {
      throw new AppError(400, 'Need at least 2 participants before anyone can spin!');
    }

    if (!party.locked) {
      const ids = party.participants.map((p) => p.id);
      const assignments = generateDerangement(ids);
      for (const p of party.participants) {
        p.assignedToId = assignments.get(p.id);
      }
      party.locked = true;
    }

    const alreadySpun = Boolean(participant.hasSpun);
    participant.hasSpun = true;
    saveAll(parties);

    return {
      ...buildMatchResponse(party, participant),
      alreadySpun,
    };
  }

  function resetSpins(code, hostSecret) {
    const parties = loadAll();
    const party = getPartyOrThrow(parties, code);

    if (!hostSecret || party.hostSecret !== hostSecret) {
      throw new AppError(403, 'Only the party host can reset spins.');
    }

    party.locked = false;
    for (const p of party.participants) {
      p.hasSpun = false;
      p.assignedToId = null;
    }
    saveAll(parties);

    return toPublicParty(party);
  }

  return {
    createParty,
    getParty,
    joinParty,
    addGuestByHost,
    removeGuestByHost,
    updateWishlist,
    getParticipantView,
    spinForParticipant,
    resetSpins,
  };
}

module.exports = {
  AppError,
  createStore,
  generateDerangement,
  normalizeCode,
  sanitizeWishlist,
};
