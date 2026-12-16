(function () {
  const SLICE_COLORS = [
    '#fff7ec',
    '#f5a25d',
    '#2d7a4f',
    '#2489db',
    '#ffd166',
    '#d63333',
  ];

  const state = {
    party: null,
    shareToken: null,
    me: null,
    match: null,
    hostSecret: null,
    wheelAngle: 0,
    isSpinning: false,
    whatHelpOpen: false,
    useApi: null,
  };

  // DOM Elements
  const homeView = document.getElementById('home-view');
  const partyView = document.getElementById('party-view');
  const redHomeContent = document.getElementById('red-home-content');
  const redPartyContent = document.getElementById('red-party-content');
  const rosterSection = document.getElementById('roster-section');
  const statusBanner = document.getElementById('status-banner');

  const heroEyebrow = document.getElementById('hero-eyebrow');
  const heroTitle = document.getElementById('hero-title');
  const heroDate = document.getElementById('hero-date');
  const heroLocation = document.getElementById('hero-location');
  const heroCodePill = document.getElementById('hero-code-pill');
  const heroCodeValue = document.getElementById('hero-code-value');
  const heroPrimaryCta = document.getElementById('hero-primary-cta');
  const heroSecondaryCta = document.getElementById('hero-secondary-cta');

  const tabCreate = document.getElementById('tab-create');
  const tabJoin = document.getElementById('tab-join');
  const createPartyForm = document.getElementById('create-party-form');
  const joinPartyForm = document.getElementById('join-party-form');
  const draftGuestsList = document.getElementById('draft-guests-list');
  const addDraftGuestBtn = document.getElementById('add-draft-guest-btn');
  const includeHostCheckbox = document.getElementById('create-include-host');
  const hostWishlistBox = document.getElementById('host-wishlist-box');

  const partyRoomTitle = document.getElementById('party-room-title');
  const partyRoomHost = document.getElementById('party-room-host');
  const shareCodeDisplay = document.getElementById('share-code-display');
  const identityPicker = document.getElementById('identity-picker');
  const claimGuestButtons = document.getElementById('claim-guest-buttons');
  const selfJoinForm = document.getElementById('self-join-form');
  const activeMePanel = document.getElementById('active-me-panel');
  const activeMeName = document.getElementById('active-me-name');
  const myWishlistForm = document.getElementById('my-wishlist-form');
  const myWishlistInput = document.getElementById('my-wishlist-input');
  const myNotesInput = document.getElementById('my-notes-input');
  const wishlistSavedMsg = document.getElementById('wishlist-saved-msg');

  const ticketCode = document.getElementById('ticket-code');
  const ticketGuestsCount = document.getElementById('ticket-guests-count');
  const ticketSpunCount = document.getElementById('ticket-spun-count');

  const wheelCanvas = document.getElementById('wheel-canvas');
  const wheelCtx = wheelCanvas ? wheelCanvas.getContext('2d') : null;
  const wheelStatusText = document.getElementById('wheel-status-text');
  const spinBtn = document.getElementById('spin-btn');

  const matchResultCard = document.getElementById('match-result-card');
  const matchRecipientName = document.getElementById('match-recipient-name');
  const matchFirstName = document.getElementById('match-first-name');
  const whatHelpBtn = document.getElementById('what-help-btn');
  const whatHelpPanel = document.getElementById('what-help-panel');
  const closeWhatHelpBtn = document.getElementById('close-what-help-btn');
  const wishlistOwnerName = document.getElementById('wishlist-owner-name');
  const matchWishlistItems = document.getElementById('match-wishlist-items');
  const matchWishlistEmpty = document.getElementById('match-wishlist-empty');
  const matchWishlistNotes = document.getElementById('match-wishlist-notes');

  const rosterList = document.getElementById('roster-list');
  const rosterLockNote = document.getElementById('roster-lock-note');
  const hostControls = document.getElementById('host-controls');
  const hostAddGuestForm = document.getElementById('host-add-guest-form');
  const hostResetBtn = document.getElementById('host-reset-btn');

  const musicToggleBtn = document.getElementById('music-toggle-btn');
  const musicNextBtn = document.getElementById('music-next-btn');
  const musicIcon = document.getElementById('music-icon');
  const musicLabel = document.getElementById('music-label');
  const snowToggleBtn = document.getElementById('snow-toggle-btn');
  const snowLabel = document.getElementById('snow-label');

  function showStatus(message, type = 'info') {
    statusBanner.textContent = message;
    statusBanner.className = `status-banner ${type}`;
    statusBanner.classList.remove('hidden');
  }

  function clearStatus() {
    statusBanner.classList.add('hidden');
    statusBanner.textContent = '';
  }

  async function apiFetch(path, options = {}) {
    const res = await fetch(path, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Something went wrong. Please try again.');
    }
    return data;
  }

  async function ensureBackendDetected() {
    if (state.useApi !== null) return state.useApi;
    try {
      const res = await fetch('./api/health', { cache: 'no-store' });
      const data = await res.json().catch(() => null);
      state.useApi = Boolean(res.ok && data && data.ok === true);
    } catch {
      state.useApi = false;
    }
    return state.useApi;
  }

  const backend = {
    async createParty(payload) {
      if (await ensureBackendDetected()) {
        return apiFetch('./api/parties', { method: 'POST', body: JSON.stringify(payload) });
      }
      return window.StaticSantaStore.createParty(payload);
    },
    async getParty(codeOrToken) {
      if (await ensureBackendDetected()) {
        return apiFetch(`./api/parties/${encodeURIComponent(codeOrToken)}`);
      }
      return window.StaticSantaStore.getParty(codeOrToken);
    },
    async joinParty(code, payload) {
      if (await ensureBackendDetected()) {
        return apiFetch(`./api/parties/${encodeURIComponent(code)}/join`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      return window.StaticSantaStore.joinParty(code, payload);
    },
    async addGuest(code, hostSecret, payload) {
      if (await ensureBackendDetected()) {
        return apiFetch(`./api/parties/${encodeURIComponent(code)}/guests`, {
          method: 'POST',
          body: JSON.stringify({ hostSecret, ...payload }),
        });
      }
      return window.StaticSantaStore.addGuest(code, hostSecret, payload);
    },
    async removeGuest(code, hostSecret, participantId) {
      if (await ensureBackendDetected()) {
        return apiFetch(
          `./api/parties/${encodeURIComponent(code)}/guests/${encodeURIComponent(participantId)}`,
          {
            method: 'DELETE',
            body: JSON.stringify({ hostSecret }),
          }
        );
      }
      return window.StaticSantaStore.removeGuest(code, hostSecret, participantId);
    },
    async getMe(code, participantId) {
      if (await ensureBackendDetected()) {
        return apiFetch(
          `./api/parties/${encodeURIComponent(code)}/me?participantId=${encodeURIComponent(participantId)}`
        );
      }
      return window.StaticSantaStore.getParticipantView(code, participantId);
    },
    async updateWishlist(code, participantId, payload) {
      if (await ensureBackendDetected()) {
        return apiFetch(`./api/parties/${encodeURIComponent(code)}/wishlist`, {
          method: 'PUT',
          body: JSON.stringify({ participantId, ...payload }),
        });
      }
      return window.StaticSantaStore.updateWishlist(code, participantId, payload);
    },
    async spin(code, participantId) {
      if (await ensureBackendDetected()) {
        return apiFetch(`./api/parties/${encodeURIComponent(code)}/spin`, {
          method: 'POST',
          body: JSON.stringify({ participantId }),
        });
      }
      return window.StaticSantaStore.spinForParticipant(code, participantId);
    },
    async resetSpins(code, hostSecret) {
      if (await ensureBackendDetected()) {
        return apiFetch(`./api/parties/${encodeURIComponent(code)}/reset`, {
          method: 'POST',
          body: JSON.stringify({ hostSecret }),
        });
      }
      return window.StaticSantaStore.resetSpins(code, hostSecret);
    },
  };

  function storageKeyHost(code) {
    return `santa_host_${code}`;
  }

  function storageKeyMe(code) {
    return `santa_me_${code}`;
  }

  function setUrlParty(code, shareToken = null) {
    const url = new URL(window.location.href);
    url.searchParams.delete('code');
    url.searchParams.delete('p');
    if (code) {
      if (!state.useApi && shareToken) {
        url.searchParams.set('p', shareToken);
      } else {
        url.searchParams.set('code', code);
      }
      localStorage.setItem('santa_last_code', code);
    } else {
      localStorage.removeItem('santa_last_code');
    }
    window.history.replaceState({}, '', url.toString());
  }

  function copyText(text, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showStatus(`${label} copied! Share it with your group.`, 'success'),
        () => showStatus(`Copy this ${label.toLowerCase()}: ${text}`, 'info')
      );
    } else {
      showStatus(`Share this ${label.toLowerCase()}: ${text}`, 'info');
    }
  }

  function addDraftGuestRow(name = '', wishlist = '') {
    const row = document.createElement('div');
    row.className = 'draft-guest-row';

    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.placeholder = 'Friend name';
    nameInput.maxLength = 40;
    nameInput.value = name;
    nameInput.className = 'draft-name';

    const wishInput = document.createElement('input');
    wishInput.type = 'text';
    wishInput.placeholder = 'Wishlist ideas (optional)';
    wishInput.value = wishlist;
    wishInput.className = 'draft-wish';

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'btn-remove-x';
    removeBtn.textContent = '✕';
    removeBtn.title = 'Remove person';
    removeBtn.addEventListener('click', () => row.remove());

    row.append(nameInput, wishInput, removeBtn);
    draftGuestsList.appendChild(row);
  }

  function switchHomeTab(tab) {
    clearStatus();
    if (tab === 'join') {
      tabJoin.classList.add('active');
      tabJoin.setAttribute('aria-selected', 'true');
      tabCreate.classList.remove('active');
      tabCreate.setAttribute('aria-selected', 'false');
      createPartyForm.classList.add('hidden');
      joinPartyForm.classList.remove('hidden');
      document.getElementById('join-code-input').focus();
    } else {
      tabCreate.classList.add('active');
      tabCreate.setAttribute('aria-selected', 'true');
      tabJoin.classList.remove('active');
      tabJoin.setAttribute('aria-selected', 'false');
      joinPartyForm.classList.add('hidden');
      createPartyForm.classList.remove('hidden');
    }
  }

  function drawWheel(participants, angle = 0) {
    if (!wheelCtx || !wheelCanvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 320;
    if (wheelCanvas.width !== size * dpr) {
      wheelCanvas.width = size * dpr;
      wheelCanvas.height = size * dpr;
    }

    const ctx = wheelCtx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    const outerRadius = size / 2 - 4;
    const radius = outerRadius - 12;

    // 3D metallic gold outer bezel
    const rimGrad = ctx.createLinearGradient(0, 0, size, size);
    rimGrad.addColorStop(0, '#ffe3bd');
    rimGrad.addColorStop(0.5, '#f5a25d');
    rimGrad.addColorStop(1, '#b85c18');
    ctx.beginPath();
    ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
    ctx.fillStyle = rimGrad;
    ctx.fill();

    // Inner recessed bezel ring
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 2, 0, Math.PI * 2);
    ctx.fillStyle = '#8b3e0f';
    ctx.fill();

    const list = participants && participants.length > 0 ? participants : [{ name: 'Add Guests' }];
    const n = list.length;
    const sliceAngle = (Math.PI * 2) / n;

    for (let i = 0; i < n; i += 1) {
      const start = angle + i * sliceAngle;
      const end = start + sliceAngle;
      const color = SLICE_COLORS[i % SLICE_COLORS.length];

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, start, end);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(start + sliceAngle / 2);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      const isLight = color === '#fff7ec' || color === '#ffd166';
      ctx.fillStyle = isLight ? '#2c2c2c' : '#ffffff';
      ctx.font = n > 10 ? '700 11px Nunito, sans-serif' : '800 13.5px Nunito, sans-serif';
      const label = list[i].name.length > 13 ? `${list[i].name.slice(0, 12)}…` : list[i].name;
      ctx.fillText(label, radius - 20, 0);
      ctx.restore();
    }

    // 3D glossy dome lighting overlay across wheel face
    const domeGrad = ctx.createRadialGradient(
      cx - radius * 0.25,
      cy - radius * 0.28,
      radius * 0.08,
      cx,
      cy,
      radius
    );
    domeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.26)');
    domeGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.04)');
    domeGrad.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = domeGrad;
    ctx.fill();

    // 3D rim pegs at slice dividers
    for (let i = 0; i < n; i += 1) {
      const pegAngle = angle + i * sliceAngle;
      const px = cx + Math.cos(pegAngle) * (radius + 6);
      const py = cy + Math.sin(pegAngle) * (radius + 6);
      ctx.beginPath();
      ctx.arc(px, py, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = '#fff5df';
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#9c4c12';
      ctx.stroke();
    }
  }

  function renderMatchCard() {
    if (!state.match) {
      matchResultCard.classList.add('hidden');
      whatHelpPanel.classList.add('hidden');
      state.whatHelpOpen = false;
      return;
    }

    matchResultCard.classList.remove('hidden');
    matchRecipientName.textContent = state.match.name;
    matchFirstName.textContent = `${state.match.name}'s`;
    wishlistOwnerName.textContent = state.match.name;

    matchWishlistItems.innerHTML = '';
    const items = state.match.wishlist || [];
    if (items.length > 0) {
      matchWishlistEmpty.classList.add('hidden');
      for (const item of items) {
        const li = document.createElement('li');
        li.textContent = item;
        matchWishlistItems.appendChild(li);
      }
    } else {
      matchWishlistEmpty.classList.remove('hidden');
    }

    if (state.match.notes && state.match.notes.trim()) {
      matchWishlistNotes.textContent = `Notes: ${state.match.notes}`;
      matchWishlistNotes.classList.remove('hidden');
    } else {
      matchWishlistNotes.classList.add('hidden');
    }

    if (state.whatHelpOpen) {
      whatHelpPanel.classList.remove('hidden');
    } else {
      whatHelpPanel.classList.add('hidden');
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function render() {
    if (!state.party) {
      homeView.classList.remove('hidden');
      partyView.classList.add('hidden');
      redHomeContent.classList.remove('hidden');
      redPartyContent.classList.add('hidden');
      rosterSection.classList.add('hidden');

      heroEyebrow.textContent = 'BIG';
      heroTitle.textContent = 'Secret Santa Party!';
      heroDate.textContent = '25th December • 8:00 PM';
      heroLocation.textContent = 'Secret Gift Exchange • $25 Limit';
      heroCodePill.classList.add('hidden');

      heroPrimaryCta.textContent = 'Create a Party!';
      heroSecondaryCta.classList.remove('hidden');
      return;
    }

    const party = state.party;
    homeView.classList.add('hidden');
    partyView.classList.remove('hidden');
    redHomeContent.classList.add('hidden');
    redPartyContent.classList.remove('hidden');
    rosterSection.classList.remove('hidden');

    heroEyebrow.textContent = 'PARTY';
    heroTitle.textContent = party.name;
    heroDate.textContent = party.dateText;
    heroLocation.textContent = `${party.locationText}${party.budgetText ? ` • ${party.budgetText}` : ''}`;
    heroCodeValue.textContent = party.code;
    heroCodePill.classList.remove('hidden');

    heroPrimaryCta.textContent = state.match ? '🎁 View My Secret Santa' : '🎡 Spin the Wheel!';
    heroSecondaryCta.classList.add('hidden');

    partyRoomTitle.textContent = party.name;
    partyRoomHost.textContent = `Hosted by ${party.hostName}`;
    shareCodeDisplay.textContent = party.code;

    const spunTotal = party.participants.filter((p) => p.hasSpun).length;
    ticketCode.textContent = party.code;
    ticketGuestsCount.textContent = `${party.participants.length}`;
    ticketSpunCount.textContent = `${spunTotal} / ${party.participants.length}`;

    if (!state.me) {
      identityPicker.classList.remove('hidden');
      activeMePanel.classList.add('hidden');

      claimGuestButtons.innerHTML = '';
      if (party.participants.length === 0) {
        const emptyMsg = document.createElement('p');
        emptyMsg.className = 'hint';
        emptyMsg.textContent = 'No guests yet — join below to be first!';
        claimGuestButtons.appendChild(emptyMsg);
      } else {
        for (const p of party.participants) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'guest-chip';
          btn.innerHTML = `<span>${p.hasSpun ? '🎄' : '🎅'}</span><span>${escapeHtml(p.name)}</span>`;
          btn.addEventListener('click', () => selectParticipant(p));
          claimGuestButtons.appendChild(btn);
        }
      }

      if (party.locked || !party.allowSelfJoin) {
        selfJoinForm.classList.add('hidden');
      } else {
        selfJoinForm.classList.remove('hidden');
      }
    } else {
      identityPicker.classList.add('hidden');
      activeMePanel.classList.remove('hidden');
      activeMeName.textContent = `Hi, ${state.me.name}!`;
      myWishlistInput.value = (state.me.wishlist || []).join(', ');
      myNotesInput.value = state.me.notes || '';
    }

    // Recipients are a shared pool: once anyone has drawn a person, remove
    // that person from the wheel on every device. Keep the full wheel for an
    // existing participant's replay reveal.
    const drawnRecipientIds = new Set(
      party.participants.filter((p) => p.hasSpun && p.assignedToId).map((p) => p.assignedToId)
    );
    const wheelParticipants = state.me?.hasSpun && state.match
      ? party.participants
      : party.participants.filter((p) => !drawnRecipientIds.has(p.id));
    drawWheel(wheelParticipants, state.wheelAngle);
    if (!state.me) {
      wheelStatusText.textContent = 'Pick your name above (or join the party) to spin!';
      spinBtn.disabled = true;
      spinBtn.textContent = '🎡 Spin for Secret Santa!';
    } else if (party.participants.length < 2) {
      wheelStatusText.textContent = 'Waiting for at least 2 guests before spinning!';
      spinBtn.disabled = true;
      spinBtn.textContent = 'Need 2+ Guests';
    } else if (state.me.hasSpun && state.match) {
      wheelStatusText.textContent = 'You already spun! Your Secret Santa match is shown below.';
      spinBtn.disabled = false;
      spinBtn.textContent = '✨ Replay Reveal Spin';
    } else {
      wheelStatusText.textContent = `Ready, ${state.me.name}? Spin to draw your Secret Santa!`;
      spinBtn.disabled = state.isSpinning;
      spinBtn.textContent = '🎡 Spin for Secret Santa!';
    }

    renderMatchCard();

    rosterLockNote.textContent = party.locked
      ? 'Spins have started — roster is locked!'
      : 'Open for guests to join & add wishlists';

    rosterList.innerHTML = '';
    for (const p of party.participants) {
      const li = document.createElement('li');
      li.className = 'roster-item';

      const nameSpan = document.createElement('span');
      nameSpan.className = 'roster-name';
      nameSpan.textContent = p.name + (state.me && state.me.id === p.id ? ' (You)' : '');

      const badges = document.createElement('div');
      badges.className = 'roster-badges';

      const wishBadge = document.createElement('span');
      wishBadge.className = 'pill-mini pill-wish';
      wishBadge.textContent =
        p.wishlistCount > 0 ? `🎁 ${p.wishlistCount} wish${p.wishlistCount > 1 ? 'es' : ''}` : 'No wishlist yet';
      badges.appendChild(wishBadge);

      const spinBadge = document.createElement('span');
      spinBadge.className = `pill-mini ${p.hasSpun ? 'pill-spun' : 'pill-wait'}`;
      spinBadge.textContent = p.hasSpun ? 'Spun ✓' : 'Waiting';
      badges.appendChild(spinBadge);

      if (state.hostSecret && !party.locked) {
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn-remove-x';
        delBtn.textContent = '✕';
        delBtn.title = `Remove ${p.name}`;
        delBtn.addEventListener('click', () => removeGuestAsHost(p.id));
        badges.appendChild(delBtn);
      }

      li.append(nameSpan, badges);
      rosterList.appendChild(li);
    }

    if (state.hostSecret) {
      hostControls.classList.remove('hidden');
    } else {
      hostControls.classList.add('hidden');
    }
  }

  async function loadParty(codeOrToken, preferredParticipantId = null) {
    clearStatus();
    const raw = String(codeOrToken || '').trim();
    if (!raw) return;

    const data = await backend.getParty(raw);
    state.party = data.party;
    state.shareToken = data.shareToken || null;
    state.hostSecret = localStorage.getItem(storageKeyHost(state.party.code));
    state.whatHelpOpen = false;
    setUrlParty(state.party.code, state.shareToken);

    const savedMeId = preferredParticipantId || localStorage.getItem(storageKeyMe(state.party.code));
    if (savedMeId && state.party.participants.some((p) => p.id === savedMeId)) {
      await fetchMyView(savedMeId);
    } else {
      state.me = null;
      state.match = null;
    }

    render();
  }

  async function fetchMyView(participantId) {
    if (!state.party) return;
    const view = await backend.getMe(state.party.code, participantId);
    state.party = view.party;
    if (view.shareToken) {
      state.shareToken = view.shareToken;
      setUrlParty(state.party.code, state.shareToken);
    }
    state.me = view.me;
    state.match = view.match;
    localStorage.setItem(storageKeyMe(state.party.code), view.me.id);
  }

  async function selectParticipant(participant) {
    clearStatus();
    if (participant.hasSpun) {
      const ok = window.confirm(
        `Confirm you are ${participant.name}? Only open your own name so you don't spoil anyone else's Secret Santa!`
      );
      if (!ok) return;
    }
    try {
      await fetchMyView(participant.id);
      state.whatHelpOpen = false;
      render();
    } catch (err) {
      showStatus(err.message, 'error');
    }
  }

  async function removeGuestAsHost(participantId) {
    if (!state.party || !state.hostSecret) return;
    try {
      const data = await backend.removeGuest(state.party.code, state.hostSecret, participantId);
      state.party = data.party;
      if (data.shareToken) {
        state.shareToken = data.shareToken;
        setUrlParty(state.party.code, state.shareToken);
      }
      if (state.me && state.me.id === participantId) {
        state.me = null;
        state.match = null;
        localStorage.removeItem(storageKeyMe(state.party.code));
      }
      render();
    } catch (err) {
      showStatus(err.message, 'error');
    }
  }

  function animateWheelToRecipient(recipientId, onComplete) {
    const drawnRecipientIds = new Set(
      state.party.participants
        .filter((p) => p.hasSpun && p.assignedToId && p.id !== state.me?.id)
        .map((p) => p.assignedToId)
    );
    const list = state.party.participants.filter((p) => !drawnRecipientIds.has(p.id));
    const targetIdx = list.findIndex((p) => p.id === recipientId);
    const n = list.length;
    const sliceAngle = (Math.PI * 2) / n;

    const desiredMod = -Math.PI / 2 - (targetIdx + 0.5) * sliceAngle;
    const twoPi = Math.PI * 2;
    const currentMod = ((state.wheelAngle % twoPi) + twoPi) % twoPi;
    const desiredNormalized = ((desiredMod % twoPi) + twoPi) % twoPi;
    let delta = desiredNormalized - currentMod;
    if (delta <= 0) delta += twoPi;

    const startAngle = state.wheelAngle;
    const targetAngle = startAngle + 6 * twoPi + delta;
    const duration = 4200;
    const startTime = performance.now();
    let lastTickIndex = -1;

    state.isSpinning = true;
    spinBtn.disabled = true;

    function frame(now) {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 4);
      state.wheelAngle = startAngle + (targetAngle - startAngle) * eased;
      drawWheel(list, state.wheelAngle);

      const pointerRel = ((-Math.PI / 2 - state.wheelAngle) % twoPi + twoPi) % twoPi;
      const currentSlice = Math.floor(pointerRel / sliceAngle);
      if (currentSlice !== lastTickIndex) {
        lastTickIndex = currentSlice;
        if (window.ChristmasMusic && t < 0.98) {
          window.ChristmasMusic.playSpinTick();
        }
      }

      if (t < 1) {
        window.requestAnimationFrame(frame);
      } else {
        state.isSpinning = false;
        if (window.ChristmasMusic) {
          window.ChristmasMusic.playRevealFanfare();
        }
        onComplete();
      }
    }

    window.requestAnimationFrame(frame);
  }

  // Event Listeners
  includeHostCheckbox.addEventListener('change', () => {
    hostWishlistBox.classList.toggle('hidden', !includeHostCheckbox.checked);
  });

  addDraftGuestBtn.addEventListener('click', () => addDraftGuestRow());

  tabCreate.addEventListener('click', () => switchHomeTab('create'));
  tabJoin.addEventListener('click', () => switchHomeTab('join'));

  document.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-nav');
      if (target === 'how') {
        document.getElementById('how-section').scrollIntoView({ behavior: 'smooth' });
        return;
      }
      if (state.party) {
        state.party = null;
        state.shareToken = null;
        state.me = null;
        state.match = null;
        setUrlParty(null);
        render();
      }
      switchHomeTab(target === 'join' ? 'join' : 'create');
      document.getElementById('main-workspace').scrollIntoView({ behavior: 'smooth' });
    });
  });

  heroPrimaryCta.addEventListener('click', () => {
    if (!state.party) {
      switchHomeTab('create');
      document.getElementById('main-workspace').scrollIntoView({ behavior: 'smooth' });
    } else if (state.match) {
      matchResultCard.scrollIntoView({ behavior: 'smooth' });
    } else {
      document.getElementById('wheel-stage').scrollIntoView({ behavior: 'smooth' });
    }
  });

  heroSecondaryCta.addEventListener('click', () => {
    switchHomeTab('join');
    document.getElementById('main-workspace').scrollIntoView({ behavior: 'smooth' });
  });

  document.getElementById('brand-home-link').addEventListener('click', (e) => {
    e.preventDefault();
    state.party = null;
    state.shareToken = null;
    state.me = null;
    state.match = null;
    setUrlParty(null);
    clearStatus();
    render();
  });

  document.getElementById('leave-party-btn').addEventListener('click', () => {
    state.party = null;
    state.shareToken = null;
    state.me = null;
    state.match = null;
    setUrlParty(null);
    clearStatus();
    render();
  });

  createPartyForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearStatus();

    const participants = [];
    draftGuestsList.querySelectorAll('.draft-guest-row').forEach((row) => {
      const name = row.querySelector('.draft-name').value.trim();
      const wishlist = row.querySelector('.draft-wish').value.trim();
      if (name) {
        participants.push({ name, wishlist });
      }
    });

    try {
      const payload = {
        name: document.getElementById('create-party-name').value.trim(),
        hostName: document.getElementById('create-host-name').value.trim(),
        dateText: document.getElementById('create-date-text').value.trim(),
        locationText: document.getElementById('create-location-text').value.trim(),
        includeHost: includeHostCheckbox.checked,
        hostWishlist: document.getElementById('create-host-wishlist').value,
        participants,
      };

      const res = await backend.createParty(payload);

      localStorage.setItem(storageKeyHost(res.party.code), res.hostSecret);
      if (res.hostParticipantId) {
        localStorage.setItem(storageKeyMe(res.party.code), res.hostParticipantId);
      }

      await loadParty(res.shareToken || res.party.code, res.hostParticipantId);
      showStatus(
        `Party created! Share code ${res.party.code} or the Invite Link with your group.`,
        'success'
      );
    } catch (err) {
      showStatus(err.message, 'error');
    }
  });

  joinPartyForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = document.getElementById('join-code-input').value.trim();
    try {
      await loadParty(code);
    } catch (err) {
      showStatus(err.message, 'error');
    }
  });

  selfJoinForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearStatus();
    if (!state.party) return;

    try {
      const res = await backend.joinParty(state.party.code, {
        name: document.getElementById('self-join-name').value.trim(),
        wishlist: document.getElementById('self-join-wishlist').value.trim(),
        notes: document.getElementById('self-join-notes').value.trim(),
      });
      document.getElementById('self-join-name').value = '';
      document.getElementById('self-join-wishlist').value = '';
      document.getElementById('self-join-notes').value = '';
      await fetchMyView(res.participant.id);
      render();
      showStatus(`Welcome to the party, ${res.participant.name}!`, 'success');
    } catch (err) {
      showStatus(err.message, 'error');
    }
  });

  document.getElementById('switch-person-btn').addEventListener('click', () => {
    if (!state.party) return;
    localStorage.removeItem(storageKeyMe(state.party.code));
    state.me = null;
    state.match = null;
    state.whatHelpOpen = false;
    render();
  });

  myWishlistForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.party || !state.me) return;
    try {
      const res = await backend.updateWishlist(state.party.code, state.me.id, {
        wishlist: myWishlistInput.value,
        notes: myNotesInput.value,
      });
      state.party = res.party;
      if (res.shareToken) {
        state.shareToken = res.shareToken;
        setUrlParty(state.party.code, state.shareToken);
      }
      state.me.wishlist = res.wishlist;
      state.me.notes = res.notes;
      wishlistSavedMsg.classList.remove('hidden');
      window.setTimeout(() => wishlistSavedMsg.classList.add('hidden'), 2500);
      render();
    } catch (err) {
      showStatus(err.message, 'error');
    }
  });

  spinBtn.addEventListener('click', async () => {
    if (!state.party || !state.me || state.isSpinning) return;
    clearStatus();

    try {
      const res = await backend.spin(state.party.code, state.me.id);

      state.party = res.party;
      if (res.shareToken) {
        state.shareToken = res.shareToken;
        setUrlParty(state.party.code, state.shareToken);
      }
      state.me = res.me;
      state.whatHelpOpen = false;
      state.match = null;
      renderMatchCard();

      animateWheelToRecipient(res.match.id, () => {
        state.match = res.match;
        render();
        matchResultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    } catch (err) {
      showStatus(err.message, 'error');
    }
  });

  whatHelpBtn.addEventListener('click', async () => {
    if (!state.party || !state.me) return;
    state.whatHelpOpen = !state.whatHelpOpen;
    if (state.whatHelpOpen) {
      try {
        await fetchMyView(state.me.id);
      } catch {
        // Keep current match data if offline
      }
    }
    renderMatchCard();
  });

  closeWhatHelpBtn.addEventListener('click', () => {
    state.whatHelpOpen = false;
    renderMatchCard();
  });

  function copyPartyCode() {
    if (!state.party) return;
    const codeToCopy = !state.useApi && state.shareToken ? state.shareToken : state.party.code;
    copyText(codeToCopy, 'Party code');
  }

  function copyInviteLink() {
    if (!state.party) return;
    const url = new URL(window.location.href);
    url.searchParams.delete('code');
    url.searchParams.delete('p');
    if (!state.useApi && state.shareToken) {
      url.searchParams.set('p', state.shareToken);
    } else {
      url.searchParams.set('code', state.party.code);
    }
    copyText(url.toString(), 'Invite link');
  }

  document.getElementById('copy-code-btn').addEventListener('click', copyPartyCode);
  document.getElementById('ticket-copy-btn').addEventListener('click', copyPartyCode);
  document.getElementById('copy-link-btn').addEventListener('click', copyInviteLink);
  document.getElementById('ticket-invite-btn').addEventListener('click', copyInviteLink);
  document.getElementById('ticket-spin-jump-btn').addEventListener('click', () => {
    document.getElementById('wheel-stage').scrollIntoView({ behavior: 'smooth' });
  });

  hostAddGuestForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.party || !state.hostSecret) return;
    clearStatus();

    try {
      const res = await backend.addGuest(state.party.code, state.hostSecret, {
        name: document.getElementById('host-add-name').value.trim(),
        wishlist: document.getElementById('host-add-wishlist').value.trim(),
      });
      state.party = res.party;
      if (res.shareToken) {
        state.shareToken = res.shareToken;
        setUrlParty(state.party.code, state.shareToken);
      }
      document.getElementById('host-add-name').value = '';
      document.getElementById('host-add-wishlist').value = '';
      render();
      showStatus(`Added ${res.participant.name} to the party!`, 'success');
    } catch (err) {
      showStatus(err.message, 'error');
    }
  });

  hostResetBtn.addEventListener('click', async () => {
    if (!state.party || !state.hostSecret) return;
    const ok = window.confirm('Reset all Secret Santa spins so everyone can spin fresh?');
    if (!ok) return;
    clearStatus();

    try {
      const res = await backend.resetSpins(state.party.code, state.hostSecret);
      state.party = res.party;
      if (res.shareToken) {
        state.shareToken = res.shareToken;
        setUrlParty(state.party.code, state.shareToken);
      }
      state.match = null;
      state.whatHelpOpen = false;
      if (state.me) {
        await fetchMyView(state.me.id);
      }
      render();
      showStatus('All spins reset! Guests can join or spin again.', 'info');
    } catch (err) {
      showStatus(err.message, 'error');
    }
  });

  // Music & Snow UI Bindings
  if (window.ChristmasMusic) {
    window.ChristmasMusic.subscribe((m) => {
      if (m.isPlaying) {
        musicToggleBtn.classList.add('is-playing');
        musicIcon.textContent = '🎵';
        musicLabel.textContent = `Playing: ${m.songTitle}`;
      } else if (m.userMuted) {
        musicToggleBtn.classList.remove('is-playing');
        musicIcon.textContent = '🔇';
        musicLabel.textContent = 'Music Off';
      } else {
        musicToggleBtn.classList.remove('is-playing');
        musicIcon.textContent = '🎶';
        musicLabel.textContent = 'Tap for Christmas Music';
      }
    });

    musicToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      window.ChristmasMusic.toggle();
    });

    musicNextBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      window.ChristmasMusic.nextSong();
    });

    document.getElementById('footer-music-btn').addEventListener('click', () => {
      window.ChristmasMusic.toggle();
    });
  }

  function toggleSnowUi() {
    if (!window.ChristmasSnow) return;
    const active = window.ChristmasSnow.toggle();
    snowLabel.textContent = active ? 'Snow On' : 'Snow Off';
  }

  snowToggleBtn.addEventListener('click', toggleSnowUi);
  document.getElementById('footer-snow-btn').addEventListener('click', toggleSnowUi);

  // Subtle 3D interactive tilt on cards and Santa buckle
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.querySelectorAll('.ticket-card').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        card.style.transform = `perspective(700px) rotateX(${(-ny * 10).toFixed(2)}deg) rotateY(${(nx * 10).toFixed(2)}deg) translateY(-4px)`;
      });
      card.addEventListener('pointerleave', () => {
        card.style.transform = '';
      });
    });

    const santaHero = document.querySelector('.santa-hero');
    const santaBuckle = document.querySelector('.santa-buckle');
    if (santaHero && santaBuckle) {
      santaHero.addEventListener('pointermove', (e) => {
        const rect = santaHero.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        santaBuckle.style.transform = `perspective(500px) rotateX(${(-ny * 14).toFixed(2)}deg) rotateY(${(nx * 18).toFixed(2)}deg) scale(1.03)`;
      });
      santaHero.addEventListener('pointerleave', () => {
        santaBuckle.style.transform = '';
      });
    }
  }

  // Initialize
  addDraftGuestRow('', '');
  addDraftGuestRow('', '');

  const params = new URLSearchParams(window.location.search);
  const initialToken = params.get('p') || params.get('code') || localStorage.getItem('santa_last_code');
  if (initialToken) {
    loadParty(initialToken).catch(() => {
      setUrlParty(null);
      render();
    });
  } else {
    ensureBackendDetected().then(() => render());
  }
})();
