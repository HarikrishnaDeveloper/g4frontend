const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Metro starts a process for most CPU cores, which can use up the memory of an 8 GB computer.
config.maxWorkers = 2;

module.exports = config;
