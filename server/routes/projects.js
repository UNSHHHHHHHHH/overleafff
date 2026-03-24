const router = require('express').Router();
const { createProject, listProjects, getProject, updateProject, deleteProject } = require('../services/projectService');

router.get('/',    async (_req, res, next) => { try { res.json({ projects: await listProjects() }); } catch(e){next(e);} });
router.post('/',   async (req, res, next)  => { try { res.status(201).json({ project: await createProject(req.body) }); } catch(e){next(e);} });
router.get('/:id', async (req, res, next)  => { try { res.json({ project: await getProject(req.params.id) }); } catch { res.status(404).json({ error: 'Not found' }); } });
router.patch('/:id', async (req, res, next) => {
  try {
    const patch = Object.fromEntries(Object.entries(req.body).filter(([k]) => ['name','mainFile','compiler'].includes(k)));
    res.json({ project: await updateProject(req.params.id, patch) });
  } catch(e){next(e);}
});
router.delete('/:id', async (req, res, next) => { try { await deleteProject(req.params.id); res.json({ success: true }); } catch(e){next(e);} });

module.exports = router;
