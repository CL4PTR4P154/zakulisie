// Fixed positioning uses the layout viewport, which can differ from the visible
// area when mobile browser controls animate. Ignore native pinch zoom.
export function visibleViewportBottom(viewport) {
  if (!viewport || !Number.isFinite(viewport.scale) || Math.abs(viewport.scale - 1) > 0.01) return null;
  const {height,offsetTop} = viewport;
  if (!Number.isFinite(height) || height <= 0 || !Number.isFinite(offsetTop)) return null;
  return Math.round(height + Math.max(0,offsetTop));
}

// In iOS standalone, a small visual-viewport deficit is not a keyboard and
// must not shorten the entire app. Only fit a substantially smaller viewport
// while an editable field is focused.
export function appViewportLayout(viewport, { iosHome, layoutHeight, editing }) {
  const bottom = visibleViewportBottom(viewport);
  if (!iosHome) return { bottom, keyboard: false };
  const keyboard = editing && bottom !== null && layoutHeight - viewport.height > 120;
  return { bottom: keyboard ? bottom : null, keyboard };
}
