// Fixed positioning uses the layout viewport, which can differ from the visible
// area when mobile browser controls animate. Ignore native pinch zoom.
export function visibleViewportBottom(viewport) {
  if (!viewport || !Number.isFinite(viewport.scale) || Math.abs(viewport.scale - 1) > 0.01) return null;
  const {height,offsetTop} = viewport;
  if (!Number.isFinite(height) || height <= 0 || !Number.isFinite(offsetTop)) return null;
  return Math.round(height + Math.max(0,offsetTop));
}
