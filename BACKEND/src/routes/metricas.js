const express = require("express");
const { pool } = require("../db");
const {
  verificarToken,
  verificarEmpresa,
} = require("../middleware/verificarToken");

const router = express.Router();

router.use(verificarToken, verificarEmpresa);

function fechaLocalISO(fecha) {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

function sumarDias(fecha, dias) {
  const copia = new Date(fecha);
  copia.setDate(copia.getDate() + dias);
  return copia;
}

function diasEntreFechas(fecha1, fecha2) {
  const inicio = new Date(`${fecha1}T00:00:00`);
  const fin = new Date(`${fecha2}T00:00:00`);
  return Math.ceil((fin - inicio) / (1000 * 60 * 60 * 24));
}

router.get("/", async (req, res) => {
  try {
    const hoy = new Date();
    const hoyFormateado = fechaLocalISO(hoy);
    const fecha15DiasFormateada = fechaLocalISO(sumarDias(hoy, 15));
    const fecha30DiasFormateada = fechaLocalISO(sumarDias(hoy, 30));

    const contratosProximosAVencerResult = await pool.query(
      `SELECT c.id, c.fecha_fin, cl.nombre AS cliente
       FROM contratos c
       INNER JOIN clientes cl ON cl.id = c.cliente_id
       WHERE cl.empresa_id = $1 AND c.fecha_fin >= $2 AND c.fecha_fin <= $3
       ORDER BY c.fecha_fin ASC
       LIMIT 10`,
      [req.empresaId, hoyFormateado, fecha30DiasFormateada]
    );

    const contratosProximosAVencer = contratosProximosAVencerResult.rows.map(
      (contrato) => ({
        id: contrato.id,
        cliente: contrato.cliente,
        fechaVencimiento: contrato.fecha_fin,
        diasRestantes: diasEntreFechas(hoyFormateado, contrato.fecha_fin),
      })
    );

    const contratosVencidosResult = await pool.query(
      `SELECT c.id, c.fecha_fin, cl.nombre AS cliente
       FROM contratos c
       INNER JOIN clientes cl ON cl.id = c.cliente_id
       WHERE cl.empresa_id = $1 AND c.fecha_fin < $2
       ORDER BY c.fecha_fin DESC
       LIMIT 10`,
      [req.empresaId, hoyFormateado]
    );

    const contratosVencidos = contratosVencidosResult.rows.map((contrato) => ({
      id: contrato.id,
      cliente: contrato.cliente,
      fechaVencimiento: contrato.fecha_fin,
      diasVencidos: Math.abs(
        diasEntreFechas(contrato.fecha_fin, hoyFormateado)
      ),
    }));

    const totalUsuariosResult = await pool.query(
      "SELECT COUNT(*) as total FROM empresa_usuarios WHERE empresa_id = $1",
      [req.empresaId]
    );
    const totalClientesResult = await pool.query(
      "SELECT COUNT(*) as total FROM clientes WHERE empresa_id = $1",
      [req.empresaId]
    );
    const contratos15DiasResult = await pool.query(
      `SELECT COUNT(*) as total
       FROM contratos c
       INNER JOIN clientes cl ON cl.id = c.cliente_id
       WHERE cl.empresa_id = $1 AND c.fecha_fin >= $2 AND c.fecha_fin <= $3`,
      [req.empresaId, hoyFormateado, fecha15DiasFormateada]
    );
    const contratos30DiasResult = await pool.query(
      `SELECT COUNT(*) as total
       FROM contratos c
       INNER JOIN clientes cl ON cl.id = c.cliente_id
       WHERE cl.empresa_id = $1 AND c.fecha_fin >= $2 AND c.fecha_fin <= $3`,
      [req.empresaId, hoyFormateado, fecha30DiasFormateada]
    );

    res.json({
      contratosProximosAVencer,
      contratosVencidos,
      metricas: {
        totalUsuarios: parseInt(totalUsuariosResult.rows[0].total),
        totalClientes: parseInt(totalClientesResult.rows[0].total),
        contratos15Dias: parseInt(contratos15DiasResult.rows[0].total),
        contratos30Dias: parseInt(contratos30DiasResult.rows[0].total),
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Error al obtener métricas",
      glosa: "No fue posible obtener las métricas",
    });
  }
});

module.exports = router;
