const router = require('express').Router();
const path   = require('path');
const fs     = require('fs-extra');
const multer = require('multer');
const { getProjectDir, listProjectFiles, updateProject } = require('../services/projectService');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: (parseInt(process.env.MAX_UPLOAD_MB) || 20) * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (/\.(tex|bib|cls|sty|txt|md|png|jpg|jpeg|gif|pdf|eps|svg)$/i.test(file.originalname)) cb(null, true);
    else cb(new Error(`File type not allowed: ${file.originalname}`));
  },
});

function safePath(dir, filename) {
  const resolved = path.resolve(dir, filename);
  if (!resolved.startsWith(path.resolve(dir))) throw Object.assign(new Error('Invalid path'), { status: 400 });
  return resolved;
}

router.get('/:projectId', async (req, res, next) => {
  try { res.json({ files: await listProjectFiles(req.params.projectId) }); }
  catch (err) { next(err); }
});

router.get('/:projectId/:filename', async (req, res, next) => {
  try {
    const dir = getProjectDir(req.params.projectId);
    const fp  = safePath(dir, req.params.filename);
    if (!(await fs.pathExists(fp))) return res.status(404).json({ error: 'File not found' });
    const isText = /\.(tex|bib|cls|sty|txt|md)$/i.test(req.params.filename);
    if (isText) {
      res.json({ filename: req.params.filename, content: await fs.readFile(fp, 'utf8') });
    } else {
      fs.createReadStream(fp).pipe(res);
    }
  } catch (err) { next(err); }
});

router.put('/:projectId/:filename', async (req, res, next) => {
  try {
    const { content } = req.body;
    if (content === undefined) return res.status(400).json({ error: 'content required' });
    const dir = getProjectDir(req.params.projectId);
    const fp  = safePath(dir, req.params.filename);
    await fs.ensureDir(path.dirname(fp));
    await fs.writeFile(fp, content, 'utf8');
    await updateProject(req.params.projectId, {});
    res.json({ success: true, filename: req.params.filename, savedAt: new Date().toISOString() });
  } catch (err) { next(err); }
});

router.delete('/:projectId/:filename', async (req, res, next) => {
  try {
    const fp = safePath(getProjectDir(req.params.projectId), req.params.filename);
    if (!(await fs.pathExists(fp))) return res.status(404).json({ error: 'File not found' });
    await fs.remove(fp);
    res.json({ success: true });
  } catch (err) { next(err); }
});

router.post('/:projectId/upload', upload.array('files', 20), async (req, res, next) => {
  try {
    const dir = getProjectDir(req.params.projectId);
    const saved = [];
    for (const file of req.files) {
      await fs.writeFile(safePath(dir, file.originalname), file.buffer);
      saved.push({ filename: file.originalname, size: file.size });
    }
    res.json({ success: true, uploaded: saved });
  } catch (err) { next(err); }
});

router.post('/:projectId/rename', async (req, res, next) => {
  try {
    const { from, to } = req.body;
    if (!from || !to) return res.status(400).json({ error: 'from and to required' });
    const dir  = getProjectDir(req.params.projectId);
    const src  = safePath(dir, from);
    const dest = safePath(dir, to);
    if (!(await fs.pathExists(src))) return res.status(404).json({ error: 'Source not found' });
    if (await fs.pathExists(dest)) return res.status(409).json({ error: 'Destination exists' });
    await fs.move(src, dest);
    res.json({ success: true, from, to });
  } catch (err) { next(err); }
});

module.exports = router;
