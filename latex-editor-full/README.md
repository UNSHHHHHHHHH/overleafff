# LaTeX Editor — Full Stack

A complete, self-hosted LaTeX editor in the browser. Edit `.tex` files, compile with `pdflatex`, and preview PDFs — all in one app.

---

## Quick Start

### 1. Install TeX Live (LaTeX compiler)
```bash
# Ubuntu / Debian
sudo apt install texlive-full

# macOS
brew install --cask mactex

# Verify
pdflatex --version
```

### 2. Install Node.js dependencies
```bash
npm install
```

### 3. Configure environment
```bash
cp .env.example .env
# Edit .env if needed (defaults work out of the box)
```

### 4. Start the server
```bash
npm start        # production
npm run dev      # development (auto-restart on file changes)
```

### 5. Open the editor
```
http://localhost:3001
```

---

## Features

- **Real LaTeX compilation** via `pdflatex` (runs twice for cross-references)
- **Live compile logs** streamed over WebSocket in real time
- **PDF preview** inline in the browser
- **Syntax highlighting** for LaTeX commands, arguments, comments
- **Multiple projects** — create, rename, switch between projects
- **File management** — create, upload, rename, delete files per project
- **Auto-save** — saves 1.5s after you stop typing (Ctrl+S to save immediately)
- **Outline panel** — auto-parsed from `\section`, `\subsection`, etc.
- **Toolbar shortcuts** — insert sections, lists, figures, equations, bold, italic
- **Download** compiled PDF, raw `.tex`, or full project `.zip`
- **Error display** — compile errors shown in console with file + line

---

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+S` / `Cmd+S` | Save file |
| `Ctrl+Enter` / `Cmd+Enter` | Compile |
| `Tab` | Insert 2 spaces |
| `Esc` | Close modals |

---

## Project Structure

```
latex-editor-full/
├── package.json
├── .env.example
├── backend/
│   ├── server.js               ← Express server + WebSocket + static serving
│   ├── routes/
│   │   ├── compile.js          ← POST /api/compile/:id — trigger pdflatex
│   │   ├── files.js            ← CRUD for .tex / image files
│   │   ├── projects.js         ← Project management
│   │   └── export.js           ← PDF / ZIP / .tex download
│   ├── services/
│   │   ├── compilerService.js  ← Runs pdflatex, parses errors
│   │   ├── projectService.js   ← Disk-based project storage
│   │   └── wsService.js        ← WebSocket broadcast
│   ├── projects/               ← Created at runtime (project files)
│   └── temp/                   ← Created at runtime (compile sandbox)
└── frontend/
    └── public/
        └── index.html          ← Full editor UI (served by Express)
```

---

## API Reference

```
GET    /api/projects              list projects
POST   /api/projects              create project
PATCH  /api/projects/:id          rename / update project
DELETE /api/projects/:id          delete project

GET    /api/files/:id             list project files
GET    /api/files/:id/:name       read file
PUT    /api/files/:id/:name       save file  { content }
DELETE /api/files/:id/:name       delete file
POST   /api/files/:id/upload      upload files (multipart)
POST   /api/files/:id/rename      rename file  { from, to }

POST   /api/compile/:id           trigger compile
GET    /api/compile/:id/status    compile status
GET    /api/compile/:id/log       raw pdflatex log

GET    /api/export/:id/pdf        download PDF
GET    /api/export/:id/zip        download project ZIP
GET    /api/export/:id/tex        download main .tex

WS     ws://localhost:3001/ws     real-time compile logs
```

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3001` | Server port |
| `LATEX_BIN` | `pdflatex` | LaTeX binary |
| `PROJECTS_DIR` | `./backend/projects` | Project storage |
| `TEMP_DIR` | `./backend/temp` | Compile sandbox |
| `COMPILE_TIMEOUT` | `60` | Seconds before killing pdflatex |
| `MAX_UPLOAD_MB` | `20` | Max upload size |

---

## Notes

- Projects are stored as plain files on disk — easy to backup
- The PDF preview uses an `<iframe>` pointing at `/static/projects/:id/output.pdf`
- WebSocket auto-reconnects if the connection drops
- pdflatex is run in an isolated temp directory per compilation run
