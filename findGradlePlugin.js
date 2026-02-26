const path = require('path');
const fs = require('fs');

try {
  // For Expo projects, the gradle plugin might be in react-native's build-gradle-plugin
  const reactNativePath = require.resolve('react-native/package.json');
  const reactNativeDir = path.dirname(reactNativePath);
  
  console.log('React-Native location:', reactNativeDir);
  
  // Check for gradle plugin in react-native
  const possibleLocations = [
    path.join(reactNativeDir, 'ReactAndroid', 'gradle-plugin'),
    path.join(reactNativeDir, 'gradle-plugin'),
    path.join(reactNativeDir, 'sdks', 'gradle-plugin'),
  ];
  
  for (const loc of possibleLocations) {
    if (fs.existsSync(loc)) {
      console.log('Found gradle plugin at:', loc);
    }
  }
  
  // Try to find @react-native/gradle-plugin in node_modules by looking at the file structure
  const nodeModulesPath = path.join(process.cwd(), 'node_modules');
  const searchPath = path.join(nodeModulesPath, '@react-native');
  
  console.log('\nChecking @react-native modules:');
  if (fs.existsSync(searchPath)) {
    fs.readdirSync(searchPath).forEach(name => {
      const modulePath = path.join(searchPath, name);
      if (fs.lstatSync(modulePath).isDirectory()) {
        console.log('  -', name);
      }
    });
  }
} catch (e) {
  console.error('Error:', e.message);
}
