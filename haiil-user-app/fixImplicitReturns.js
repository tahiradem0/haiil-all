const fs = require('fs');
const files = [
  'src/screens/WorkoutScreen.js',
  'src/screens/NutritionScreen.js',
  'src/screens/ProfileScreen.js',
  'src/screens/AnalyticsScreen.js',
];
files.forEach(f => {
  let content = fs.readFileSync(f, 'utf8');
  
  // Find components defined with implicit return like:
  // const Component = ({ props }) => (
  //   <View ...>
  // );
  
  const regex = /const ([A-Z][a-zA-Z0-9]*) = \((.*?)\) => \(\s*([\s\S]*?)\s*\);/g;
  
  let match;
  let newContent = content;
  while ((match = regex.exec(content)) !== null) {
    const fullMatch = match[0];
    const compName = match[1];
    const props = match[2];
    const body = match[3];
    
    if (fullMatch.includes('colors.') || fullMatch.includes('st.')) {
      const newComp = `const ${compName} = (${props}) => {\n  const { colors } = useGlobalContext();\n  const st = getStyles(colors);\n  return (\n    ${body}\n  );\n};`;
      newContent = newContent.replace(fullMatch, newComp);
    }
  }
  
  fs.writeFileSync(f, newContent);
  console.log('Fixed implicit returns in ' + f);
});
