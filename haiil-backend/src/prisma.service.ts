import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { Client } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
// Use direct CJS require so mutating .lookup updates the shared Node `dns` module used by `pg`
// eslint-disable-next-line @typescript-eslint/no-require-imports
const rawDns = require('dns');

let dnsPinPromise: Promise<void> | null = null;

function pinHealthyNeonHostOnce(hostname: string, connStr: string): Promise<void> {
  if (dnsPinPromise) return dnsPinPromise;
  dnsPinPromise = (async () => {
    try {
      const addrs: any[] = (await rawDns.promises.lookup(hostname, { all: true })).filter((a: any) => a.family === 4);
      if (addrs.length <= 1) return;
      const nonFlaky = addrs.filter((a) => !String(a.address).startsWith('44.211.114.'));
      const poolCandidates = nonFlaky.length > 0 ? nonFlaky : addrs;
      const u = new URL(connStr);
      const healthyIp = await Promise.any(
        poolCandidates.map(
          (a) =>
            new Promise<string>(async (resolve, reject) => {
              const c = new Client({
                host: a.address,
                port: Number(u.port || 5432),
                user: decodeURIComponent(u.username),
                password: decodeURIComponent(u.password),
                database: u.pathname.replace(/^\//, ''),
                ssl:
                  process.env.DATABASE_SSL_INSECURE === 'true'
                    ? { rejectUnauthorized: false, servername: hostname }
                    : { rejectUnauthorized: true, servername: hostname },
                connectionTimeoutMillis: 6000,
                query_timeout: 6000,
              });
              try {
                await c.connect();
                await c.query('SELECT 1');
                await c.end().catch(() => {});
                resolve(a.address);
              } catch (e) {
                await c.end().catch(() => {});
                reject(e);
              }
            }),
        ),
      ).catch(() => poolCandidates[0].address);

      const origLookup = rawDns.lookup.bind(rawDns);
      rawDns.lookup = (host: string, opts: any, cb: any) => {
        if (typeof opts === 'function') { cb = opts; opts = {}; }
        if (host === hostname) {
          if (opts && opts.all) return cb(null, [{ address: healthyIp, family: 4 }]);
          return cb(null, healthyIp, 4);
        }
        return origLookup(host, opts, cb);
      };
      console.log(`[PrismaPool] Pinned ${hostname} -> ${healthyIp}`);
    } catch (err: any) {
      console.warn(`[PrismaPool] DNS pin skipped: ${err?.message || err}`);
    }
  })();
  return dnsPinPromise;
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly pool: Pool;
  private dbHost = '';

  constructor() {
    let connStr = process.env.DATABASE_URL!;
    let parsedHost = '';
    try {
      const u = new URL(connStr);
      parsedHost = u.hostname;
      u.searchParams.delete('channel_binding');
      u.searchParams.set('uselibpqcompat', 'true');
      connStr = u.toString();
    } catch {}
    const pool = new Pool({
      connectionString: connStr,
      ssl:
        process.env.DATABASE_SSL_INSECURE === 'true'
          ? { rejectUnauthorized: false }
          : { rejectUnauthorized: true },
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 30000,
      query_timeout: 45000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 3000,
    });
    pool.on('error', (err) => {
      console.warn('[PrismaPool] idle client error:', err?.message || err);
    });
    const adapter = new PrismaPg(pool);
    super({ adapter, log: ['error'] });
    this.pool = pool;
    this.dbHost = parsedHost;
  }

  async onModuleInit() {
    if (this.dbHost && !['localhost', '127.0.0.1'].includes(this.dbHost)) {
      await pinHealthyNeonHostOnce(this.dbHost, process.env.DATABASE_URL!);
    }
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
    await this.pool.end();
  }
}
