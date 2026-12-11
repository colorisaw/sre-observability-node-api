import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.PORT = process.env.PORT || '3100';
process.env.NODE_ENV = 'test';
process.env.DB_HOST = process.env.DB_HOST || '127.0.0.1';
process.env.DB_PORT = process.env.DB_PORT || '5432';
process.env.DB_NAME = process.env.DB_NAME || 'sre_tasks';
process.env.DB_USER = process.env.DB_USER || 'postgres';
process.env.DB_PASSWORD = process.env.DB_PASSWORD || 'postgres';

const { default: app } = await import('../src/app.js');
const { pool } = await import('../src/db/pool.js');

describe('Health and Readiness endpoints', () => {
  let server;
  let baseUrl;

  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const address = server.address();
        baseUrl = `http://127.0.0.1:${address.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await pool.end();
  });

  it('GET /health returns 200 UP and propagates X-Request-Id', async () => {
    const res = await fetch(`${baseUrl}/health`, {
      headers: { 'X-Request-Id': 'contract-health-001' },
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-request-id'), 'contract-health-001');

    const body = await res.json();
    assert.equal(body.status, 'UP');
    assert.equal(body.request_id, 'contract-health-001');
    assert.ok(body.timestamp);
  });

  it('GET /ready reflects database reachability (200 READY or 503 NOT_READY)', async () => {
    const res = await fetch(`${baseUrl}/ready`);
    const body = await res.json();

    assert.ok(body.request_id);
    assert.ok(body.timestamp);

    if (res.status === 200) {
      assert.equal(body.status, 'READY');
      assert.equal(body.checks?.database?.status, 'UP');
      assert.equal(typeof body.checks?.database?.latency_ms, 'number');
    } else {
      assert.equal(res.status, 503);
      assert.equal(body.status, 'NOT_READY');
      assert.equal(body.checks?.database?.status, 'DOWN');
    }
  });
});