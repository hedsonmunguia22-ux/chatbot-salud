require('dotenv').config();
const express = require('express');
const cors = require('cors');
const data = require('./data');

const app = express();
app.use(cors());
app.use(express.json());

// 🧠 sesiones
let sesiones = {};

// 🧹 limpiar texto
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

// 🔢 seleccionar por número
function seleccionarPorNumero(opciones, mensaje) {
  const index = parseInt(mensaje) - 1;
  if (!isNaN(index) && opciones[index]) {
    return opciones[index];
  }
  return mensaje;
}

// 🔍 coincidencia inteligente
function encontrarMejorCoincidencia(input, lista) {
  input = limpiar(input);

  let mejor = null;
  let maxScore = 0;

  lista.forEach(item => {
    const limpio = limpiar(item);

    if (limpio.includes(input) || input.includes(limpio)) {
      mejor = item;
      maxScore = 1;
    }
  });

  return mejor;
}

// 💬 CHAT
app.post('/chat', (req, res) => {

  const userId = req.body.userId || req.ip;
  let mensaje = limpiar(req.body.message);

  if (!sesiones[userId]) {
    sesiones[userId] = { paso: "inicio" };
  }

  const s = sesiones[userId];

  console.log("Paso:", s.paso, "| Mensaje:", mensaje);

  // 🟢 INICIO
  if (s.paso === "inicio") {

    if (mensaje.includes("hola")) {
      s.paso = "departamento";

      const departamentos = [...new Set(data.map(d => d.departamento))];

      return res.json({
        reply: "👋 Hola, te ayudaré a agendar una cita.\n\n📍 ¿En qué departamento te encuentras?",
        opciones: departamentos
      });
    }

    return res.json({ reply: "Escribe 'Hola' para comenzar." });
  }

  // 📍 DEPARTAMENTO
  if (s.paso === "departamento") {

    const departamentos = [...new Set(data.map(d => d.departamento))];
    let depto = encontrarMejorCoincidencia(mensaje, departamentos);

    if (!depto) {
      return res.json({
        reply: "❌ Departamento no válido.",
        opciones: departamentos
      });
    }

    s.departamento = depto;
    s.paso = "hospital";

    const lista = [...new Set(
      data.filter(d => limpiar(d.departamento) === limpiar(depto))
          .map(d => d.hospital)
    )];

    s.opciones = lista;

    let texto = `🏥 Hospitales en ${depto}:\n\n`;
    lista.forEach((h, i) => texto += `${i+1}. ${h}\n`);

    return res.json({ reply: texto, opciones: lista });
  }

  // 🏥 HOSPITAL
  if (s.paso === "hospital") {

    mensaje = seleccionarPorNumero(s.opciones, mensaje);
    let hospital = encontrarMejorCoincidencia(mensaje, s.opciones);

    if (!hospital) {
      return res.json({
        reply: "❌ Hospital no válido.",
        opciones: s.opciones
      });
    }

    s.hospital = hospital;
    s.paso = "especialidad";

    const lista = [...new Set(
      data.filter(d => limpiar(d.hospital) === limpiar(hospital))
          .map(d => d.especialidad)
    )];

    s.opciones = lista;

    let texto = `🩺 Especialidades en ${hospital}:\n\n`;
    lista.forEach((e, i) => texto += `${i+1}. ${e}\n`);

    return res.json({ reply: texto, opciones: lista });
  }

  // 🩺 ESPECIALIDAD
  if (s.paso === "especialidad") {

    mensaje = seleccionarPorNumero(s.opciones, mensaje);
    let especialidad = encontrarMejorCoincidencia(mensaje, s.opciones);

    if (!especialidad) {
      return res.json({
        reply: "❌ Especialidad no válida.",
        opciones: s.opciones
      });
    }

    s.especialidad = especialidad;
    s.paso = "doctor";

    const lista = data
      .filter(d =>
        limpiar(d.hospital) === limpiar(s.hospital) &&
        limpiar(d.especialidad) === limpiar(especialidad)
      )
      .map(d => d.doctor);

    s.opciones = lista;

    let texto = `👨‍⚕️ Doctores disponibles:\n\n`;
    lista.forEach((d, i) => texto += `${i+1}. ${d}\n`);

    return res.json({ reply: texto, opciones: lista });
  }

  // 👨‍⚕️ DOCTOR
  if (s.paso === "doctor") {

    mensaje = seleccionarPorNumero(s.opciones, mensaje);
    let doctor = encontrarMejorCoincidencia(mensaje, s.opciones);

    if (!doctor) {
      return res.json({
        reply: "❌ Doctor no válido.",
        opciones: s.opciones
      });
    }

    s.doctor = doctor;
    s.paso = "horario";

    const lista = data
      .filter(d =>
        limpiar(d.hospital) === limpiar(s.hospital) &&
        limpiar(d.especialidad) === limpiar(s.especialidad) &&
        limpiar(d.doctor) === limpiar(doctor)
      )
      .map(d => `${d.dias} - ${d.horario}`);

    if (!lista.length) {
      return res.json({ reply: "❌ No hay horarios disponibles." });
    }

    s.opciones = lista;

    let texto = `🕒 Horarios disponibles:\n\n`;
    lista.forEach((h, i) => texto += `${i+1}. ${h}\n`);

    return res.json({ reply: texto, opciones: lista });
  }

  // 🕒 HORARIO
  if (s.paso === "horario") {

    mensaje = seleccionarPorNumero(s.opciones, mensaje);
    s.horario = mensaje;
    s.paso = "confirmar";

    return res.json({
      reply:
`📋 Confirmar cita:

📍 ${s.departamento}
🏥 ${s.hospital}
🩺 ${s.especialidad}
👨‍⚕️ ${s.doctor}
🕒 ${s.horario}

¿Deseas confirmar?`,
      opciones: ["Sí", "No"]
    });
  }

  // ✅ CONFIRMAR
  if (s.paso === "confirmar") {

    delete sesiones[userId];

    if (mensaje.includes("si")) {
      return res.json({ reply: "✅ Cita agendada correctamente." });
    }

    return res.json({ reply: "❌ Cita cancelada." });
  }

  // fallback
  return res.json({
    reply: "⚠️ Error. Escribe 'Hola' para reiniciar."
  });

});

// 🚀 servidor
app.listen(3000, () => {
  console.log("🚀 Servidor en http://localhost:3000");
});