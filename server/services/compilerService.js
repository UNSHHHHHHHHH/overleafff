/**
 * backend/services/compilerService.js
 * Runs pdflatex (twice for cross-refs), streams output via WS, parses errors.
 */

const { spawn } = require('child_process');
const path      = require('path');
const fs        = require('fs-extra');
const { v4: uuid } = require('uuid');
const { broadcast, broadcastDone } = require('./wsService');

const LATEX_BIN       = (process.env.LATEX_BIN && process.env.LATEX_BIN.includes(' ') && !process.env.LATEX_BIN.startsWith('"')) 
                          ? `"${process.env.LATEX_BIN}"` 
                          : (process.env.LATEX_BIN || 'pdflatex');
const TEMP_DIR        = process.env.TEMP_DIR         || './temp';
const COMPILE_TIMEOUT = (parseInt(process.env.COMPILE_TIMEOUT) || 120) * 1000;

async function compileLaTeX({ projectId, mainFile, projectDir }) {
  const runId  = uuid();
  const runDir = path.join(path.resolve(TEMP_DIR), runId);
  await fs.ensureDir(runDir);
  await fs.copy(projectDir, runDir, { overwrite: true });

  const texPath = path.join(runDir, mainFile);
  if (!(await fs.pathExists(texPath))) {
    throw new Error(`Entry file not found: ${mainFile}`);
  }

  broadcast(projectId, 'info', `▶ Compiling ${mainFile}…`);

  console.log(`[COMPILE] Starting compilation for project ${projectId}, mainFile: ${mainFile}`);
  let success = false;
  try {
    for (let pass = 1; pass <= 2; pass++) {
      broadcast(projectId, 'info', `── Pass ${pass}/2 ──`);
      console.log(`[COMPILE] Pass ${pass}/2 ...`);
      await runPdflatex({ projectId, runDir, mainFile });
    }
    success = true;
    console.log(`[COMPILE] Success!`);
  } catch (err) {
    console.error(`[COMPILE ERROR]`, err);
    broadcast(projectId, 'error', `✖ ${err.message}`);
  }

  let logContent = '';
  const logFile = path.join(runDir, mainFile.replace(/\.tex$/, '.log'));
  if (await fs.pathExists(logFile)) {
    logContent = await fs.readFile(logFile, 'utf8');
    broadcast(projectId, 'stdout', logContent.split('\n').slice(-80).join('\n'));
  }

  const { errors, warnings } = parseLog(logContent);
  let pdfUrl = null;
  const pdfSrc = path.join(runDir, mainFile.replace(/\.tex$/, '.pdf'));

  if (success && (await fs.pathExists(pdfSrc))) {
    const pdfDest = path.join(projectDir, 'output.pdf');
    await fs.copy(pdfSrc, pdfDest, { overwrite: true });
    pdfUrl = `/static/projects/${path.basename(projectDir)}/output.pdf?t=${Date.now()}`;
    broadcast(projectId, 'info', `✅ PDF ready`);
  } else {
    broadcast(projectId, 'error', '❌ No PDF produced.');
    errors.forEach(e => broadcast(projectId, 'stderr', `  Line ${e.line}: ${e.message}`));
    // Copy log file to project dir for debugging even on failure
    if (await fs.pathExists(logFile)) {
      const logDest = path.join(projectDir, path.basename(logFile));
      await fs.copy(logFile, logDest, { overwrite: true });
    }
  }

  broadcastDone(projectId, success, pdfUrl, errors);
  fs.remove(runDir).catch(() => {});

  return { success, pdfUrl, errors, warnings };
}

function runPdflatex({ projectId, runDir, mainFile }) {
  return new Promise((resolve, reject) => {
    const args = [
      '-interaction=nonstopmode',
      '-halt-on-error',
      '-file-line-error',
      '--miktex-disable-installer', // Prevents MiKTeX hanging on missing packages
      '-output-directory', runDir,
      mainFile,
    ];

    console.log(`[SPAWN] ${LATEX_BIN} ${args.join(' ')}`);
    const proc  = spawn(LATEX_BIN, args, { cwd: runDir, shell: true });
    let killed  = false;

    const timer = setTimeout(() => {
      killed = true;
      proc.kill('SIGKILL');
      reject(new Error(`Timed out after ${COMPILE_TIMEOUT / 1000}s`));
    }, COMPILE_TIMEOUT);

    proc.stdout.on('data', d => broadcast(projectId, 'stdout', d.toString()));
    proc.stderr.on('data', d => broadcast(projectId, 'stderr', d.toString()));

    proc.on('close', () => { clearTimeout(timer); if (!killed) resolve(); });
    proc.on('error', err => {
      clearTimeout(timer);
      if (err.code === 'ENOENT')
        reject(new Error(`'${LATEX_BIN}' not found. Install TeX Live: sudo apt install texlive-full`));
      else reject(err);
    });
  });
}

function parseLog(log) {
  const errors = [], warnings = [];
  const errorRe = /^(.+\.tex):(\d+):\s+(.+)$/gm;
  const warnRe  = /^(?:LaTeX|Package|Class)\s+\w*\s*Warning:\s+(.+)$/gm;
  let m;
  while ((m = errorRe.exec(log)) !== null)
    errors.push({ file: m[1], line: parseInt(m[2]), message: m[3].trim() });
  while ((m = warnRe.exec(log)) !== null)
    warnings.push({ message: m[1].trim() });
  return { errors, warnings };
}

module.exports = { compileLaTeX };
