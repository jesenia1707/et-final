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
  const { nombre } = req.body;
  if (!nombre || typeof nombre !== "string" || nombre.trim().length < 2) {
    return res.status(400).json({ error: "Nombre de rol inválido" });
  }
  try {
    const result = await pool.query(
      "INSERT INTO roles (nombre) VALUES ($1) RETURNING *",
      [nombre.trim()]
    );
    await pool.query(
      "INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)",
      [req.authUser.nombreUsuario, `ROLES_CREAR: creó rol ${nombre}`]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Error al crear rol",
      glosa: "No fue posible crear el rol",
    });
  }
});

router.get("/", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM roles ORDER BY id DESC");
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Error al listar roles",
      glosa: "No fue posible listar los roles",
    });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM roles WHERE id=$1", [
      req.params.id,
    ]);
    if (result.rows.length === 0)
      return res.status(404).json({ error: "No encontrado" });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Error al obtener rol",
      glosa: "No fue posible obtener el rol",
    });
  }
});

router.put("/:id", soloAdministrador, async (req, res) => {
  const { nombre } = req.body;
  if (!nombre || typeof nombre !== "string" || nombre.trim().length < 2) {
    return res.status(400).json({ error: "Nombre de rol inválido" });
  }
  if (Number(req.params.id) <= 2) {
    return res.status(403).json({
      error: "Acceso denegado",
      glosa: "Los roles del sistema no pueden modificarse",
    });
  }
  try {
    const result = await pool.query(
      "UPDATE roles SET nombre=$1 WHERE id=$2 RETURNING *",
      [nombre.trim(), req.params.id]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ error: "No encontrado" });

    await pool.query(
      "INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)",
      [
        req.authUser.nombreUsuario,
        `ROLES_ACTUALIZAR: actualizó rol ID ${req.params.id}`,
      ]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Error al actualizar rol",
      glosa: "No fue posible actualizar el rol",
    });
  }
});

router.delete("/:id", soloAdministrador, async (req, res) => {
  if (Number(req.params.id) <= 2) {
    return res.status(403).json({
      error: "Acceso denegado",
      glosa: "Los roles del sistema no pueden eliminarse",
    });
  }
  try {
    const result = await pool.query(
      "DELETE FROM roles WHERE id=$1 RETURNING *",
      [req.params.id]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ error: "No encontrado" });

    await pool.query(
      "INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)",
      [
        req.authUser.nombreUsuario,
        `ROLES_ELIMINAR: eliminó rol ID ${req.params.id}`,
      ]
    );
    res.json({ deleted: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Error al eliminar rol",
      glosa: "No fue posible eliminar el rol",
    });
  }
});

module.exports = router;
