const express = require("express");
const { pool } = require("../db");
const validate = require("../middleware/validate");
const {
  verificarToken,
  verificarEmpresa,
  soloAdministrador,
} = require("../middleware/verificarToken");
const { clienteSchema } = require("../validations/clients");

const router = express.Router();

router.use(verificarToken, verificarEmpresa);

const clienteFields = [
  "nombre",
  "correo",
  "telefono",
  "direccion",
  "es_empresa",
  "nombre_banco",
  "numero_cuenta",
  "titular_cuenta",
  "rut",
  "nombre_fantasia",
  "giro_actividad_economica",
  "nombre_representante",
  "cargo_representante",
  "correo_representante",
  "telefono_representante",
  "relacion_representante",
  "direccion_calle",
  "direccion_numero",
  "direccion_ciudad",
  "direccion_region",
  "sitio_web",
  "telefono_corporativo",
  "metodo_pago",
  "dia_pago",
  "moneda",
];

function valoresCliente(body) {
  return clienteFields.map((campo) => body[campo] ?? null);
}

router.post("/", validate(clienteSchema), async (req, res) => {
  try {
    const values = valoresCliente(req.body);
    const result = await pool.query(
      `INSERT INTO clientes (
        nombre, correo, telefono, direccion, es_empresa, nombre_banco, numero_cuenta, titular_cuenta,
        rut, nombre_fantasia, giro_actividad_economica,
        nombre_representante, cargo_representante, correo_representante, telefono_representante, relacion_representante,
        direccion_calle, direccion_numero, direccion_ciudad, direccion_region, sitio_web, telefono_corporativo,
        metodo_pago, dia_pago, moneda, empresa_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26)
      RETURNING *`,
      [...values, req.empresaId]
    );

    await pool.query(
      "INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)",
      [
        req.authUser.nombreUsuario,
        `CLIENTES_CREAR: creó cliente ${req.body.nombre}`,
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Error al crear cliente",
      glosa: "No fue posible crear el cliente",
    });
  }
});

router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM clientes WHERE empresa_id = $1 ORDER BY id DESC",
      [req.empresaId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Error al listar clientes",
      glosa: "No fue posible listar los clientes",
    });
  }
});

router.get("/search", async (req, res) => {
  try {
    const { name } = req.query;
    const result = await pool.query(
      "SELECT * FROM clientes WHERE nombre ILIKE $1 AND empresa_id = $2 ORDER BY nombre ASC",
      [`%${name || ""}%`, req.empresaId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Error en búsqueda",
      glosa: "No fue posible realizar la búsqueda",
    });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM clientes WHERE id=$1 AND empresa_id = $2",
      [req.params.id, req.empresaId]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ error: "No encontrado" });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Error al obtener cliente",
      glosa: "No fue posible obtener el cliente",
    });
  }
});

router.put("/:id", validate(clienteSchema), async (req, res) => {
  try {
    const values = valoresCliente(req.body);
    const setClause = clienteFields
      .map((campo, index) => `${campo}=$${index + 1}`)
      .join(", ");
    const result = await pool.query(
      `UPDATE clientes SET ${setClause} WHERE id=$${clienteFields.length + 1} AND empresa_id = $${clienteFields.length + 2} RETURNING *`,
      [...values, req.params.id, req.empresaId]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ error: "No encontrado" });

    await pool.query(
      "INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)",
      [
        req.authUser.nombreUsuario,
        `CLIENTES_ACTUALIZAR: actualizó cliente ID ${req.params.id}`,
      ]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Error al actualizar cliente",
      glosa: "No fue posible actualizar el cliente",
    });
  }
});

router.delete("/:id", soloAdministrador, async (req, res) => {
  try {
    const result = await pool.query(
      "DELETE FROM clientes WHERE id=$1 AND empresa_id = $2 RETURNING *",
      [req.params.id, req.empresaId]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ error: "No encontrado" });

    await pool.query(
      "INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)",
      [
        req.authUser.nombreUsuario,
        `CLIENTES_ELIMINAR: eliminó cliente ID ${req.params.id}`,
      ]
    );
    res.json({ deleted: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Error al eliminar cliente",
      glosa: "No fue posible eliminar el cliente",
    });
  }
});

module.exports = router;
