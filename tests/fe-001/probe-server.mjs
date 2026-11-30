import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { chunkFixture, fixtureLine } from '../../apps/miniprogram/probes/chunks/fixture.ts';

const port = Number(process.env.PROBE_PORT ?? 8791);
const patchObservations = new Map();
const paths = new Set(['/probe-mode', '/api/v1/me', '/disconnect', '/ok', '/echo', '/unauthorized',
  '/missing', '/slow', '/method', '/observed', '/chunks', '/buffered', '/results']);
const modes = new Set(['ok', 'unauthorized', 'slow', 'slow-unauthorized', 'invalid', 'disconnect']);
const patchProbeId = /^\d{1,16}-\d{1,8}-[a-z0-9]{8}$/;
let meMode = 'ok';
let meDelayMs = 2500;

function record(entry) {
  console.log(`${new Date().toISOString()} ${entry.method} ${entry.path}${entry.note ? ` ${entry.note}` : ''}`);
}

function json(res, status, body, headers = {}) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', ...headers });
  res.end(JSON.stringify(body));
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const path = url.pathname;
  const query = Object.fromEntries(url.searchParams.entries());
  const entry = {
    method: req.method ?? 'UNKNOWN',
    path: paths.has(path) ? path : '<unrecognized>',
    at: new Date().toISOString(),
  };
  record(entry);

  if (path === '/probe-mode') {
    const mode = query.mode ?? 'ok';
    if (!modes.has(mode)) {
      json(res, 400, { code: 'INVALID_PROBE_MODE' });
      return;
    }
    meMode = mode;
    meDelayMs = Math.min(Number(query.ms ?? 2500), 30000);
    json(res, 200, { mode: meMode, delayMs: meDelayMs });
    return;
  }

  if (path === '/api/v1/me' && req.method === 'GET') {
    const mode = meMode;
    record({ ...entry, note: `me-mode=${mode}` });
    if (mode === 'disconnect') {
      res.destroy();
      return;
    }
    const syntheticMe = {
      account: { id: '00000000-0000-4000-8000-000000000001', createdAt: '2026-01-01T00:00:00Z', status: 'ACTIVE' },
      person: { id: '00000000-0000-4000-8000-000000000002', createdAt: '2026-01-01T00:00:00Z' },
    };
    const respond = () => {
      if (res.writableEnded || res.destroyed) return;
      if (mode === 'unauthorized' || mode === 'slow-unauthorized') {
        json(res, 401, { code: 'UNAUTHENTICATED', message: 'probe unauthorized' });
        return;
      }
      json(res, 200, mode === 'invalid' ? {} : syntheticMe);
    };
    if (mode.startsWith('slow')) setTimeout(respond, meDelayMs);
    else respond();
    return;
  }

  if (path === '/disconnect' && req.method === 'GET') {
    res.destroy();
    return;
  }

  if (path === '/ok' && req.method === 'GET') {
    json(res, 200, { probe: true, path }, { 'x-probe': 'ok', 'cache-control': 'no-store' });
    return;
  }

  if (path === '/echo') {
    req.resume();
    req.on('end', () => {
      json(res, 200, {
        method: req.method,
        path,
        query: { a: query.a === '1' ? '1' : null, b: query.b === 'two' ? 'two' : null },
        probeHeader: req.headers['x-probe-header'] === 'fe-001' ? 'fe-001' : null,
      });
    });
    return;
  }

  if (path === '/unauthorized') {
    json(res, 401, { code: 'UNAUTHENTICATED', message: 'probe unauthorized' });
    return;
  }

  if (path === '/slow') {
    const delay = Math.min(Number(query.ms ?? 5000), 30000);
    const timer = setTimeout(() => {
      if (!res.writableEnded) json(res, 200, { probe: 'slow', delayedMs: delay });
    }, delay);
    req.on('close', () => {
      clearTimeout(timer);
      record({ ...entry, note: `client-closed-after-${Date.now() - Date.parse(entry.at)}ms` });
    });
    return;
  }

  if (path === '/method' || path === '/observed') {
    const probeId = query.probeId;
    if (!patchProbeId.test(probeId ?? '')) {
      req.resume();
      json(res, 400, { code: 'INVALID_PROBE_ID' });
      return;
    }
    if (path === '/observed') {
      const observation = patchObservations.get(probeId);
      record({ ...entry, note: `probeId=${probeId} match=${observation !== undefined}` });
      if (observation) json(res, 200, { observation });
      else json(res, 404, { code: 'PROBE_NOT_OBSERVED' });
      return;
    }
    req.resume();
    req.on('end', () => {
      const observation = { ...entry, probeId };
      patchObservations.set(probeId, observation);
      if (patchObservations.size > 32) patchObservations.delete(patchObservations.keys().next().value);
      record({ ...entry, note: `probeId=${probeId}` });
      json(res, 200, { observedMethod: req.method, probeId, path });
    });
    return;
  }

  const fixture = query.fixture === chunkFixture;
  const line = (index) => fixture ? fixtureLine(index) : `chunk-${index}@${Date.now()}\n`;
  const probeId = fixture && /^\d+-\d+$/.test(query.probeId ?? '') ? ` probeId=${query.probeId}` : '';

  if (path === '/chunks') {
    const count = Math.min(Number(query.count ?? 6), 50);
    const interval = Math.min(Number(query.interval ?? 400), 5000);
    const disconnectAfter = fixture ? Number(query.disconnectAfter) : NaN;
    res.writeHead(200, {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'no-store',
      'x-accel-buffering': 'no',
      'transfer-encoding': 'chunked',
    });
    res.flushHeaders();
    let index = 0;
    const timer = setInterval(() => {
      if (res.writableEnded) {
        clearInterval(timer);
        return;
      }
      if (index === disconnectAfter) {
        clearInterval(timer);
        res.destroy();
        return;
      }
      index += 1;
      res.write(line(index));
      if (index >= count) {
        clearInterval(timer);
        res.end('done\n');
        record({ ...entry, note: `chunked count=${count} interval=${interval}${probeId}` });
      }
    }, interval);
    req.on('close', () => {
      clearInterval(timer);
      record({ ...entry, note: `chunked closed at ${index}/${count}${probeId}` });
    });
    return;
  }

  if (path === '/buffered') {
    const count = Math.min(Number(query.count ?? 6), 50);
    const interval = Math.min(Number(query.interval ?? 400), 5000);
    const timer = setTimeout(() => {
      const body = Array.from({ length: count }, (_, i) => line(i + 1)).join('') + 'done\n';
      if (!res.writableEnded) {
        res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'content-length': Buffer.byteLength(body) });
        res.end(body);
        record({ ...entry, note: `buffered count=${count} bytes=${Buffer.byteLength(body)}${probeId}` });
      }
    }, interval * count);
    req.on('close', () => clearTimeout(timer));
    return;
  }

  if (path === '/results' && req.method === 'POST') {
    req.resume();
    req.on('end', () => json(res, 200, { received: true }));
    return;
  }

  json(res, 404, { code: 'NOT_FOUND' });
});

server.listen(port, '0.0.0.0', () => {
  const addresses = Object.values(networkInterfaces()).flat()
    .filter((entry) => entry && entry.family === 'IPv4' && !entry.internal)
    .map((entry) => `http://${entry.address}:${port}`);
  console.log(`probe server listening on ${port}`);
  for (const address of addresses) console.log(address);
});
