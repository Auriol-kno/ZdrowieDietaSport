'use strict';
// Odseparowany serwer uruchamiany wyłącznie na komputerze testowym.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID, randomBytes } = require('node:crypto');
const { Journal, profiles } = require('./store');
const { staticFile } = require('../demo-static');
const journal = new Journal(
  process.argv[2] === '--ios-probe'
    ? ':memory:'
    : process.argv[2] || ':memory:',
);
const sessions = new Map();
const accounts = new Map();
const invites = new Map();
for (const [email, profile] of [
  ['parent', profiles[0]],
  ['child', profiles[1]],
]) {
  const password = randomBytes(12).toString('hex');
  accounts.set(email + '@example.invalid', { profile, password });
  console.log(email + '@example.invalid', password);
}
const port = Number(process.env.PORT || 8765);
const origin = 'http://127.0.0.1:' + port;
const iosProbe = process.argv[2] === '--ios-probe';
const root = path.resolve(__dirname, '../../.vitaup-web');
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
};
http
  .createServer(async (req, res) => {
    try {
      if (req.headers.host !== '127.0.0.1:' + port) throw Error('Invalid host');
      const pathname = new URL(req.url, origin).pathname;
      res.setHeader('Cache-Control', 'no-store');
      if (iosProbe && pathname === '/ios-probe.js') {
        res.setHeader('Content-Type', 'text/javascript');
        return res.end(
          fs.readFileSync(path.join(__dirname, 'ios-probe.js'), 'utf8'),
        );
      }
      if (!pathname.startsWith('/local/')) {
        if (req.method !== 'GET') throw Error('Unsupported request');
        const file =
          pathname === '/local-client.js'
            ? path.join(__dirname, 'client.js')
            : staticFile(pathname, root);
        if (!file || !fs.existsSync(file)) {
          res.writeHead(404).end();
          return;
        }
        res.setHeader(
          'Content-Type',
          types[path.extname(file)] || 'application/octet-stream',
        );
        if (pathname === '/config.js')
          return res.end('window.ZDS_CONFIG={VITAUP:true};');
        if (pathname === '/sw.js') return res.writeHead(404).end();
        if (pathname === '/') {
          if (iosProbe && !req.headers.cookie) {
            const id = randomUUID();
            sessions.set(id, {
              id: profiles[1].id,
              role: 'dziecko',
              panel: false,
            });
            res.setHeader(
              'Set-Cookie',
              'vu=' + id + '; HttpOnly; SameSite=Strict; Path=/',
            );
          }
          return res.end(
            fs
              .readFileSync(file, 'utf8')
              .replace(
                '<script src="app.js">',
                '<script src="local-client.js"></script><script src="app.js">',
              )
              .replace(
                '</body>',
                (iosProbe ? '<script src="ios-probe.js"></script>' : '') +
                  '</body>',
              ),
          );
        }
        return fs.createReadStream(file).pipe(res);
      }
      if (
        req.method !== 'POST' ||
        req.headers.origin !== origin ||
        req.headers['content-type'] !== 'application/json'
      )
        throw Error('Invalid request');
      const chunks = [];
      let size = 0;
      for await (const part of req) {
        size += part.length;
        if (size > 8 * 1024 * 1024) throw Error('File too large');
        chunks.push(part);
      }
      const data = JSON.parse(Buffer.concat(chunks).toString());
      const endpoint = pathname.slice(7);
      const token = (req.headers.cookie || '').match(
        /(?:^|; )vu=([a-f0-9-]+)/,
      )?.[1];
      let actor = sessions.get(token),
        result = true;
      if (endpoint === 'pair' || endpoint === 'login') {
        let profile;
        if (endpoint === 'pair') {
          const invite = invites.get(data.code);
          if (!invite || Date.now() > invite.expires)
            throw Error('Invalid code');
          invites.delete(data.code);
          profile = profiles[1];
        } else {
          const account = accounts.get(data.email);
          if (!account || data.password !== account.password)
            throw Error('Invalid login');
          profile = account.profile;
        }
        sessions.delete(token);
        const id = randomUUID();
        actor = {
          id: profile.id,
          role: profile.role,
          panel: false,
          paired: endpoint === 'pair',
        };
        sessions.set(id, actor);
        res.setHeader(
          'Set-Cookie',
          'vu=' + id + '; HttpOnly; SameSite=Strict; Path=/',
        );
      } else if (endpoint === 'session') result = Boolean(actor);
      else {
        if (!actor) throw Error('Sign in');
        switch (endpoint) {
          case 'probe':
            if (!iosProbe) throw Error('Unknown action');
            if (
              data.passed &&
              journal.snapshot(actor).days[data.day]?.meals?.sniadanie
                ?.items?.[0]?.name === 'Simulator meal'
            )
              console.log('IOS_PROBE_PASS');
            else
              console.log(
                'IOS_PROBE_FAIL',
                String(data.error || 'invalid journal').slice(0, 200),
              );
            break;
          case 'issue':
            if (
              !actor.panel ||
              actor.role !== 'rodzic' ||
              data.member !== profiles[1].id
            )
              throw Error('Parent required');
            {
              const code = randomBytes(16).toString('hex');
              invites.set(code, { expires: Date.now() + 900000 });
              result = { code };
            }
            break;
          case 'revoke':
            if (
              !actor.panel ||
              actor.role !== 'rodzic' ||
              data.member !== profiles[1].id
            )
              throw Error('Parent required');
            invites.clear();
            for (const [id, s] of sessions) if (s.paired) sessions.delete(id);
            break;
          case 'logout':
            sessions.delete(token);
            break;
          case 'view':
            if (data.panel === true && actor.role !== 'rodzic')
              throw Error('Parent required');
            actor.panel = data.panel === true && actor.role === 'rodzic';
            result = journal.snapshot(actor);
            break;
          case 'edit':
            journal.edit(actor, data);
            break;
          case 'archive':
            result = journal.archive(actor);
            break;
          case 'copies':
            result = journal.copies(actor);
            break;
          case 'copy':
            result = journal.copy(actor, data.id);
            break;
          case 'backup':
            result = journal.backup(actor);
            break;
          case 'preview':
            result = journal.preview(actor, data.file);
            break;
          case 'restore':
            journal.restore(actor, data.file, data.preview);
            break;
          case 'undo':
            journal.undo(actor, data.revision);
            break;
          default:
            throw Error('Unknown action');
        }
      }
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(result));
    } catch (e) {
      res
        .writeHead(400, { 'Content-Type': 'application/json' })
        .end(JSON.stringify({ error: e.message }));
    }
  })
  .listen(port, '127.0.0.1', () => console.log(origin));
