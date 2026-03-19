const xlsx = require('xlsx');
const path = require('path');

// limpiar texto
function limpiar(texto) {
  if (!texto) return '';
  return texto
    .toString()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// obtener campo dinámico
function obtenerCampo(obj, nombres) {
  for (let n of nombres) {
    if (obj[n]) return obj[n];
  }
  return '';
}

// normalizar hospitales
function normalizar(data) {
  return data.map(h => ({
    hospital: obtenerCampo(h, ['Hospital']),
    departamento: limpiar(obtenerCampo(h, ['Departamento'])),
    doctor: obtenerCampo(h, ['Nombre del Médico']),
    especialidad: limpiar(obtenerCampo(h, ['Especialidad'])),
    horario: obtenerCampo(h, ['Horario Consulta']),
    dias: obtenerCampo(h, ['Dias de Consulta']),
    telefono: obtenerCampo(h, ['Teléfono Directo']),
    estado: obtenerCampo(h, ['Estado'])
  }));
}

function cargarDatos() {
  try {
    const filePath = path.join(__dirname, 'hospitales_honduras_db.xlsx');
    const workbook = xlsx.readFile(filePath);

    const sheet = workbook.Sheets['Informacion'];
    const dataRaw = xlsx.utils.sheet_to_json(sheet);

    const data = normalizar(dataRaw);

    console.log("✅ Datos cargados:", data.length);

    return data;

  } catch (error) {
    console.error("❌ Error:", error.message);
    return [];
  }
}

module.exports = cargarDatos();