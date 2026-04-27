const React = require('react');
const c = (type) => ({ children, ...rest }) => React.createElement(type, rest, children);
const Svg = c('Svg');
const Path = c('Path');
const Rect = c('Rect');
const Circle = c('Circle');
const G = c('G');
const Line = c('Line');
const Polyline = c('Polyline');

Svg.default = Svg;
module.exports = Svg;
module.exports.default = Svg;
module.exports.Path = Path;
module.exports.Rect = Rect;
module.exports.Circle = Circle;
module.exports.G = G;
module.exports.Line = Line;
module.exports.Polyline = Polyline;
