import React from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import App from './App.jsx';
import './index.css';

const tree = (
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);

const root = document.getElementById('root');
// Pre-rendered pages arrive with markup: hydrate it. The dev server serves an
// empty shell: render from scratch.
if (root.hasChildNodes()) hydrateRoot(root, tree);
else createRoot(root).render(tree);
