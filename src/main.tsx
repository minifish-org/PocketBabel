import './glass.css';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { startAppShell, type AppShell } from './lib/appShell';
import './index.css';

const root = ReactDOM.createRoot(document.getElementById('root') as HTMLElement);
function render(shell: AppShell) {
  root.render(
    <React.StrictMode>
      <App shell={shell} />
    </React.StrictMode>,
  );
}
render({ label: 'Saving app for offline use…' });
startAppShell(render);
