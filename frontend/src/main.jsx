import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './i18n/index.js';
import './index.css';
import App from './App.jsx';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onOfflineReady() {
      // Ready for offline browsing of cached assets
    },
  });
}

createRoot(document.getElementById('root')).render(<App />);
