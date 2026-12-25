import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import App from './App'
import './index.css'
import { Providers } from './lib/auth'

createRoot(document.getElementById('root')!).render(<StrictMode><BrowserRouter><Providers><App /></Providers></BrowserRouter></StrictMode>)
if (import.meta.env.PROD && !Capacitor.isNativePlatform() && 'serviceWorker' in navigator) addEventListener('load', () => void navigator.serviceWorker.register('/sw.js'))
