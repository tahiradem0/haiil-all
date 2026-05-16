const fs = require('fs');
const path = require('path');

const filesToProcess = [
  'src/screens/WorkoutScreen.js',
  'src/screens/NutritionScreen.js',
  'src/screens/ProfileScreen.js',
  'src/screens/ScannerScreen.js',
  'src/screens/AnalyticsScreen.js',
];

filesToProcess.forEach(file => {
  const fullPath = path.join(__dirname, file);
  if (!fs.existsSync(fullPath)) return;
  
  let content = fs.readFileSync(fullPath, 'utf8');

  // Add import if not present
  if (!content.includes('useGlobalContext')) {
    content = content.replace(
      /import { Colors, Typography, Radius, Shadow, Spacing } from '\.\.\/theme';/g,
      "import { Typography, Radius, Shadow, Spacing } from '../theme';\nimport { useGlobalContext } from '../context/GlobalContext';"
    );
    // If there's another variation
    content = content.replace(
      /import \{ Colors, (.*?) \} from '\.\.\/theme';/g,
      "import { $1 } from '../theme';\nimport { useGlobalContext } from '../context/GlobalContext';"
    );
  }

  // Replace Colors. with colors.
  content = content.replace(/Colors\./g, 'colors.');

  // Replace const st = StyleSheet.create({ with const getStyles = (colors) => StyleSheet.create({
  content = content.replace(
    /const st = StyleSheet\.create\(\{/g,
    'const getStyles = (colors) => StyleSheet.create({'
  );

  // Inject const { colors } = useGlobalContext(); const st = getStyles(colors);
  // into components. Components usually start with `const ComponentName = ({...}) => {`
  // or `export const ScreenName = ({...}) => {`
  content = content.replace(
    /const ([A-Z][a-zA-Z0-9]*) = (\(.*?\) => \{)\n/g,
    "const $1 = $2\n  const { colors } = useGlobalContext();\n  const st = getStyles(colors);\n"
  );
  content = content.replace(
    /export const ([A-Z][a-zA-Z0-9]*) = (\(.*?\) => \{)\n/g,
    "export const $1 = $2\n  const { colors } = useGlobalContext();\n  const st = getStyles(colors);\n"
  );
  
  // Fix nested scopes where components might already have st
  // We'll trust that getStyles provides the st everywhere we need it.

  fs.writeFileSync(fullPath, content, 'utf8');
  console.log(`Processed ${file}`);
});
