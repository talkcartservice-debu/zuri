const fs = require('fs');
const path = require('path');

const pkg = JSON.parse(fs.readFileSync('./package.json', 'utf8'));
const deps = Object.keys(pkg.dependencies || {});

console.log('React-Native related packages:');
deps.filter(k => k.includes('react-native') || k.includes('gradle')).forEach(d => console.log(d));

console.log('\nAll node_modules/@react-native:');
const reactNativeDir = path.join(__dirname, 'node_modules', '@react-native');
if (fs.existsSync(reactNativeDir)) {
  fs.readdirSync(reactNativeDir).forEach(d => console.log('@react-native/' + d));
}
