import axios from 'axios'

const envBase = import.meta.env.VITE_BASE_URL
const isHosted =
  typeof window !== 'undefined' &&
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1'

export const API_BASE_URL =
  isHosted && (!envBase || envBase.includes('localhost'))
    ? 'https://visionary-ai-8k4n.onrender.com'
    : envBase || 'https://visionary-ai-8k4n.onrender.com'

// Configure global axios default so existing axios.* calls remain compatible
axios.defaults.baseURL = API_BASE_URL

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
})

export default api
