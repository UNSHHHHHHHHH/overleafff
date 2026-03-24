/**
 * backend/services/projectService.js
 */

const path = require('path');
const fs   = require('fs-extra');
const { v4: uuid } = require('uuid');

const PROJECTS_DIR = path.resolve(process.env.PROJECTS_DIR || './projects');

const projectPath = id => path.join(PROJECTS_DIR, id);
const metaPath    = id => path.join(projectPath(id), 'meta.json');
const readMeta    = id => fs.readJson(metaPath(id));
const writeMeta   = (id, m) => fs.writeJson(metaPath(id), m, { spaces: 2 });

async function createProject({ name = 'Untitled Project', mainFile = 'main.tex' } = {}) {
  const projectId = uuid();
  const dir = projectPath(projectId);
  await fs.ensureDir(dir);
  const meta = { projectId, name, mainFile, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), compiler: 'pdflatex' };
  await writeMeta(projectId, meta);
  const tex = `\\documentclass{article}\n\\usepackage{graphicx}\n\n\\title{${name}}\n\\author{Author}\n\\date{\\today}\n\n\\begin{document}\n\n\\maketitle\n\n\\section{Introduction}\n\n\\end{document}\n`;
  await fs.writeFile(path.join(dir, mainFile), tex, 'utf8');
  return meta;
}

async function listProjects() {
  await fs.ensureDir(PROJECTS_DIR);
  const entries = await fs.readdir(PROJECTS_DIR);
  const metas = await Promise.all(entries.map(id => readMeta(id).catch(() => null)));
  return metas.filter(Boolean).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

const getProject    = id => readMeta(id);
const getProjectDir = id => projectPath(id);

async function updateProject(id, patch) {
  const meta = await readMeta(id);
  const updated = { ...meta, ...patch, updatedAt: new Date().toISOString() };
  await writeMeta(id, updated);
  return updated;
}

const deleteProject = id => fs.remove(projectPath(id));

async function listProjectFiles(id) {
  const dir = projectPath(id);
  const entries = await fs.readdir(dir);
  return Promise.all(
    entries.filter(f => f !== 'meta.json').map(async name => {
      const stat = await fs.stat(path.join(dir, name));
      return { name, size: stat.size, modifiedAt: stat.mtime.toISOString(), isText: /\.(tex|bib|cls|sty|txt|md)$/.test(name) };
    })
  );
}

module.exports = { createProject, listProjects, getProject, updateProject, deleteProject, getProjectDir, listProjectFiles };
