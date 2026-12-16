const express = require("express");
const { pool } = require("../db");
const validate = require("../middleware/validate");
const {
  verificarToken,
  verificarEmpresa,
  hashPassword,
} = require("../middleware/verificarToken");
const {
  createEmpresaSchema,
  createEmpresaConUsuarioSchema,
  updateEmpresaSchema,
} = require("../validations/empresas");
const yup = require("yup");
const { fields: empresaFields } = updateEmpresaSchema;

const router = express.Router();

router.post("/", async (req, res) => {
  try {
    const tieneUsuario = Boolean(req.body.usuario && req.body.empresa);
    const schema = tieneUsuario
      ? createEmpresaConUsuarioSchema
      : createEmpresaSchema;
    const datos = await schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (tieneUsuario) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const usuarioResult = await client.query(
          "INSERT INTO usuarios (nombre_usuario, contrasena_hash, correo) VALUES ($1, $2, $3) RETURNING id, nombre_usuario, correo, created_at",
          [
            datos.usuario.nombre_usuario,
            hashPassword(datos.usuario.contrasena_hash),
            datos.usuario.correo,
          ]
        );
        const empresaResult = await client.query(
          "INSERT INTO empresas (nombre, direccion, telefono, correo) VALUES ($1, $2, $3, $4) RETURNING *",
          [
            datos.empresa.nombre,
            datos.empresa.direccion ?? null,
            datos.empresa.telefono ?? null,
            datos.empresa.correo,
          ]
        );
        await client.query(
          "INSERT INTO empresa_usuarios (empresa_id, usuario_id, rol_id) VALUES ($1, $2, $3)",
          [empresaResult.rows[0].id, usuarioResult.rows[0].id, 1]
        );
        await client.query("COMMIT");
        return res.status(201).json({
          usuario: usuarioResult.rows[0],
          empresa: empresaResult.rows[0],
        });
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    }

    const result = await pool.query(
      "INSERT INTO empresas (nombre, direccion, telefono, correo) VALUES ($1, $2, $3, $4) RETURNING *",
      [
        datos.nombre,
        datos.direccion ?? null,
        datos.telefono ?? null,
        datos.correo,
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.name === "ValidationError") {
      return res.status(400).json({
        error: "Error de validación",
        glosa: "Los datos proporcionados no son válidos",
        detalles: err.inner.map((item) => ({
          field: item.path,
          message: item.message,
        })),
      });
    }
    console.error(err);
    res.status(500).json({
      error: "Error al crear empresa",
      glosa: "No fue posible crear la empresa",
    });
  }
});

router.get("/", verificarToken, verificarEmpresa, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM empresas WHERE id = $1",
      [req.empresaId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Error al listar empresas",
      glosa: "No fue posible listar las empresas",
    });
  }
});

router.get("/:id", verificarToken, verificarEmpresa, async (req, res) => {
  try {
    if (String(req.params.id) !== String(req.empresaId)) {
      return res.status(403).json({ error: "Acceso denegado" });
    }
    const result = await pool.query("SELECT * FROM empresas WHERE id=$1", [
      req.params.id,
    ]);
    if (result.rows.length === 0)
      return res.status(404).json({ error: "No encontrado" });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Error al obtener empresa",
      glosa: "No fue posible obtener la empresa",
    });
  }
});

router.put(
  "/:id",
  verificarToken,
  verificarEmpresa,
  async (req, res) => {
    if (String(req.params.id) !== String(req.empresaId)) {
      return res.status(403).json({ error: "Acceso denegado" });
    }
    try {
      const datos = await yup
        .object(empresaFields)
        .validate(req.body, { abortEarly: false, stripUnknown: true });
      const result = await pool.query(
        "UPDATE empresas SET nombre=$1, direccion=$2, telefono=$3, correo=$4 WHERE id=$5 RETURNING *",
        [
          datos.nombre,
          datos.direccion ?? null,
          datos.telefono ?? null,
          datos.correo,
          req.params.id,
        ]
      );
      if (result.rows.length === 0)
        return res.status(404).json({ error: "No encontrado" });

      await pool.query(
        "INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)",
        [
          req.authUser.nombreUsuario,
          `EMPRESAS_ACTUALIZAR: actualizó empresa ID ${req.params.id}`,
        ]
      );
      res.json(result.rows[0]);
    } catch (err) {
      if (err.name === "ValidationError") {
        return res.status(400).json({
          error: "Error de validación",
          glosa: "Los datos proporcionados no son válidos",
        });
      }
      console.error(err);
      res.status(500).json({
        error: "Error al actualizar empresa",
        glosa: "No fue posible actualizar la empresa",
      });
    }
  }
);

router.delete("/:id", verificarToken, verificarEmpresa, async (req, res) => {
  if (String(req.params.id) !== String(req.empresaId)) {
    return res.status(403).json({ error: "Acceso denegado" });
  }
  return res.status(403).json({
    error: "Acceso denegado",
    glosa: "La eliminación de empresas requiere aprobación del administrador del sistema",
  });
});

module.exports = router;
