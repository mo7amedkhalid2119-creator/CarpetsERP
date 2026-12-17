'use strict';
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { exec } = require('child_process');

const appName = 'CarpetsMattressesERP';
const dataRoot = process.env.APPDATA ? path.join(process.env.APPDATA, appName) : path.join(os.homedir(), '.local', 'share', appName);
fs.mkdirSync(dataRoot, { recursive: true });
const dbFile = path.join(dataRoot, 'data.json');
const pageFile = path.join(__dirname, 'index.html');
const updatedPageFile = path.join(dataRoot, 'updates', 'index.html');
const PORT = Number(process.env.PORT) || 3000;
const HOST = '127.0.0.1';
const UPDATE_URL = 'https://raw.githubusercontent.com/mo7amedkhalid2119-creator/CarpetsERP/main/index.html';
let page = fs.existsSync(updatedPageFile) ? fs.readFileSync(updatedPageFile) : fs.readFileSync(pageFile);
const url = `http://${HOST}:${PORT}`;

function send(res, status, type, body) {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(body);
}
function backupBeforeWrite() {
  if (!fs.existsSync(dbFile)) return;
  const stamp = new Date().toISOString().slice(0, 10);
  const backup = path.join(dataRoot, `backup-${stamp}.json`);
  if (!fs.existsSync(backup)) fs.copyFileSync(dbFile, backup);
}
function checkForUiUpdate() {
  return new Promise(resolve => {
    const req = https.get(UPDATE_URL, { headers: { 'User-Agent': 'CarpetsERP-Updater', 'Cache-Control': 'no-cache' } }, response => {
      if (response.statusCode !== 200) { response.resume(); return resolve(false); }
      const chunks = []; let size = 0;
      response.on('data', chunk => {
        size += chunk.length;
        if (size > 2 * 1024 * 1024) req.destroy(new Error('Update too large'));
        else chunks.push(chunk);
      });
      response.on('end', () => {
        try {
          const candidate = Buffer.concat(chunks), html = candidate.toString('utf8');
          if (!html.includes('<!doctype html>') || !html.includes('نظام إدارة السجاد والمراتب') || !html.includes('<script>')) return resolve(false);
          const oldHash = crypto.createHash('sha256').update(page).digest('hex');
          const newHash = crypto.createHash('sha256').update(candidate).digest('hex');
          if (oldHash === newHash) return resolve(false);
          fs.mkdirSync(path.dirname(updatedPageFile), { recursive: true });
          const temp = updatedPageFile + '.tmp';
          fs.writeFileSync(temp, candidate);
          fs.renameSync(temp, updatedPageFile);
          page = candidate;
          console.log('تم تنزيل تحديث واجهة CarpetsERP من GitHub.');
          resolve(true);
        } catch (_) { resolve(false); }
      });
      response.on('error', () => resolve(false));
    });
    req.setTimeout(8000, () => req.destroy(new Error('Update timeout')));
    req.on('error', () => resolve(false));
  });
}

const server = http.createServer((req, res) => {
  if (req.url === '/api/data' && req.method === 'GET')
    return send(res, 200, 'application/json; charset=utf-8', fs.existsSync(dbFile) ? fs.readFileSync(dbFile) : 'null');
  if (req.url === '/api/data' && req.method === 'PUT') {
    let body = '';
    req.on('data', chunk => { body += chunk; if (body.length > 20 * 1024 * 1024) req.destroy(); });
    req.on('end', () => {
      try {
        const parsed = JSON.parse(body);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('invalid data');
        backupBeforeWrite();
        const temp = dbFile + '.tmp';
        fs.writeFileSync(temp, JSON.stringify(parsed), 'utf8');
        fs.renameSync(temp, dbFile);
        send(res, 200, 'application/json; charset=utf-8', JSON.stringify({ ok: true }));
      } catch (_) {
        send(res, 400, 'application/json; charset=utf-8', JSON.stringify({ ok: false, error: 'تعذر حفظ البيانات' }));
      }
    });
    return;
  }
  if (req.url === '/api/ui-version' && req.method === 'GET') return send(res, 200, 'application/json; charset=utf-8', JSON.stringify({ version: crypto.createHash('sha256').update(page).digest('hex') }));
  if (req.url === '/health') return send(res, 200, 'text/plain; charset=utf-8', 'ok');
  if (req.method !== 'GET' || (req.url !== '/' && req.url !== '/index.html')) return send(res, 404, 'text/plain; charset=utf-8', 'Not found');
  return send(res, 200, 'text/html; charset=utf-8', page);
});
server.on('error', err => {
  if (err.code === 'EADDRINUSE') {
    console.log('البرنامج يعمل بالفعل على ' + url);
    if (process.platform === 'win32' && process.env.ERP_ELECTRON !== '1') exec(`start "" "${url}"`);
    return;
  }
  console.error(err);
  process.exitCode = 1;
});
server.listen(PORT, HOST, () => {
  console.log('نظام إدارة السجاد والمراتب يعمل على ' + url);
  console.log('مكان حفظ البيانات: ' + dbFile);
  checkForUiUpdate();
  const updateTimer = setInterval(checkForUiUpdate, 5 * 60 * 1000);
  updateTimer.unref();
  if (!process.argv.includes('--no-open') && process.platform === 'win32' && process.env.ERP_ELECTRON !== '1') exec(`start "" "${url}"`);
});
module.exports = server;
