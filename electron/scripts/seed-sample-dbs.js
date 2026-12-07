'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync, spawnSync } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const BLUEPRINTS_FILE = path.join(ROOT_DIR, 'static', 'js', 'db-blueprints.js');
const PG_USER = process.env.POSTGRES_USER || 'postgres';
const FORCE_SEED = process.argv.includes('--force-seed');

function loadBlueprints() {
  const src = fs.readFileSync(BLUEPRINTS_FILE, 'utf8');
  const sandbox = { window: {} };
  sandbox.window = sandbox;
  vm.runInNewContext(src, sandbox);
  if (!sandbox.DbBlueprints || !Array.isArray(sandbox.DbBlueprints.all)) {
    throw new Error('Failed to load DbBlueprints from ' + BLUEPRINTS_FILE);
  }
  return sandbox.DbBlueprints;
}

function isComposePostgresReady() {
  const res = spawnSync(
    'docker',
    ['compose', 'exec', '-T', 'postgres', 'pg_isready', '-U', PG_USER, '-h', '127.0.0.1'],
    { cwd: ROOT_DIR, stdio: 'ignore', timeout: 4000 }
  );
  return res.status === 0;
}

function listExistingDatabases() {
  const out = execFileSync(
    'docker',
    ['compose', 'exec', '-T', 'postgres', 'psql', '-U', PG_USER, '-d', 'postgres', '-t', '-A', '-c', 'SELECT datname FROM pg_database WHERE datistemplate = false;'],
    { cwd: ROOT_DIR, encoding: 'utf8', timeout: 8000 }
  );
  return new Set(
    out
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
  );
}

function psqlExec(database, sql) {
  execFileSync(
    'docker',
    ['compose', 'exec', '-T', 'postgres', 'psql', '-v', 'ON_ERROR_STOP=1', '-U', PG_USER, '-d', database],
    { cwd: ROOT_DIR, input: sql, stdio: ['pipe', 'pipe', 'pipe'], timeout: 15000 }
  );
}

function seedSampleDatabases(options = {}) {
  if (process.env.SKIP_SAMPLE_DBS === '1') {
    return { skipped: true, created: [], seeded: [] };
  }
  if (!isComposePostgresReady()) {
    if (!options.quiet) {
      console.warn('[seed-dbs] Docker PostgreSQL container is not ready; skipping sample DB provisioning.');
    }
    return { skipped: true, created: [], seeded: [] };
  }

  const bpApi = loadBlueprints();
  const existing = listExistingDatabases();
  const created = [];
  const seeded = [];

  for (const bp of bpApi.all) {
    const dbName = bp.defaultDbName;
    if (!dbName || !/^[a-zA-Z0-9_-]{1,63}$/.test(dbName)) continue;

    const alreadyExists = existing.has(dbName);
    if (!alreadyExists) {
      psqlExec('postgres', `CREATE DATABASE "${dbName}" ENCODING 'UTF8';\n`);
      created.push(dbName);
    }

    if (!alreadyExists || FORCE_SEED || options.forceSeed) {
      const fullSql = `BEGIN;\n${bpApi.getFullSql(bp.id, true)}\nCOMMIT;\n`;
      psqlExec(dbName, fullSql);
      seeded.push(dbName);
    }
  }

  if (!options.quiet) {
    if (created.length > 0) {
      console.log(`[seed-dbs] Provisioned ${created.length} sample databases: ${created.join(', ')}`);
    } else if (seeded.length > 0) {
      console.log(`[seed-dbs] Synced seed data for ${seeded.length} sample databases: ${seeded.join(', ')}`);
    } else {
      console.log(`[seed-dbs] All ${bpApi.all.length} sample databases are already provisioned.`);
    }
  }

  return { skipped: false, created, seeded };
}

if (require.main === module) {
  try {
    seedSampleDatabases({ quiet: false });
  } catch (err) {
    console.error('[seed-dbs] Error:', err.stderr ? err.stderr.toString() : err.message);
    process.exit(1);
  }
}

module.exports = { seedSampleDatabases };
