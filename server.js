const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');
const { AppError, createStore } = require('./lib/santa');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, data) {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 256 * 1024) {
        reject(new AppError(413, 'Request body is too large.'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new AppError(400, 'Invalid JSON payload.'));
      }
    });
    req.on('error', () => reject(new AppError(400, 'Failed to read request body.')));
  });
}

function createServer(options = {}) {
  const dataFile = options.dataFile || path.join(__dirname, 'data', 'parties.json');
  const publicDir = options.publicDir || path.join(__dirname, 'public');
  const store = createStore(dataFile);

  const server = http.createServer(async (req, res) => {
    try {
      const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      const pathname = decodeURIComponent(reqUrl.pathname);

      // API Routes
      if (pathname === '/api/health' && req.method === 'GET') {
        sendJson(res, 200, { ok: true });
        return;
      }

      if (pathname === '/api/parties' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const result = store.createParty(body);
        sendJson(res, 201, result);
        return;
      }

      const partyMatch = pathname.match(/^\/api\/parties\/([^/]+)$/);
      if (partyMatch && req.method === 'GET') {
        const party = store.getParty(partyMatch[1]);
        sendJson(res, 200, { party });
        return;
      }

      const joinMatch = pathname.match(/^\/api\/parties\/([^/]+)\/join$/);
      if (joinMatch && req.method === 'POST') {
        const body = await readJsonBody(req);
        const result = store.joinParty(joinMatch[1], body);
        sendJson(res, 201, result);
        return;
      }

      const guestsMatch = pathname.match(/^\/api\/parties\/([^/]+)\/guests$/);
      if (guestsMatch && req.method === 'POST') {
        const body = await readJsonBody(req);
        const result = store.addGuestByHost(guestsMatch[1], body.hostSecret, body);
        sendJson(res, 201, result);
        return;
      }

      const removeGuestMatch = pathname.match(/^\/api\/parties\/([^/]+)\/guests\/([^/]+)$/);
      if (removeGuestMatch && req.method === 'DELETE') {
        const body = await readJsonBody(req);
        const party = store.removeGuestByHost(
          removeGuestMatch[1],
          body.hostSecret || reqUrl.searchParams.get('hostSecret'),
          removeGuestMatch[2]
        );
        sendJson(res, 200, { party });
        return;
      }

      const meMatch = pathname.match(/^\/api\/parties\/([^/]+)\/me$/);
      if (meMatch && req.method === 'GET') {
        const participantId = reqUrl.searchParams.get('participantId');
        if (!participantId) {
          throw new AppError(400, 'Missing participantId query parameter.');
        }
        const view = store.getParticipantView(meMatch[1], participantId);
        sendJson(res, 200, view);
        return;
      }

      const wishlistMatch = pathname.match(/^\/api\/parties\/([^/]+)\/wishlist$/);
      if (wishlistMatch && req.method === 'PUT') {
        const body = await readJsonBody(req);
        const result = store.updateWishlist(wishlistMatch[1], body.participantId, body);
        sendJson(res, 200, result);
        return;
      }

      const spinMatch = pathname.match(/^\/api\/parties\/([^/]+)\/spin$/);
      if (spinMatch && req.method === 'POST') {
        const body = await readJsonBody(req);
        const result = store.spinForParticipant(spinMatch[1], body.participantId);
        sendJson(res, 200, result);
        return;
      }

      const resetMatch = pathname.match(/^\/api\/parties\/([^/]+)\/reset$/);
      if (resetMatch && req.method === 'POST') {
        const body = await readJsonBody(req);
        const party = store.resetSpins(resetMatch[1], body.hostSecret);
        sendJson(res, 200, { party });
        return;
      }

      if (pathname.startsWith('/api/')) {
        sendJson(res, 404, { error: 'API route not found.' });
        return;
      }

      // Static file serving
      const safeRelPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const fullPath = path.resolve(publicDir, safeRelPath);
      if (!fullPath.startsWith(path.resolve(publicDir))) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      let targetPath = fullPath;
      if (!fs.existsSync(targetPath) || fs.statSync(targetPath).isDirectory()) {
        targetPath = path.join(publicDir, 'index.html');
      }

      const ext = path.extname(targetPath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      const content = fs.readFileSync(targetPath);
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content);
    } catch (err) {
      if (err instanceof AppError) {
        sendJson(res, err.status, { error: err.message });
        return;
      }
      console.error('Server error:', err);
      sendJson(res, 500, { error: 'Internal server error.' });
    }
  });

  return server;
}

if (require.main === module) {
  const PORT = Number(process.env.PORT) || 3000;
  const HOST = process.env.HOST || '0.0.0.0';
  const server = createServer();
  server.listen(PORT, HOST, () => {
    console.log(`Secret Santa Party running at http://localhost:${PORT}`);
  });
}

module.exports = { createServer };
