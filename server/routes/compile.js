const router = require('express').Router();
const path   = require('path');
const fs     = require('fs-extra');
const { compileLaTeX } = require('../services/compilerService');
const { getProject, getProjectDir, updateProject } = require('../services/projectService');

const compileStatus = new Map();

router.post('/:projectId', async (req, res) => {
  const { projectId } = req.params;
  let project;
  try { project = await getProject(projectId); }
  catch { return res.status(404).json({ error: 'Project not found' }); }

  const mainFile   = req.body.mainFile || project.mainFile || 'main.tex';
  const projectDir = getProjectDir(projectId);

  compileStatus.set(projectId, { status: 'compiling', startedAt: new Date().toISOString() });
  res.json({ status: 'compiling', projectId, mainFile });

  compileLaTeX({ projectId, mainFile, projectDir })
    .then(async result => {
      compileStatus.set(projectId, { status: result.success ? 'success' : 'error', pdfUrl: result.pdfUrl, errors: result.errors, warnings: result.warnings, finishedAt: new Date().toISOString() });
      await updateProject(projectId, { lastCompile: new Date().toISOString() });
    })
    .catch(err => compileStatus.set(projectId, { status: 'error', error: err.message, finishedAt: new Date().toISOString() }));
});

router.get('/:projectId/status', (req, res) => {
  const status = compileStatus.get(req.params.projectId);
  res.json(status || { status: 'idle', projectId: req.params.projectId });
});

router.get('/:projectId/log', async (req, res) => {
  try {
    const project = await getProject(req.params.projectId);
    const logFile = path.join(getProjectDir(req.params.projectId), (project.mainFile || 'main.tex').replace(/\.tex$/, '.log'));
    if (!(await fs.pathExists(logFile))) return res.status(404).json({ error: 'No log file. Compile first.' });
    res.type('text/plain').send(await fs.readFile(logFile, 'utf8'));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
