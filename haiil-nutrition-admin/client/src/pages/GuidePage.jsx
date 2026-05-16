export default function GuidePage() {
    const sections = [
        {
            icon: '🍗',
            title: 'Managing Foods',
            steps: [
                'Navigate to the "Foods" page from the sidebar.',
                'Click "+ Add Food" to open the wizard.',
                'Fill in basic info (name, type, culture, category) on Step 1.',
                'Use "Next →" to move through Macros, Micros, Portions, Goal Scores, Quality Metrics, Allergens, Meals, and Recipes.',
                'On the final step, click "Create Food" to save.',
                'To edit, click the pencil icon on any food row. To delete, click the trash icon.'
            ]
        },
        {
            icon: '📁',
            title: 'Categories',
            steps: [
                'Go to "Categories" in the sidebar.',
                'Create hierarchical categories (e.g., Protein → Animal → Chicken).',
                'Assign categories to foods during creation or editing.'
            ]
        },
        {
            icon: '🏷️',
            title: 'Allergens & Tags',
            steps: [
                'Navigate to "Allergens & Tags".',
                'Add allergens (e.g., Gluten, Dairy) and dietary tags (e.g., Vegan, Keto).',
                'Assign them to foods in the "Allergens" tab of the food wizard.'
            ]
        },
        {
            icon: '🍱',
            title: 'Meal Combos',
            steps: [
                'Go to "Meal Combos" in the sidebar.',
                'Click "+ New Combo" to pair foods that go well together.',
                'Select at least 2 foods (e.g., Injera + Shiro Wat).',
                'The system automatically calculates aggregated macros (Calories, Protein, Carbs, Fat, Fiber).',
                'Each combo card displays a scientific nutritional breakdown.'
            ]
        },
        {
            icon: '🍽️',
            title: 'Meals & Templates',
            steps: [
                'Navigate to "Meals & Templates".',
                'Define meal types (breakfast, lunch, dinner, snack).',
                'Create templates that specify which food categories to include per meal.'
            ]
        },
        {
            icon: '⚠️',
            title: 'Interactions',
            steps: [
                'Go to "Interactions" to define food conflict rules.',
                'Specify foods that should be avoided together, before, or after each other.',
                'Set severity scores and time gap requirements.'
            ]
        },
        {
            icon: '🔄',
            title: 'Substitutions',
            steps: [
                'Navigate to "Substitutions".',
                'Define healthier, cheaper, or dietary-specific alternatives for foods.',
                'Set priority scores to rank substitutions.'
            ]
        },
        {
            icon: '📊',
            title: 'Dashboard',
            steps: [
                'The Dashboard provides an overview of your entire nutrition database.',
                'View total counts for foods, categories, recipes, allergens, tags, and meal types.',
                'See recently added foods, top protein sources, and food type distributions.',
            ]
        }
    ];

    return (
        <div>
            <div className="page-header">
                <div>
                    <h1 className="page-title">How to Use This Project</h1>
                    <p className="page-subtitle">A complete guide to managing your Haiil Nutrition database</p>
                </div>
            </div>

            <div className="card" style={{ marginBottom: 24 }}>
                <div className="card-body" style={{ padding: '24px 28px' }}>
                    <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: 8 }}>Welcome to Haiil Nutrition Admin</h2>
                    <p style={{ color: 'var(--text-secondary)', lineHeight: 1.7, margin: 0, fontSize: '14px' }}>
                        This platform is designed for nutritionists and admin users to manage a comprehensive food database
                        for the Haiil Nutrition AI system. You can add foods with detailed nutritional profiles, define recipes,
                        create meal combos, manage allergens, set up food interactions, and much more. Use the sidebar to navigate
                        between modules.
                    </p>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(380px, 1fr))', gap: 20 }}>
                {sections.map((s, i) => (
                    <div key={i} className="card" style={{ overflow: 'hidden' }}>
                        <div style={{
                            padding: '16px 24px',
                            borderBottom: '1px solid var(--gray-100)',
                            display: 'flex', alignItems: 'center', gap: 12
                        }}>
                            <span style={{ fontSize: '22px' }}>{s.icon}</span>
                            <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700 }}>{s.title}</h3>
                        </div>
                        <div style={{ padding: '16px 24px' }}>
                            <ol style={{ margin: 0, paddingLeft: 18, lineHeight: 1.8, fontSize: '13px', color: 'var(--text-secondary)' }}>
                                {s.steps.map((step, j) => <li key={j}>{step}</li>)}
                            </ol>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
