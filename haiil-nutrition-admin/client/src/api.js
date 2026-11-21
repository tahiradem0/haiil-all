const BASE = import.meta.env.VITE_API_URL || '';

async function request(url, options = {}) {
    const res = await fetch(`${BASE}${url}`, {
        credentials: 'include',
        headers: {
            ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
            ...options.headers
        },
        ...options,
        body: options.body instanceof FormData ? options.body : (options.body ? JSON.stringify(options.body) : undefined)
    });
    if (res.status === 401) {
        window.location.hash = '#/login';
        throw new Error('Unauthorized');
    }
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
}

export const api = {
    // Auth
    login: (username, password) => request('/api/auth/login', { method: 'POST', body: { username, password } }),
    logout: () => request('/api/auth/logout', { method: 'POST' }),
    checkAuth: () => request('/api/auth/check'),

    // Dashboard & Algorithm
    getStats: () => request('/api/dashboard/stats'),
    getAnalytics: () => request('/api/dashboard/analytics'),
    simulateNutrition: (data) => request('/api/algorithm/simulate', { method: 'POST', body: data }),
    assignPlanToUser: (data) => request('/api/algorithm/assign-plan', { method: 'POST', body: data }),
    getAlgorithmUsers: () => request('/api/algorithm/users'),

    // Foods
    getFoods: (params = '') => request(`/api/foods${params ? '?' + params : ''}`),
    getFood: (id) => request(`/api/foods/${id}`),
    createFood: (formData) => request('/api/foods', { method: 'POST', body: formData }),
    updateFood: (id, formData) => request(`/api/foods/${id}`, { method: 'PUT', body: formData }),
    deleteFood: (id) => request(`/api/foods/${id}`, { method: 'DELETE' }),

    // Categories
    getCategories: () => request('/api/categories'),
    createCategory: (data) => request('/api/categories', { method: 'POST', body: data }),
    updateCategory: (id, data) => request(`/api/categories/${id}`, { method: 'PUT', body: data }),
    deleteCategory: (id) => request(`/api/categories/${id}`, { method: 'DELETE' }),

    // Recipes
    getRecipes: () => request('/api/recipes'),
    getRecipe: (id) => request(`/api/recipes/${id}`),
    createRecipe: (data) => request('/api/recipes', { method: 'POST', body: data }),
    updateRecipe: (id, data) => request(`/api/recipes/${id}`, { method: 'PUT', body: data }),
    deleteRecipe: (id) => request(`/api/recipes/${id}`, { method: 'DELETE' }),
    updateRecipeIngredients: (id, ingredients) => request(`/api/recipes/${id}/ingredients`, { method: 'PUT', body: { ingredients } }),
    calculateRecipeNutrition: (id) => request(`/api/recipes/${id}/calculate-nutrition`, { method: 'POST' }),
    updateRecipeSteps: (id, steps) => request(`/api/recipes/${id}/steps`, { method: 'PUT', body: { steps } }),

    // Safety (allergens + tags)
    getFoodAllergens: (id) => request(`/api/foods/${id}/allergens`),
    addFoodAllergen: (id, allergen_id) => request(`/api/foods/${id}/allergens`, { method: 'POST', body: { allergen_id } }),
    removeFoodAllergen: (id, allergen_id) => request(`/api/foods/${id}/allergens/${allergen_id}`, { method: 'DELETE' }),
    getFoodTags: (id) => request(`/api/foods/${id}/tags`),
    addFoodTag: (id, tag_id) => request(`/api/foods/${id}/tags`, { method: 'POST', body: { tag_id } }),
    removeFoodTag: (id, tag_id) => request(`/api/foods/${id}/tags/${tag_id}`, { method: 'DELETE' }),
    getAllergens: () => request('/api/safety/allergens'),
    createAllergen: (data) => request('/api/safety/allergens', { method: 'POST', body: data }),
    deleteAllergen: (id) => request(`/api/safety/allergens/${id}`, { method: 'DELETE' }),
    getTags: () => request('/api/safety/tags'),
    createTag: (data) => request('/api/safety/tags', { method: 'POST', body: data }),
    deleteTag: (id) => request(`/api/safety/tags/${id}`, { method: 'DELETE' }),

    // Combos
    getCombos: () => request('/api/combos'),
    getCombo: (id) => request(`/api/combos/${id}`),
    createCombo: (data) => request('/api/combos', { method: 'POST', body: data }),
    updateCombo: (id, data) => request(`/api/combos/${id}`, { method: 'PUT', body: data }),
    deleteCombo: (id) => request(`/api/combos/${id}`, { method: 'DELETE' }),

    // Meals
    getMealTypes: () => request('/api/meals/types'),
    createMealType: (data) => request('/api/meals/types', { method: 'POST', body: data }),
    deleteMealType: (id) => request(`/api/meals/types/${id}`, { method: 'DELETE' }),
    getMealTemplates: () => request('/api/meals/templates'),
    createMealTemplate: (data) => request('/api/meals/templates', { method: 'POST', body: data }),
    updateMealTemplate: (id, data) => request(`/api/meals/templates/${id}`, { method: 'PUT', body: data }),
    deleteMealTemplate: (id) => request(`/api/meals/templates/${id}`, { method: 'DELETE' }),

    // Regional
    getPrices: () => request('/api/regional/prices'),
    createPrice: (data) => request('/api/regional/prices', { method: 'POST', body: data }),
    deletePrice: (id) => request(`/api/regional/prices/${id}`, { method: 'DELETE' }),

    // Interactions
    getInteractions: () => request('/api/interactions'),
    createInteraction: (data) => request('/api/interactions', { method: 'POST', body: data }),
    deleteInteraction: (id) => request(`/api/interactions/${id}`, { method: 'DELETE' }),

    // Substitutions
    getSubstitutions: () => request('/api/substitutions'),
    createSubstitution: (data) => request('/api/substitutions', { method: 'POST', body: data }),
    deleteSubstitution: (fid, sid) => request(`/api/substitutions/${fid}/${sid}`, { method: 'DELETE' }),

    // Combos
    getCombos: () => request('/api/combos'),
    getCombo: (id) => request(`/api/combos/${id}`),
    createCombo: (data) => request('/api/combos', { method: 'POST', body: data }),
    updateCombo: (id, data) => request(`/api/combos/${id}`, { method: 'PUT', body: data }),
    deleteCombo: (id) => request(`/api/combos/${id}`, { method: 'DELETE' }),

    // AI
    autoScoreFood: (foodData) => request('/api/ai/score-food', { method: 'POST', body: { foodData } }),
    suggestCombo: (prompt) => request('/api/ai/suggest-combo', { method: 'POST', body: { prompt } })
};
