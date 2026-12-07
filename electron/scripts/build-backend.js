'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..', '..');
const OUT_DIR = path.resolve(__dirname, '..', 'bin');
const PKG = 'github.com/sosedoff/pgweb';

const PLATFORM_TO_GOOS = {
  darwin: 'darwin',
  mac: 'darwin',
  macos: 'darwin',
  win32: 'windows',
  windows: 'windows',
  win: 'windows',
  linux: 'linux',
};

const ARCH_TO_GOARCH = {
  x64: 'amd64',
  amd64: 'amd64',
  arm64: 'arm64',
  ia32: '386',
  386: '386',
};

function readCommandOutput(cmd, args) {
  try {
    return execFileSync(cmd, args, { cwd: ROOT_DIR, encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
}

function buildBackend({ platform = process.platform, arch = process.arch } = {}) {
  const goos = PLATFORM_TO_GOOS[platform];
  const goarch = ARCH_TO_GOARCH[arch];

  if (!goos) {
    throw new Error(`Unsupported target platform: ${platform}`);
  }
  if (!goarch) {
    throw new Error(`Unsupported target architecture: ${arch}`);
  }

  fs.mkdirSync(OUT_DIR, { recursive: true });

  // Remove stale binaries of the opposite OS extension so extraResources stays clean.
  for (const name of ['pgweb', 'pgweb.exe']) {
    const filePath = path.join(OUT_DIR, name);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }

  const binaryName = goos === 'windows' ? 'pgweb.exe' : 'pgweb';
  const outPath = path.join(OUT_DIR, binaryName);

  const gitCommit = readCommandOutput('git', ['rev-parse', '--short=8', 'HEAD']);
  const buildTime = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const goVersionRaw = readCommandOutput('go', ['version']);
  const goVersion = goVersionRaw.split(/\s+/)[2] || '';

  const ldflags = [
    '-s -w',
    gitCommit ? `-X ${PKG}/pkg/command.GitCommit=${gitCommit}` : '',
    `-X ${PKG}/pkg/command.BuildTime=${buildTime}`,
    goVersion ? `-X ${PKG}/pkg/command.GoVersion=${goVersion}` : '',
  ]
    .filter(Boolean)
    .join(' ');

  console.log(
    `[build-backend] Compiling Go sidecar (${goos}/${goarch}) -> ${path.relative(ROOT_DIR, outPath)}`
  );

  execFileSync('go', ['build', '-ldflags', ldflags, '-o', outPath, '.'], {
    cwd: ROOT_DIR,
    stdio: 'inherit',
    env: {
      ...process.env,
      CGO_ENABLED: '0',
      GOOS: goos,
      GOARCH: goarch,
    },
  });

  if (goos !== 'windows') {
    fs.chmodSync(outPath, 0o755);
  }

  return outPath;
}

function parseCliArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--platform' && argv[i + 1]) {
      opts.platform = argv[++i];
    } else if (arg.startsWith('--platform=')) {
      opts.platform = arg.slice('--platform='.length);
    } else if (arg === '--arch' && argv[i + 1]) {
      opts.arch = argv[++i];
    } else if (arg.startsWith('--arch=')) {
      opts.arch = arg.slice('--arch='.length);
    }
  }
  return opts;
}

if (require.main === module) {
  buildBackend(parseCliArgs(process.argv.slice(2)));
}

module.exports = { buildBackend };
