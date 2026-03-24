/**
 * index.js
 * Consolidated Full-stack LaTeX Editor server.
 */

require('dotenv').config();
const http    = require('http');
const express = require('express');
const cors    = require('cors');
const morgan  = require('morgan');
const path    = require('path');
const fs      = require('fs-extra');
const { WebSocketServer } = require('ws');

const compileRoutes  = require('./server/routes/compile');
const filesRoutes    = require('./server/routes/files');
const projectRoutes  = require('./server/routes/projects');
const exportRoutes   = require('./server/routes/export');
const { attachWss }  = require('./server/services/wsService');

// ── Ensure runtime directories exist ─────────────────────────────────────
const PROJECTS_DIR = process.env.PROJECTS_DIR || './projects';
const TEMP_DIR     = process.env.TEMP_DIR     || './temp';
const UPLOADS_DIR  = process.env.UPLOADS_DIR  || './uploads';
[PROJECTS_DIR, TEMP_DIR, UPLOADS_DIR].forEach(d => fs.ensureDirSync(d));

const app  = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ─────────────────────────────────────────────────────────────
app.use(cors());
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ── Static: serve compiled PDFs and project assets ────────────────────────
app.use('/static/projects', express.static(path.resolve(PROJECTS_DIR)));

// ── API Routes ─────────────────────────────────────────────────────────────
app.use('/api/compile',  compileRoutes);
app.use('/api/files',    filesRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/export',   exportRoutes);

// ── Health ─────────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ status: 'ok', time: new Date() }));

// ── Serve frontend (all non-API routes) ───────────────────────────────────
const FRONTEND = path.resolve(__dirname, './public');
app.use(express.static(FRONTEND));
app.get('*', (_req, res) => res.sendFile(path.join(FRONTEND, 'index.html')));

// ── Global error handler ───────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error('[ERROR]', err.message);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

// ── HTTP + WebSocket ───────────────────────────────────────────────────────
const server = http.createServer(app);
const wss    = new WebSocketServer({ server, path: '/ws' });
attachWss(wss);

server.listen(PORT, () => {
  console.log(`\n✅  LaTeX Editor running at http://localhost:${PORT}`);
  console.log(`🔌  WebSocket: ws://localhost:${PORT}/ws`);
  console.log(`📂  Projects:  ${path.resolve(PROJECTS_DIR)}\n`);
});