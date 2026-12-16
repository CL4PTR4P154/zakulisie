// Use the native layout viewport in iOS Home Screen apps. WebKit can
// report a visual viewport shorter by the height of the status bar.
const iosHome = navigator.standalone === true &&
  /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
if (iosHome) {
  document.documentElement.dataset.iosHome = '';
  if (/iPhone/.test(navigator.userAgent) &&
      Math.max(screen.width, screen.height) >= 780 &&
      Math.min(screen.width, screen.height) >= 360) {
    document.documentElement.dataset.homeIndicator = '';
  }
}
try {
  document.documentElement.dataset.theme = JSON.parse(localStorage.getItem('novat-web-settings-v1') || '{}').theme === 'light' ? 'light' : 'dark';
} catch (_) { /* Dark is the safe first-paint default. */ }
// Set the page tint before the installed app paints, including cold starts.
document.querySelector('meta[name="theme-color"]').content =
  getComputedStyle(document.documentElement).getPropertyValue('--status-tint').trim() || '#30234f';
