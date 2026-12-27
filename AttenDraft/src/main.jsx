import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/instrument-sans';
import './styles/index.css';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { AuthProvider } from './lib/auth.jsx';
import { ConfirmProvider, ToastProvider } from './components/ui.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode><BrowserRouter><ErrorBoundary><ToastProvider><ConfirmProvider><AuthProvider><App /></AuthProvider></ConfirmProvider></ToastProvider></ErrorBoundary></BrowserRouter></StrictMode>
);
