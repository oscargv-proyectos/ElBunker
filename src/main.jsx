import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, MemoryRouter } from 'react-router-dom'
import { ProveedorApp } from './estado.jsx'
import App from './App.jsx'
import './estilos.css'

// En la vista previa de Claude la app va dentro de un marco: el historial va en memoria
const Router = import.meta.env.VITE_VISTA ? MemoryRouter : BrowserRouter

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ProveedorApp>
        <App />
      </ProveedorApp>
    </Router>
  </React.StrictMode>
)
