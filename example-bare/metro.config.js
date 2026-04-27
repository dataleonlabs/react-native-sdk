const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');
const path = require('path');

const projectRoot = __dirname;
const sdkRoot = path.resolve(projectRoot, '..');

const defaultConfig = getDefaultConfig(projectRoot);

const config = {
  watchFolders: [sdkRoot],
  resolver: {
    nodeModulesPaths: [
      path.resolve(projectRoot, 'node_modules'),
      path.resolve(sdkRoot, 'node_modules'),
    ],
    // Force react/react-native to resolve from this project's node_modules
    extraNodeModules: {
      react: path.resolve(projectRoot, 'node_modules/react'),
      'react-native': path.resolve(projectRoot, 'node_modules/react-native'),
    },
    // Return empty module for expo-camera (not available in bare RN)
    resolveRequest: (context, moduleName, platform) => {
      if (moduleName === 'expo-camera') {
        return { type: 'empty' };
      }
      return context.resolveRequest(context, moduleName, platform);
    },
    // Only block react/react-native duplicates from root node_modules
    blockList: [
      new RegExp(
        `^${sdkRoot.replace(/[/\\]/g, '[/\\\\]')}[/\\\\]node_modules[/\\\\]react[/\\\\].*$`,
      ),
      new RegExp(
        `^${sdkRoot.replace(/[/\\]/g, '[/\\\\]')}[/\\\\]node_modules[/\\\\]react-native[/\\\\].*$`,
      ),
    ],
  },
};

module.exports = mergeConfig(defaultConfig, config);
