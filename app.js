import { abrirDB, guardar, listarTodo, exportarTodo, importarTodo } from './db.js';

const elEstadoRed = document.getElementById('estado-red');
const elPotreroSelect = document.getElementById('potrero');
const elListaPotreros = document.getElementById('lista-potreros');
const elEventoAnimal = document.getElementById('evento-animal');
const elListaAnimales = document.getElementById('lista-animales');
const elTotalAnimales = document.getElementById('total-animales');

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function actualizarEstadoRed() {
  const online = navigator.onLine;
  elEstadoRed.textContent = online ? 'Con señal' : 'Modo avión';
}

async function registrarSW() {
  if ('serviceWorker' in navigator) {
    try {
      await navigator.serviceWorker.register('./sw.js');
    } catch (err) {
      console.error('Error registrando Service Worker:', err);
    }
  }
}

async function render() {
  const [potreros, animales, eventos] = await Promise.all([
    listarTodo('potreros'),
    listarTodo('animales'),
    listarTodo('eventos')
  ]);

  potreros.sort((a, b) => a.nombre.localeCompare(b.nombre));
  elPotreroSelect.innerHTML = potreros.length
    ? potreros.map((p) => `<option value="${p.nombre}">${p.nombre}</option>`).join('')
    : '<option value="General">General</option>';
  elListaPotreros.textContent = potreros.length
    ? potreros.map((p) => p.nombre).join(' · ')
    : 'Sin potreros cargados (se usará "General").';

  const activos = animales.filter((a) => a.estado !== 'Vendido');
  elTotalAnimales.textContent = String(activos.length);

  elEventoAnimal.innerHTML = activos.length
    ? activos.map((a) => `<option value="${a.id}">${a.caravana} — ${a.categoria} (${a.potrero})</option>`).join('')
    : '<option value="">Cargá un animal primero</option>';

  if (!animales.length) {
    elListaAnimales.innerHTML = '<div class="empty">Todavía no hay animales cargados.</div>';
    return;
  }

  elListaAnimales.innerHTML = animales
    .slice()
    .reverse()
    .map((a) => {
      const evs = eventos
        .filter((e) => e.animalId === a.id)
        .sort((x, y) => y.fecha.localeCompare(x.fecha));
      const ultimo = evs[0] ? `${evs[0].tipo}: ${evs[0].valor} (${evs[0].fecha.slice(0, 10)})` : 'Sin eventos';
      return `
        <div class="item">
          <strong>${a.caravana}</strong> · ${a.categoria} · <span>${a.estado || 'Activo'}</span>
          <div class="meta">Potrero: ${a.potrero} · Peso: ${a.peso ? `${a.peso} kg` : 's/d'}</div>
          <div class="meta">Último: ${ultimo} (${evs.length} reg.)</div>
        </div>
      `;
    })
    .join('');
}

document.getElementById('form-animal').addEventListener('submit', async (e) => {
  e.preventDefault();
  const caravana = document.getElementById('caravana').value.trim();
  const categoria = document.getElementById('categoria').value;
  const potrero = elPotreroSelect.value || 'General';
  const pesoVal = document.getElementById('peso').value;

  const animal = {
    id: uid(),
    caravana,
    categoria,
    potrero,
    peso: pesoVal ? Number(pesoVal) : null,
    estado: 'Activo',
    creadoEn: new Date().toISOString()
  };

  try {
    await guardar('animales', animal);
    if (animal.peso) {
      await guardar('eventos', {
        id: uid(),
        animalId: animal.id,
        tipo: 'Pesaje',
        valor: `${animal.peso} kg`,
        fecha: new Date().toISOString()
      });
    }
    e.target.reset();
    await render();
  } catch {
    alert('No se pudo guardar: revisá si esa caravana ya existe.');
  }
});

document.getElementById('form-evento').addEventListener('submit', async (e) => {
  e.preventDefault();
  const animalId = elEventoAnimal.value;
  if (!animalId) return;

  const tipo = document.getElementById('evento-tipo').value;
  const valor = document.getElementById('evento-valor').value.trim();
  const animales = await listarTodo('animales');
  const animal = animales.find((a) => a.id === animalId);
  if (!animal) return;

  await guardar('eventos', {
    id: uid(),
    animalId,
    tipo,
    valor,
    fecha: new Date().toISOString()
  });

  if (tipo === 'Movimiento') animal.potrero = valor;
  if (tipo === 'Venta') animal.estado = 'Vendido';
  if (tipo === 'Pesaje') {
    const num = parseFloat(valor.replace(',', '.'));
    if (!Number.isNaN(num)) animal.peso = num;
  }
  await guardar('animales', animal);

  e.target.reset();
  await render();
});

document.getElementById('form-potrero').addEventListener('submit', async (e) => {
  e.preventDefault();
  const nombre = document.getElementById('nuevo-potrero').value.trim();
  if (!nombre) return;
  await guardar('potreros', { id: uid(), nombre });
  e.target.reset();
  await render();
});

document.getElementById('btn-exportar').addEventListener('click', async () => {
  const data = await exportarTodo();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `mi-ganado-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById('input-importar').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const texto = await file.text();
  await importarTodo(JSON.parse(texto));
  e.target.value = '';
  await render();
});

window.addEventListener('online', actualizarEstadoRed);
window.addEventListener('offline', actualizarEstadoRed);

actualizarEstadoRed();
await abrirDB();
await registrarSW();
await render();
