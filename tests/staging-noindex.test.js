const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { app } = require('../server');
const { CANONICAL_HOST, NON_WWW_HOST } = require('../utils/site-config');

function requestApp(server, { method = 'GET', path = '/', headers = {} }) {
  const { port } = server.address();
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        method,
        path,
        headers
      },
      (res) => {
        res.resume();
        res.on('end', () => {
          resolve({
            status: res.statusCode,
            headers: res.headers
          });
        });
      }
    );
    req.on('error', reject);
    if (method === 'POST') req.write('{}');
    req.end();
  });
}

test('X-Robots-Tag noindex header for non-production hosts only', async (t) => {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));

  await t.test('sends X-Robots-Tag: noindex on Railway preview host', async () => {
    const res = await requestApp(server, {
      path: '/',
      headers: {
        Host: 'gliciouspics-preview.up.railway.app',
        'X-Forwarded-Host': 'gliciouspics-preview.up.railway.app'
      }
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers['x-robots-tag'], 'noindex');
  });

  await t.test('sends X-Robots-Tag: noindex on localhost', async () => {
    const res = await requestApp(server, {
      path: '/pages/landscapes.html',
      headers: { Host: 'localhost:8080' }
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers['x-robots-tag'], 'noindex');
  });

  await t.test('never sends X-Robots-Tag on www.gliciouspics.com', async () => {
    const res = await requestApp(server, {
      path: '/',
      headers: {
        Host: CANONICAL_HOST,
        'X-Forwarded-Host': CANONICAL_HOST
      }
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers['x-robots-tag'], undefined);
  });

  await t.test('never sends X-Robots-Tag on gliciouspics.com (redirect or webhook)', async () => {
    const redirectRes = await requestApp(server, {
      path: '/',
      headers: { Host: NON_WWW_HOST }
    });
    assert.equal(redirectRes.status, 301);
    assert.equal(redirectRes.headers['x-robots-tag'], undefined);

    const webhookRes = await requestApp(server, {
      method: 'POST',
      path: '/api/webhooks/stripe',
      headers: {
        Host: NON_WWW_HOST,
        'Content-Type': 'application/json'
      }
    });
    assert.equal(webhookRes.headers['x-robots-tag'], undefined);
  });
});
