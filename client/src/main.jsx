
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { BrowserRouter } from 'react-router-dom'
import { ClerkProvider } from '@clerk/clerk-react'


import axios from 'axios'

// Set production API base URL with smart fallback to live Render backend
const envBase = import.meta.env.VITE_BASE_URL
const isHosted = typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1'

axios.defaults.baseURL = (isHosted && (!envBase || envBase.includes('localhost')))
  ? 'https://visionary-ai-8k4n.onrender.com'
  : (envBase || 'https://visionary-ai-8k4n.onrender.com')

// Import your Publishable Key
const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

if (!PUBLISHABLE_KEY) {
  throw new Error('Missing Publishable Key')
}

createRoot(document.getElementById('root')).render(
  <ClerkProvider publishableKey={PUBLISHABLE_KEY} afterSignOutUrl='/'>
    <BrowserRouter>
       <App />
    </BrowserRouter>
  </ClerkProvider>
)
