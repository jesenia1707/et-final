const express = require("express");
const yup = require("yup");
const { pool } = require("../db");
const validate = require("../middleware/validate");
const {
  verificarToken,
  verificarEmpresa,
  soloAdministrador,
  hashPassword,
} = require("../middleware/verificarToken");
const {
  createEmpresaUsuarioSchema,
} = require("../validations/empresa_usuarios");

const updateVinculoSchema = yup.object().shape({
  rol_id: yup
    .number()
    .required("El ID del rol es requerido")
    .integer()
    .positive(),
});

const router = express.Router();

router.use(verificarToken, verificarEmpresa);

router.post(
  "/",
  soloAdministrador,
  validate(createEmpresaUsuarioSchema),
  async (req, res) => {
    const client = await pool.connect();
    try {
      const { usuario_id, rol_id, nombre_usuario, contrasena_hash, correo } =
        req.body;
      let usuarioId = usuario_id;

      await client.query("BEGIN");
      if (!usuarioId) {
        const usuarioResult = await client.query(
          "INSERT INTO usuarios (nombre_usuario, contrasena_hash, correo) VALUES ($1, $2, $3) RETURNING id",
          [nombre_usuario, hashPassword(contrasena_hash), correo]
        );
        usuarioId = usuarioResult.rows[0].id;
      }

      const vinculo = await client.query(
        "SELECT id FROM empresa_usuarios WHERE empresa_id = $1 AND usuario_id = $2",
        [req.empresaId, usuarioId]
      );
      if (vinculo.rows.length > 0) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          error: "Conflicto",
          glosa: "El usuario ya pertenece a esta empresa",
        });
      }

      const result = await client.query(
        "INSERT INTO empresa_usuarios (empresa_id, usuario_id, rol_id) VALUES ($1, $2, $3) RETURNING *",
        [req.empresaId, usuarioId, rol_id]
      );
      await client.query("COMMIT");

      await pool.query(
        "INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)",
        [
          req.authUser.nombreUsuario,
          `EMPRESA_USUARIOS_CREAR: vinculó usuario ${usuarioId} a empresa ${req.empresaId} con rol ${rol_id}`,
        ]
      );
      res.status(201).json(result.rows[0]);
    } catch (err) {
      try { await client.query("ROLLBACK"); } catch { /* ignore */ }
      console.error(err);
      res.status(500).json({
        error: "Error al crear vínculo",
        glosa: "No fue posible crear el vínculo",
      });
    } finally {
      client.release();
    }
  }
);

router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.nombre_usuario, u.correo, eu.created_at, eu.rol_id,
              r.nombre AS rol_nombre
       FROM empresa_usuarios eu
       INNER JOIN usuarios u ON u.id = eu.usuario_id
       LEFT JOIN roles r ON r.id = eu.rol_id
       WHERE eu.empresa_id = $1
       ORDER BY eu.created_at DESC`,
      [req.empresaId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Error al listar usuarios",
      glosa: "No fue posible listar los usuarios",
    });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM empresa_usuarios WHERE id=$1 AND empresa_id=$2",
      [req.params.id, req.empresaId]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ error: "No encontrado" });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Error al obtener vínculo",
      glosa: "No fue posible obtener el vínculo",
    });
  }
});

router.put(
  "/:id",
  soloAdministrador,
  validate(updateVinculoSchema),
  async (req, res) => {
    const { rol_id } = req.body;
    try {
      const actual = await pool.query(
        "SELECT * FROM empresa_usuarios WHERE id=$1 AND empresa_id=$2",
        [req.params.id, req.empresaId]
      );
      if (actual.rows.length === 0)
        return res.status(404).json({ error: "No encontrado" });

      if (Number(actual.rows[0].rol_id) === 1 && Number(rol_id) !== 1) {
        const adminCount = await pool.query(
          "SELECT COUNT(*) AS count FROM empresa_usuarios WHERE empresa_id=$1 AND rol_id=1",
          [req.empresaId]
        );
        if (Number(adminCount.rows[0].count) === 1) {
          return res.status(400).json({
            error: "No se puede cambiar el rol del único administrador",
          });
        }
      }

      const result = await pool.query(
        "UPDATE empresa_usuarios SET rol_id=$1 WHERE id=$2 AND empresa_id=$3 RETURNING *",
        [rol_id, req.params.id, req.empresaId]
      );
      await pool.query(
        "INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)",
        [
          req.authUser.nombreUsuario,
          `EMPRESA_USUARIOS_ACTUALIZAR: actualizó vínculo ID ${req.params.id}`,
        ]
      );
      res.json(result.rows[0]);
    } catch (err) {
      console.error(err);
      res.status(500).json({
        error: "Error al actualizar vínculo",
        glosa: "No fue posible actualizar el vínculo",
      });
    }
  }
);

router.delete("/:id", soloAdministrador, async (req, res) => {
  try {
    const actual = await pool.query(
      "SELECT * FROM empresa_usuarios WHERE id=$1 AND empresa_id=$2",
      [req.params.id, req.empresaId]
    );
    if (actual.rows.length === 0)
      return res.status(404).json({ error: "No encontrado" });

    if (Number(actual.rows[0].rol_id) === 1) {
      const adminCount = await pool.query(
        "SELECT COUNT(*) AS count FROM empresa_usuarios WHERE empresa_id=$1 AND rol_id=1",
        [req.empresaId]
      );
      if (Number(adminCount.rows[0].count) === 1) {
        return res.status(400).json({
          error: "No se puede eliminar el único administrador",
        });
      }
    }

    const result = await pool.query(
      "DELETE FROM empresa_usuarios WHERE id=$1 AND empresa_id=$2 RETURNING *",
      [req.params.id, req.empresaId]
    );
    await pool.query(
      "INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)",
      [
        req.authUser.nombreUsuario,
        `EMPRESA_USUARIOS_ELIMINAR: eliminó vínculo ID ${req.params.id}`,
      ]
    );
    res.json({ deleted: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Error al eliminar vínculo",
      glosa: "No fue posible eliminar el vínculo",
    });
  }
});

module.exports = router;
