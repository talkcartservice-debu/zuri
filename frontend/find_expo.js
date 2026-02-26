const path = require('path');
try {
  console.log(path.dirname(require.resolve('expo-modules-core/package.json')));
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
