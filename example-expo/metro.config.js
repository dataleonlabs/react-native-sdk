const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const sdkRoot = path.resolve(projectRoot, '..');

const config = getDefaultConfig(projectRoot);

// Watch both the example folder and the parent SDK src/ folder
config.watchFolders = [sdkRoot];

// Only resolve node_modules from the example project and the SDK root
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(sdkRoot, 'node_modules'),
];

// Force react, react-native, etc. to always resolve from example's node_modules
config.resolver.extraNodeModules = {
  'react': path.resolve(projectRoot, 'node_modules/react'),
  'react-native': path.resolve(projectRoot, 'node_modules/react-native'),
  'react-dom': path.resolve(projectRoot, 'node_modules/react-dom'),
};

// Block only duplicate react/react-native from root node_modules, not SDK deps
const rootNodeModules = path.resolve(sdkRoot, 'node_modules');
const escapeRegex = (s) => s.replace(/[/\\]/g, '[/\\\\]');
config.resolver.blockList = [
  new RegExp(`^${escapeRegex(rootNodeModules)}${escapeRegex('/')}react${escapeRegex('/')}.*$`),
  new RegExp(`^${escapeRegex(rootNodeModules)}${escapeRegex('/')}react-native${escapeRegex('/')}.*$`),
  new RegExp(`^${escapeRegex(rootNodeModules)}${escapeRegex('/')}react-dom${escapeRegex('/')}.*$`),
];

module.exports = config;
