const expo = require('eslint-config-expo/flat');

module.exports = [
  ...expo,
  {
    // docs/store/source: Node scripts that render the store images on a computer, not app code.
    ignores: ['dist/*', 'android/*', 'website/*', 'design/*', 'tools/*', 'docs/store/source/*', 'node_modules/*'],
  },
  {
    rules: {
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
];
