import '@fontsource/unbounded/700.css';
import '@fontsource/unbounded/800.css';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { api, initTransport, setToken } from './api/client';
import './styles/tokens.css';
import './styles/components.css';
import './styles/app.css';

async function boot() {
  await initTransport();
  // ?reset=true (or #/...?reset=1) restores the seed before the app starts: handy for test scripts.
  const hashQuery = new URLSearchParams(location.hash.split('?')[1] || '');
  const search = new URLSearchParams(location.search);
  if (search.get('reset') === 'true' || search.get('reset') === '1' || hashQuery.get('reset') === '1' || hashQuery.get('reset') === 'true') {
    await api('POST', '/playground/reset');
    setToken(null);
    search.delete('reset'); hashQuery.delete('reset');
    const s = search.toString(), h = location.hash.split('?')[0], hq = hashQuery.toString();
    history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + h + (hq ? '?' + hq : ''));
  }
  ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);
}
boot();
