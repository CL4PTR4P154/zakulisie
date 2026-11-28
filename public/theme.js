try {
  document.documentElement.dataset.theme = JSON.parse(localStorage.getItem('novat-web-settings-v1') || '{}').theme === 'light' ? 'light' : 'dark';
} catch (_) { /* Dark is the safe first-paint default. */ }
