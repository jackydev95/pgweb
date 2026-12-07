'use strict';

const net = require('net');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const { seedSampleDatabases } = require('./seed-sample-dbs');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const PORT = Number(process.env.POSTGRES_PORT || 5432);
const PG_USER = process.env.POSTGRES_USER || 'postgres';
const PG_DB = process.env.POSTGRES_DB || 'postgres';

function isPortOpen(host, port, timeoutMs = 400) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const finish = (open) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
    socket.connect(port, host);
  });
}

function isDockerRunning() {
  const res = spawnSync('docker', ['info'], {
    cwd: ROOT_DIR,
    stdio: 'ignore',
    timeout: 5000,
  });
  return res.status === 0;
}

function isContainerReady() {
  const res = spawnSync(
    'docker',
    ['compose', 'exec', '-T', 'postgres', 'pg_isready', '-U', PG_USER, '-d', PG_DB, '-h', '127.0.0.1'],
    { cwd: ROOT_DIR, stdio: 'ignore', timeout: 4000 }
  );
  return res.status === 0;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  if (process.env.SKIP_POSTGRES_DOCKER === '1') {
    console.log('[postgres] SKIP_POSTGRES_DOCKER=1 set — skipping Docker PostgreSQL startup.');
    return;
  }

  if (await isPortOpen('127.0.0.1', PORT)) {
    console.log(`[postgres] PostgreSQL is already listening on localhost:${PORT}.`);
    try {
      seedSampleDatabases({ quiet: false });
    } catch (err) {
      console.warn(`[postgres] Sample DB seeding skipped: ${err.message}`);
    }
    return;
  }

  if (!isDockerRunning()) {
    console.warn(
      `[postgres] Docker daemon is not running; skipping auto-start on localhost:${PORT}. Start Docker Desktop or run "pnpm run db:up" later.`
    );
    return;
  }

  console.log(`[postgres] Starting PostgreSQL container via docker compose (localhost:${PORT})...`);
  try {
    execFileSync('docker', ['compose', 'up', '-d', 'postgres'], {
      cwd: ROOT_DIR,
      stdio: 'inherit',
      env: process.env,
    });
  } catch (err) {
    console.warn(`[postgres] Unable to start Docker PostgreSQL: ${err.message}`);
    return;
  }

  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    if ((await isPortOpen('127.0.0.1', PORT)) && isContainerReady()) {
      console.log(`[postgres] PostgreSQL is ready on localhost:${PORT} (user=${PG_USER}, db=${PG_DB}).`);
      try {
        seedSampleDatabases({ quiet: false });
      } catch (err) {
        console.warn(`[postgres] Sample DB seeding skipped: ${err.message}`);
      }
      return;
    }
    await sleep(500);
  }

  console.warn(`[postgres] Container started, still waiting for readiness on localhost:${PORT}. Continuing app startup...`);
}

main().catch((err) => {
  console.warn('[postgres] Auto-start check error:', err.message);
});
