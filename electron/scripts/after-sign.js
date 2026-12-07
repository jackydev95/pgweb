'use strict';

const path = require('path');
const { execFileSync } = require('child_process');

/**
 * electron-builder afterSign hook.
 * On macOS without a Developer ID certificate, Electron's prebuilt signature
 * becomes invalid after bundling resources. Apply an ad-hoc signature so the
 * .app inside .dmg/.zip launches cleanly on Apple Silicon macOS.
 */
exports.default = async function afterSign(context) {
  if (context.electronPlatformName !== 'darwin' || process.platform !== 'darwin') {
    return;
  }

  const appName = context.packager.appInfo.productFilename;
  const appPath = path.join(context.appOutDir, `${appName}.app`);

  // If already validly signed (e.g. Developer ID in CI), keep existing signature.
  try {
    execFileSync('codesign', ['--verify', '--deep', '--strict', appPath], { stdio: 'ignore' });
    return;
  } catch {
    // Not validly signed yet — apply ad-hoc signature.
  }

  console.log(`[after-sign] Applying ad-hoc signature for Apple Silicon: ${appPath}`);
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', appPath], { stdio: 'inherit' });
};
