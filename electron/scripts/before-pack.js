'use strict';

const { Arch } = require('electron-builder');
const { buildBackend } = require('./build-backend');

/**
 * electron-builder beforePack hook.
 * Compiles the Go pgweb binary for the exact platform/arch being packaged.
 */
exports.default = async function beforePack(context) {
  const platform = context.electronPlatformName;
  const arch = Arch[context.arch];
  buildBackend({ platform, arch });
};
