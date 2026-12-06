const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);
config.watchFolders = [monorepoRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(monorepoRoot, 'node_modules'),
];
config.resolver.unstable_enablePackageExports = true;

// The workspace packages (packages/engine, ai, room) are hand-written ESM whose
// source files import each other with NodeNext-style ".js" specifiers that
// actually point at ".ts" source next to them (no build step — see each
// package's tsconfig "exports" map). tsc/Vite/esbuild all know to retry ".ts"
// when the literal ".js" file doesn't exist; Metro's resolver does not, so teach
// it to here rather than adding a build step to the packages themselves.
const { resolveRequest: defaultResolveRequest } = config.resolver;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (/\.jsx?$/.test(moduleName)) {
    for (const ext of moduleName.endsWith('.jsx') ? ['.tsx', '.ts'] : ['.ts', '.tsx']) {
      try {
        return context.resolveRequest(context, moduleName.replace(/\.jsx?$/, ext), platform);
      } catch {
        // try the next extension, then fall through to the default resolver below
      }
    }
  }
  return (defaultResolveRequest ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
