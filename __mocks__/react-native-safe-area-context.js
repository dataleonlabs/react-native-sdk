const React = require('react');

const SafeAreaView = ({ children, ...rest }) => React.createElement('SafeAreaView', rest, children);
const SafeAreaProvider = ({ children, ...rest }) => React.createElement('SafeAreaProvider', rest, children);
const useSafeAreaInsets = () => ({ top: 0, bottom: 0, left: 0, right: 0 });

module.exports = { SafeAreaView, SafeAreaProvider, useSafeAreaInsets };
