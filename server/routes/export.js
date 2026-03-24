const router   = require('express').Router();
const path     = require('path');
const fs       = require('fs-extra');
const archiver = require('archiver');
const { getProject, getProjectDir } = require('../services/projectService');

router.get('/:id/pdf', async (req, res, next) => {
  try {
    const project = await getProject(req.params.id).catch(() => null);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    const pdfPath = path.join(getProjectDir(req.params.id), 'output.pdf');
    if (!(await fs.pathExists(pdfPath))) return res.status(404).json({ error: 'No PDF. Compile first.' });
    const safeName = project.name.replace(/[^a-z0-9_\-]/gi, '_');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}.pdf"`);
    res.setHeader('Content-Type', 'application/pdf');
    fs.createReadStream(pdfPath).pipe(res);
  } catch(e){next(e);}
});

router.get('/:id/zip', async (req, res, next) => {
  try {
    const project = await getProject(req.params.id).catch(() => null);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    const dir      = getProjectDir(req.params.id);
    const safeName = project.name.replace(/[^a-z0-9_\-]/gi, '_');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}.zip"`);
    res.setHeader('Content-Type', 'application/zip');
    const archive = archiver('zip', { zlib: { level: 9 } });
    archive.on('error', next);
    archive.pipe(res);
    const entries = await fs.readdir(dir);
    for (const name of entries) {
      if (name === 'meta.json') continue;
      const fp = path.join(dir, name);
      if ((await fs.stat(fp)).isFile()) archive.file(fp, { name });
    }
    await archive.finalize();
  } catch(e){next(e);}
});

router.get('/:id/tex', async (req, res, next) => {
  try {
    const project = await getProject(req.params.id).catch(() => null);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    const texPath = path.join(getProjectDir(req.params.id), project.mainFile || 'main.tex');
    if (!(await fs.pathExists(texPath))) return res.status(404).json({ error: 'File not found' });
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${project.mainFile}"`);
    res.send(await fs.readFile(texPath, 'utf8'));
  } catch(e){next(e);}
});

module.exports = router;
