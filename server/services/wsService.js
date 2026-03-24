/**
 * backend/services/wsService.js
 * Streams live pdflatex output to subscribed browser clients.
 */

const clients = new Map(); // projectId → Set<WebSocket>

function attachWss(wss) {
  wss.on('connection', (ws) => {
    let projectId = null;

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'subscribe' && msg.projectId) {
          projectId = msg.projectId;
          if (!clients.has(projectId)) clients.set(projectId, new Set());
          clients.get(projectId).add(ws);
          send(ws, { type: 'subscribed', projectId });
        }
      } catch {}
    });

    ws.on('close', () => {
      if (projectId && clients.has(projectId)) {
        clients.get(projectId).delete(ws);
        if (clients.get(projectId).size === 0) clients.delete(projectId);
      }
    });

    ws.on('error', (e) => console.error('[WS]', e.message));
    send(ws, { type: 'connected' });
  });
}

function broadcast(projectId, channel, data) {
  const subs = clients.get(projectId);
  if (!subs) return;
  const payload = JSON.stringify({ type: 'log', channel, data, ts: Date.now() });
  subs.forEach(ws => { if (ws.readyState === 1) ws.send(payload); });
}

function broadcastDone(projectId, success, pdfUrl, errors = []) {
  const subs = clients.get(projectId);
  if (!subs) return;
  const payload = JSON.stringify({ type: 'compile_done', success, pdfUrl, errors });
  subs.forEach(ws => { if (ws.readyState === 1) ws.send(payload); });
}

function send(ws, obj) {
  if (ws.readyState === 1) ws.send(JSON.stringify(obj));
}

module.exports = { attachWss, broadcast, broadcastDone };
