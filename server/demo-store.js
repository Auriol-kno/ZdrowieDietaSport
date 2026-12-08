'use strict';

const { readFile, writeFile, rename } = require('node:fs/promises');
const { randomUUID } = require('node:crypto');

const initial = () => ({ accounts: {}, sessions: {}, households: {}, invites: {}, limits: {} });
let localQueue = Promise.resolve();
const blobPath = 'demo-zds/v1.json';

async function localTransaction(path, run) {
  const operation = localQueue.then(async () => {
    let store;
    try { store = JSON.parse(await readFile(path, 'utf8')); }
    catch (e) { if (e.code !== 'ENOENT') throw e; store = initial(); }
    const result = await run(store);
    if (result.write) {
      const temp = path + '.' + randomUUID();
      await writeFile(temp, JSON.stringify(store), { mode: 0o600 });
      await rename(temp, path);
    }
    return result;
  });
  localQueue = operation.catch(() => {});
  return operation;
}

async function transaction(run) {
  const token = process.env.ZDS_DEMO_BLOB_READ_WRITE_TOKEN;
  if (!process.env.VERCEL && process.env.ZDS_DEMO_LOCAL_DB) {
    return localTransaction(process.env.ZDS_DEMO_LOCAL_DB, run);
  }
  if (!token) throw Object.assign(new Error('Magazyn danych demonstracyjnych jest niedostępny.'), { status: 503 });
  const { get, put } = require('@vercel/blob');
  for (let attempt = 0; attempt < 6; attempt++) {
    const current = await get(blobPath, { token, access: 'private', useCache: false });
    const data = current ? JSON.parse(await new Response(current.stream).text()) : initial();
    const result = await run(data);
    if (!result.write) return result;
    try {
      await put(blobPath, JSON.stringify(data), {
        token, access: 'private', contentType: 'application/json', addRandomSuffix: false,
        ...(current ? { allowOverwrite: true, ifMatch: current.blob.etag } : { allowOverwrite: false }),
      });
      return result;
    } catch (e) {
      if (!/precondition|already exists/i.test(e.message)) throw e;
      await new Promise((resolve) => setTimeout(resolve, 25 * (attempt + 1)));
    }
  }
  throw Object.assign(new Error('Dane właśnie się zmieniły. Spróbuj ponownie.'), { status: 409 });
}

module.exports = { transaction };
