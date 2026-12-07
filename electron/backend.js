'use strict';

const fs = require('fs');
const http = require('http');
const net = require('net');
const path = require('path');
const { spawn } = require('child_process');
const { EventEmitter } = require('events');

const MAX_LOG_LINES = 200;

function getBinaryName() {
  return process.platform === 'win32' ? 'pgweb.exe' : 'pgweb';
}

/**
 * Resolve the path to the pgweb Go binary in both packaged and dev modes.
 */
function resolveBinaryPath(isPackaged) {
  const binaryName = getBinaryName();

  if (process.env.PGWEB_BINARY && fs.existsSync(process.env.PGWEB_BINARY)) {
    return process.env.PGWEB_BINARY;
  }

  if (isPackaged) {
    const packagedPath = path.join(process.resourcesPath, 'bin', binaryName);
    if (fs.existsSync(packagedPath)) {
      return packagedPath;
    }
    throw new Error(`Bundled pgweb binary not found at ${packagedPath}`);
  }

  const candidates = [
    path.join(__dirname, 'bin', binaryName),
    path.resolve(__dirname, '..', binaryName),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    `pgweb binary not found. Checked:\n  - ${candidates.join('\n  - ')}\nRun "pnpm run build:backend" first.`
  );
}

/**
 * Find an available TCP port bound to 127.0.0.1.
 */
function findFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      server.close((err) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(port);
      });
    });
  });
}

/**
 * Build child process environment, augmenting PATH on macOS/Linux so tools
 * like pg_dump work when launched from a packaged GUI bundle.
 */
function buildEnv() {
  const env = { ...process.env };

  if (process.platform !== 'win32') {
    const extraPaths = [
      '/opt/homebrew/bin',
      '/usr/local/bin',
      '/Applications/Postgres.app/Contents/Versions/latest/bin',
    ];
    const currentParts = (env.PATH || '').split(':').filter(Boolean);
    for (const extra of extraPaths) {
      if (!currentParts.includes(extra) && fs.existsSync(extra)) {
        currentParts.push(extra);
      }
    }
    env.PATH = currentParts.join(':');
  }

  return env;
}

/**
 * Poll GET /api/info until pgweb responds with HTTP 200 or times out.
 */
function waitForReady(port, childProcess, timeoutMs = 15000) {
  const startTime = Date.now();

  return new Promise((resolve, reject) => {
    let settled = false;

    const finish = (err) => {
      if (settled) return;
      settled = true;
      childProcess.removeListener('exit', onExit);
      childProcess.removeListener('error', onError);
      if (err) reject(err);
      else resolve();
    };

    const onExit = (code, signal) => {
      finish(
        new Error(
          `pgweb backend exited prematurely (code=${code}, signal=${signal})`
        )
      );
    };

    const onError = (err) => {
      finish(new Error(`Failed to spawn pgweb backend: ${err.message}`));
    };

    childProcess.once('exit', onExit);
    childProcess.once('error', onError);

    const probe = () => {
      if (settled) return;

      if (Date.now() - startTime > timeoutMs) {
        finish(new Error(`Timed out waiting for pgweb server on port ${port}`));
        return;
      }

      const req = http.get(
        {
          hostname: '127.0.0.1',
          port,
          path: '/api/info',
          timeout: 1000,
        },
        (res) => {
          res.resume();
          if (res.statusCode && res.statusCode >= 200 && res.statusCode < 500) {
            finish(null);
          } else {
            setTimeout(probe, 100);
          }
        }
      );

      req.on('error', () => {
        if (!settled) {
          setTimeout(probe, 100);
        }
      });

      req.on('timeout', () => {
        req.destroy();
        if (!settled) {
          setTimeout(probe, 100);
        }
      });
    };

    probe();
  });
}

class PgwebBackend extends EventEmitter {
  constructor({ isPackaged = false, extraArgs = [] } = {}) {
    super();
    this.isPackaged = isPackaged;
    this.extraArgs = extraArgs;
    this.process = null;
    this.port = null;
    this.url = null;
    this.logs = [];
    this.stopping = false;
  }

  appendLog(stream, chunk) {
    const lines = chunk.toString('utf8').split(/\r?\n/);
    for (const line of lines) {
      if (!line) continue;
      const entry = `[${new Date().toISOString()}] [${stream}] ${line}`;
      this.logs.push(entry);
      if (this.logs.length > MAX_LOG_LINES) {
        this.logs.shift();
      }
      this.emit('log', entry);
    }
  }

  getLogs() {
    return this.logs.join('\n');
  }

  async start() {
    if (this.process && !this.process.killed) {
      return this.url;
    }

    this.stopping = false;
    this.logs = [];

    const binaryPath = resolveBinaryPath(this.isPackaged);

    const configuredPort = Number(process.env.PGWEB_ELECTRON_PORT);
    this.port =
      Number.isInteger(configuredPort) && configuredPort > 0
        ? configuredPort
        : await findFreePort();

    const args = [
      '--bind=127.0.0.1',
      `--listen=${this.port}`,
      '--skip-open',
      ...this.extraArgs,
    ];

    this.appendLog('electron', `Starting ${binaryPath} ${args.join(' ')}`);

    const child = spawn(binaryPath, args, {
      env: buildEnv(),
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });

    this.process = child;

    child.stdout.on('data', (chunk) => this.appendLog('stdout', chunk));
    child.stderr.on('data', (chunk) => this.appendLog('stderr', chunk));

    child.on('exit', (code, signal) => {
      this.appendLog(
        'electron',
        `Backend exited (code=${code}, signal=${signal})`
      );
      const wasStopping = this.stopping;
      this.process = null;
      if (!wasStopping) {
        this.emit('unexpected-exit', { code, signal, logs: this.getLogs() });
      }
    });

    await waitForReady(this.port, child);
    this.url = `http://127.0.0.1:${this.port}`;
    this.appendLog('electron', `Backend ready at ${this.url}`);
    return this.url;
  }

  async stop() {
    const child = this.process;
    if (!child) return;

    this.stopping = true;

    await new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        clearTimeout(killTimer);
        this.process = null;
        resolve();
      };

      child.once('exit', done);

      try {
        child.kill('SIGTERM');
      } catch {
        done();
        return;
      }

      const killTimer = setTimeout(() => {
        if (!settled && child.exitCode === null) {
          try {
            child.kill('SIGKILL');
          } catch {
            // Process may already have exited.
          }
        }
        done();
      }, 3000);
    });
  }
}

module.exports = {
  PgwebBackend,
  resolveBinaryPath,
  findFreePort,
};
