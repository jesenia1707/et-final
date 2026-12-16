const express = require("express");
const { pool } = require("../db");
const {
  verificarToken,
  verificarEmpresa,
  soloAdministrador,
} = require("../middleware/verificarToken");

const router = express.Router();

router.use(verificarToken, verificarEmpresa);

router.post("/", soloAdministrador, async (req, res) => {
  const { accion, detalles } = req.body;
  if (!accion || typeof accion !== "string") {
    return res.status(400).json({ error: "La acción es requerida" });
  }
  try {
    const actionText = detalles ? `${accion}: ${detalles}` : accion;
    const result = await pool.query(
      "INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2) RETURNING *",
      [req.authUser.nombreUsuario, actionText]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Error al registrar log",
      glosa: "No fue posible registrar el evento",
    });
  }
});

router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT a.* FROM auditoria a
       INNER JOIN usuarios u ON u.nombre_usuario = a.usuario_id
       INNER JOIN empresa_usuarios eu ON eu.usuario_id = u.id
       WHERE eu.empresa_id = $1
       ORDER BY a.id DESC`,
      [req.empresaId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Error al listar logs",
      glosa: "No fue posible listar los eventos",
    });
  }
});

module.exports = router;
