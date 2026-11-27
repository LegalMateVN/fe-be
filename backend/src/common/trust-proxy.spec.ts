import express from 'express';
import request from 'supertest';
import { trustProxyHops } from './trust-proxy';

describe('trustProxyHops', () => {
  it.each([
    ['1', 1],
    ['2', 2],
  ])('trusts %s hop(s)', (value, expected) => {
    expect(trustProxyHops(value)).toBe(expected);
  });

  it.each([undefined, '', '0', '-1', '1.5', 'true', 'loopback'])(
    'trusts no proxy for %p',
    (value) => {
      expect(trustProxyHops(value)).toBeUndefined();
    },
  );
});

// What main.ts does with the value: behind one proxy, req.ip is the
// visitor the proxy saw, not the proxy itself.
describe('trust proxy on the Express app', () => {
  function appWith(hops: number | undefined) {
    const app = express();
    if (hops !== undefined) app.set('trust proxy', hops);
    app.get('/ip', (req, res) => {
      res.send(req.ip);
    });
    return app;
  }

  it('takes the visitor address the proxy forwarded', async () => {
    const response = await request(appWith(trustProxyHops('1')))
      .get('/ip')
      .set('X-Forwarded-For', '203.0.113.7');

    expect(response.text).toBe('203.0.113.7');
  });

  it('only trusts the hop the proxy added, not what the client sent', async () => {
    const response = await request(appWith(trustProxyHops('1')))
      .get('/ip')
      .set('X-Forwarded-For', '198.51.100.1, 203.0.113.7');

    expect(response.text).toBe('203.0.113.7');
  });

  it('ignores the header when no proxy is trusted', async () => {
    const response = await request(appWith(trustProxyHops(undefined)))
      .get('/ip')
      .set('X-Forwarded-For', '203.0.113.7');

    expect(response.text).not.toBe('203.0.113.7');
  });
});
