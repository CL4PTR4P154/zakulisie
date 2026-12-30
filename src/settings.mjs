export const KEY = 'novat-web-settings-v1';
export const defaults = Object.freeze({
  theme: 'dark', motion: true, glass: true, snow: false, dataSaver: false, start: 'cameras',
  camera1: '', camera2: '', plan: '', mode1: 'page', mode2: 'page',
});

export function validResource(value) {
  if (!value.trim()) return true;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch { return false; }
}

export function normalizeSettings(value = {}) {
  const result = { ...defaults };
  if (!value || typeof value !== 'object' || Array.isArray(value)) return result;
  for (const name of ['camera1', 'camera2', 'plan']) {
    if (typeof value[name] === 'string' && value[name].length <= 4096 && validResource(value[name])) result[name] = value[name].trim();
  }
  if (value.theme === 'light') result.theme = 'light';
  if (value.start === 'plan' || value.start === 'last') result.start = value.start;
  for (const flag of ['motion','glass','snow','dataSaver']) if (typeof value[flag] === 'boolean') result[flag] = value[flag];
  for (const mode of ['mode1','mode2']) if (value[mode] === 'video') result[mode] = 'video';
  return result;
}

export function loadSettings(storage) {
  try { return normalizeSettings(JSON.parse(storage.getItem(KEY) || '{}')); }
  catch { return { ...defaults }; }
}

export function saveSettings(storage, value) {
  const next = normalizeSettings(value);
  storage.setItem(KEY, JSON.stringify(next)); // A failed write is reported, never called a successful save.
  return next;
}

export function initialTab(settings, storage) {
  if (settings.start === 'plan') return 'plan';
  if (settings.start === 'last') {
    try { const tab = storage.getItem('novat-web-last-tab'); if (['cameras','plan','settings'].includes(tab)) return tab; } catch {}
  }
  return 'cameras';
}

export function diagnosticReport(settings, states, checks, environment) {
  return JSON.stringify({
    app: 'Backstage', version: '0.4.11', created: new Date().toISOString(),
    theme: settings.theme, glass: settings.glass, motion: settings.motion,
    configured: { camera1: !!settings.camera1, camera2: !!settings.camera2, plan: !!settings.plan },
    modes: [settings.mode1, settings.mode2], states: states.map(s => ['empty','loading','loaded','playing','error','waiting'].includes(s) ? s : 'unknown'),
    checks: { cameras: !!checks.cameras, fullscreen: !!checks.fullscreen, glass: !!checks.glass },
    device: /iPhone/i.test(environment.agent) ? 'iPhone' : /iPad/i.test(environment.agent) ? 'iPad' : 'other',
    standalone: !!environment.standalone,
    note: 'Адреса, содержимое ресурсов, ключи, cookies и введённые пользователем тексты не включены.',
  }, null, 2);
}
