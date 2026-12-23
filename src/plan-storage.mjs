export const PLAN_MAX_BYTES = 50 * 1024 * 1024;
const DB = 'backstage-stage-plan-v1';
const STORE = 'copies';
const SLOT = 'current';

async function transaction(run) {
  const db = await new Promise((resolve,reject) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  try {
    return await new Promise((resolve,reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      let value;
      tx.oncomplete = () => resolve(value);
      tx.onabort = tx.onerror = () => reject(tx.error);
      run(tx.objectStore(STORE), result => { value = result; });
    });
  } finally { db.close(); }
}

export function readPlanCopy(url) {
  return transaction((store,done) => {
    const get = store.get(SLOT);
    get.onsuccess = () => {
      const record = get.result;
      if (url && record?.url === url && record.blob instanceof Blob &&
          Number.isFinite(record.updatedAt)) done(record);
      else if (record) store.delete(SLOT);
    };
  });
}
export function writePlanCopy(record) {
  return transaction(store => store.put(record, SLOT));
}
export async function fetchPlanBlob(url, signal) {
  const response = await fetch(url, { signal, cache:'no-store', credentials:'same-origin', referrerPolicy:'no-referrer' });
  if (!response.ok || response.status === 206) throw new Error('Plan unavailable');
  if (Number(response.headers.get('content-length')) > PLAN_MAX_BYTES) {
    await response.body?.cancel();
    throw new Error('Plan too large');
  }
  if (!response.body) throw new Error('Plan empty');
  const chunks = [];
  let size = 0;
  const reader = response.body.getReader();
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > PLAN_MAX_BYTES) {
        await reader.cancel();
        throw new Error('Plan too large');
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const blob = new Blob(chunks, { type:'application/pdf' });
  if (!(await blob.slice(0, 1024).text()).includes('%PDF-')) throw new Error('Not a PDF');
  return blob;
}
export async function samePlanCopy(left, right) {
  if (!left || left.size !== right.size) return false;
  const chunkSize = 1024 * 1024;
  for (let offset=0; offset<left.size; offset+=chunkSize) {
    const parts = await Promise.all([left,right].map(blob=>blob.slice(offset,offset+chunkSize).arrayBuffer()));
    const a = new Uint8Array(parts[0]), b = new Uint8Array(parts[1]);
    if (a.some((byte,index)=>byte!==b[index])) return false;
  }
  return true;
}
