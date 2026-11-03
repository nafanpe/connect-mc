import axiosInstance from "./axiosInstance";

export const authAPI = {
    register: (credentials) => axiosInstance.post('/auth/register', credentials),
    login: (credentials) => axiosInstance.post('/auth/login', credentials)
}

export const serverAPI = {
    getAll: () => axiosInstance.get('/servers'),
    getById: (id) => axiosInstance.get(`/servers/${id}`),
    create: (data) => axiosInstance.post('/servers', data),
    updateServer: (id, data) => axiosInstance.put(`/servers/${id}`, data),
    deleteServer: (id) => axiosInstance.delete(`/servers/${id}`),
    getMe: () => axiosInstance.get(`/servers/me`),
    getMyStats: (range = '30d') => axiosInstance.get(`/servers/me/stats`, { params: { range } }),
    voteServer: (id) => axiosInstance.post(`/servers/${id}/vote`),
}

export const uploadAPI = {
    sign: (kind) => axiosInstance.post('/uploads/sign', { kind }),
}

