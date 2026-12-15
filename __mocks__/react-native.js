const React = require('react');

const c = (type) => ({ children, ...rest }) => React.createElement(type, rest, children);
const View = c('View');
const Text = c('Text');
const TouchableOpacity = c('TouchableOpacity');
const Image = c('Image');
const ScrollView = c('ScrollView');
const Modal = c('Modal');
const TextInput = c('TextInput');
const ActivityIndicator = c('ActivityIndicator');
const FlatList = ({ data, renderItem, keyExtractor, ListHeaderComponent, ListEmptyComponent, ...rest }) => {
  const children = [];
  if (ListHeaderComponent) {
    if (typeof ListHeaderComponent === 'function') {
      children.push(React.createElement(ListHeaderComponent, { key: '__header' }));
    } else {
      children.push(ListHeaderComponent);
    }
  }
  if (data && data.length > 0) {
    data.forEach((item, index) => {
      const key = keyExtractor ? keyExtractor(item, index) : String(index);
      const el = renderItem({ item, index });
      children.push(React.cloneElement(el, { key }));
    });
  } else if (ListEmptyComponent) {
    if (typeof ListEmptyComponent === 'function') {
      children.push(React.createElement(ListEmptyComponent, { key: '__empty' }));
    } else {
      children.push(ListEmptyComponent);
    }
  }
  return React.createElement('FlatList', rest, ...children);
};
const StatusBar = { setBarStyle: jest.fn() };

const StyleSheet = {
  create: (styles) => styles,
  absoluteFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  flatten: (style) => (Array.isArray(style) ? Object.assign({}, ...style) : style),
  hairlineWidth: 1,
};

const Dimensions = {
  get: () => ({ width: 375, height: 812 }),
  addEventListener: jest.fn(),
};

const Platform = { OS: 'android', select: (obj) => obj.android ?? obj.default };

const Animated = {
  Value: class {
    constructor(v) { this._value = v; }
    setValue(v) { this._value = v; }
    interpolate(config) { return this; }
  },
  View: c('Animated.View'),
  timing: () => ({ start: (cb) => cb && cb() }),
  spring: () => ({ start: (cb) => cb && cb() }),
  loop: () => ({ start: () => {}, stop: () => {} }),
};

const Easing = { out: (fn) => fn, in: (fn) => fn, inOut: (fn) => fn, cubic: (v) => v, linear: (v) => v };

const Alert = { alert: jest.fn() };

const PermissionsAndroid = {
  PERMISSIONS: { CAMERA: 'android.permission.CAMERA' },
  RESULTS: { GRANTED: 'granted' },
  requestMultiple: jest.fn().mockResolvedValue({}),
};

const Linking = { openURL: jest.fn(), openSettings: jest.fn() };

module.exports = {
  View,
  Text,
  TouchableOpacity,
  Image,
  ScrollView,
  Modal,
  TextInput,
  ActivityIndicator,
  FlatList,
  StatusBar,
  StyleSheet,
  Dimensions,
  Platform,
  Animated,
  Easing,
  Alert,
  PermissionsAndroid,
  Linking,
  Button: c('Button'),
};
