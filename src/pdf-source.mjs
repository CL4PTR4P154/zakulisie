export function pdfSource(source) {
  if (!source) return '';
  const url = new URL(source);
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Invalid URL');
  const doc = url.hostname === 'docs.google.com' && url.pathname.match(/^\/document\/d\/([\w-]+)(?:\/|$)/);
  if (doc && doc[1] !== 'e') {
    const result = new URL(`https://docs.google.com/document/d/${doc[1]}/export`);
    result.searchParams.set('format', 'pdf');
    if (url.searchParams.has('resourcekey')) result.searchParams.set('resourcekey', url.searchParams.get('resourcekey'));
    return result.href;
  }
  return url.href;
}
