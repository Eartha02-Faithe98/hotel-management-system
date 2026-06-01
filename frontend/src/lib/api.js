import axios from 'axios'

// 後端 API 基本 URL (開發環境)
const BASE_URL = 'http://127.0.0.1:8000/api/v1'

export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// === Branches & Mappings ===
export const getBranches = () => api.get('/branches').then(r => r.data)
export const createBranch = (data) => api.post('/branches', data).then(r => r.data)
export const updateBranch = (id, data) => api.put(`/branches/${id}`, data).then(r => r.data)
export const deleteBranch = (id) => api.delete(`/branches/${id}`)

export const getMappings = () => api.get('/mappings').then(r => r.data)
export const createMapping = (data) => api.post('/mappings', data).then(r => r.data)
export const deleteMapping = (id) => api.delete(`/mappings/${id}`)

// === Inventory ===
export const getInventorySummary = () => api.get('/inventory/summary').then(r => r.data)
export const syncAllBranches = () => api.post('/sync/all').then(r => r.data)
export const syncBranch = (id) => api.post(`/sync/${id}`).then(r => r.data)

// === Pricing ===
export const submitBatchPricing = (data) => api.post('/pricing/batch', data).then(r => r.data)
export const getPricingLogs = () => api.get('/pricing/logs').then(r => r.data)
