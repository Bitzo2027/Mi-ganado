const DB_NAME = 'MiGanadoDB';
const DB_VERSION = 1;

let dbInstance = null;

export function abrirDB() {
  return new Promise((resolve, reject) => {
    if (dbInstance) return resolve(dbInstance);

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (e) => {
      const db = e.target.result;

      if (!db.objectStoreNames.contains('animales')) {
        const animales = db.createObjectStore('animales', { keyPath: 'id' });
        animales.createIndex('caravana', 'caravana', { unique: true });
        animales.createIndex('estado', 'estado', { unique: false });
      }

      if (!db.objectStoreNames.contains('eventos')) {
        const eventos = db.createObjectStore('eventos', { keyPath: 'id' });
        eventos.createIndex('animalId', 'animalId', { unique: false });
        eventos.createIndex('tipo', 'tipo', { unique: false });
      }

      if (!db.objectStoreNames.contains('potreros')) {
        db.createObjectStore('potreros', { keyPath: 'id' });
      }
    };

    request.onsuccess = (e) => {
      dbInstance = e.target.result;
      resolve(dbInstance);
    };

    request.onerror = (e) => reject(e.target.error);
  });
}

export async function guardar(tabla, objeto) {
  const db = await abrirDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(tabla, 'readwrite');
    tx.objectStore(tabla).put(objeto);
    tx.oncomplete = () => resolve(true);
    tx.onerror = (e) => reject(e.target.error);
  });
}

export async function listarTodo(tabla) {
  const db = await abrirDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(tabla, 'readonly');
    const req = tx.objectStore(tabla).getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = (e) => reject(e.target.error);
  });
}

export async function exportarTodo() {
  const [animales, eventos, potreros] = await Promise.all([
    listarTodo('animales'),
    listarTodo('eventos'),
    listarTodo('potreros')
  ]);
  return {
    version: DB_VERSION,
    fechaExportacion: new Date().toISOString(),
    animales,
    eventos,
    potreros
  };
}

export async function importarTodo(datos) {
  const db = await abrirDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['animales', 'eventos', 'potreros'], 'readwrite');
    (datos.animales || []).forEach((a) => tx.objectStore('animales').put(a));
    (datos.eventos || []).forEach((ev) => tx.objectStore('eventos').put(ev));
    (datos.potreros || []).forEach((p) => tx.objectStore('potreros').put(p));
    tx.oncomplete = () => resolve(true);
    tx.onerror = (e) => reject(e.target.error);
  });
}
