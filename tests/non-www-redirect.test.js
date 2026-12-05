const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { app } = require('../server');
const { CANONICAL_HOST, CANONICAL_SITE_URL, NON_WWW_HOST } = require('../utils/site-config');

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
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8')
          });
        });
      }
    );
    req.on('error', reject);
    if (method === 'POST') {
      req.write('{}');
    }
    req.end();
  });
}

test('non-www redirect middleware behind Express & Railway proxy', async (t) => {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));

  await t.test('non-www Host redirects 301 to https://www and preserves path and query', async () => {
    const res = await requestApp(server, {
      path: '/pages/panoramas.html?utm_source=pinterest&sort=featured',
      headers: { Host: NON_WWW_HOST }
    });
    assert.equal(res.status, 301);
    assert.equal(
      res.headers.location,
      `${CANONICAL_SITE_URL}/pages/panoramas.html?utm_source=pinterest&sort=featured`
    );
  });

  await t.test('non-www X-Forwarded-Host behind Railway proxy redirects 301 with path and query', async () => {
    const res = await requestApp(server, {
      path: '/prints/hidden-honu-hawaii-green-sea-turtle-underwater.html?ref=ig',
      headers: {
        Host: 'internal-container:8080',
        'X-Forwarded-Host': `${NON_WWW_HOST.toUpperCase()}:443`,
        'X-Forwarded-Proto': 'https'
      }
    });
    assert.equal(res.status, 301);
    assert.equal(
      res.headers.location,
      `${CANONICAL_SITE_URL}/prints/hidden-honu-hawaii-green-sea-turtle-underwater.html?ref=ig`
    );
  });

  await t.test('www host is not redirected', async () => {
    const res = await requestApp(server, {
      path: '/?utm_medium=social',
      headers: { Host: CANONICAL_HOST }
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.location, undefined);
  });

  await t.test('Railway preview/production subdomain is not redirected', async () => {
    const res = await requestApp(server, {
      path: '/pages/landscapes.html',
      headers: {
        Host: 'gliciouspics-preview.up.railway.app',
        'X-Forwarded-Host': 'gliciouspics-preview.up.railway.app'
      }
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.location, undefined);
  });

  await t.test('localhost and other hosts are not redirected', async () => {
    const res = await requestApp(server, {
      path: '/',
      headers: { Host: 'localhost:8080' }
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.location, undefined);
  });

  await t.test('Stripe webhook path on non-www host is never redirected', async () => {
    const res = await requestApp(server, {
      method: 'POST',
      path: '/api/webhooks/stripe',
      headers: {
        Host: NON_WWW_HOST,
        'X-Forwarded-Host': NON_WWW_HOST,
        'Content-Type': 'application/json'
      }
    });
    assert.notEqual(res.status, 301);
    assert.notEqual(res.status, 302);
    assert.equal(res.headers.location, undefined);
  });
});
