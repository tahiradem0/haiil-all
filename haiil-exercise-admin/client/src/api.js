const BASE = '';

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

    // Dashboard
    getStats: () => request('/api/dashboard/stats'),

    // Exercises
    getExercises: (params = '') => request(`/api/exercises${params ? '?' + params : ''}`),
    getExercise: (id) => request(`/api/exercises/${id}`),
    createExercise: (formData) => request('/api/exercises', { method: 'POST', body: formData }),
    updateExercise: (id, formData) => request(`/api/exercises/${id}`, { method: 'PUT', body: formData }),
    deleteExercise: (id) => request(`/api/exercises/${id}`, { method: 'DELETE' }),
    deleteMedia: (exerciseId, mediaId) => request(`/api/exercises/${exerciseId}/media/${mediaId}`, { method: 'DELETE' }),

    // Categories
    getCategories: () => request('/api/exercise-categories'),
    createCategory: (data) => request('/api/exercise-categories', { method: 'POST', body: data }),
    updateCategory: (id, data) => request(`/api/exercise-categories/${id}`, { method: 'PUT', body: data }),
    deleteCategory: (id) => request(`/api/exercise-categories/${id}`, { method: 'DELETE' }),
};
