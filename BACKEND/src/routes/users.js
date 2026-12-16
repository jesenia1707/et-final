const express = require("express");
const {
  verificarToken,
  verificarEmpresa,
  soloAdministrador,
  hashPassword,
} = require("../middleware/verificarToken");
const { pool } = require("../db");
const validate = require("../middleware/validate");
const { loginSchema } = require("../validations/auth");
const { createUserSchema, updateUserSchema } = require("../validations/users");
const { verifyPassword } = require("../middleware/verificarToken");

const router = express.Router();

function ownerOrAdmin(req, res, next) {
  const targetId = String(req.params.id);
  if (
    Number(req.authUser.usuarioId) === Number(targetId) ||
    Number(req.authUser.rolId) === 1
  ) {
    return next();
  }
  return res.status(403).json({
    error: "Acceso denegado",
    glosa: "Solo puedes editar tu propio usuario",
  });
}

async function perteneceAEmpresa(usuarioId, empresaId) {
  const result = await pool.query(
    "SELECT id, rol_id FROM empresa_usuarios WHERE usuario_id = $1 AND empresa_id = $2",
    [usuarioId, empresaId]
  );
  return result.rows[0] || null;
}

async function loginHandler(req, res) {
  const { nombre_usuario, password } = req.body;
  try {
    const result = await pool.query(
      "SELECT id, nombre_usuario, contrasena_hash FROM usuarios WHERE nombre_usuario = $1",
      [nombre_usuario]
    );
    if (result.rows.length === 0) {
      return res.status(401).json({ error: "Credenciales inválidas" });
    }
    const user = result.rows[0];
    if (!verifyPassword(password, user.contrasena_hash)) {
      return res.status(401).json({ error: "Credenciales inválidas" });
    }

    if (!user.contrasena_hash.startsWith("$2")) {
      await pool.query(
        "UPDATE usuarios SET contrasena_hash = $1 WHERE id = $2",
        [hashPassword(password), user.id]
      );
    }

    const empresaUsuarioResult = await pool.query(
      `SELECT eu.id, eu.empresa_id, eu.rol_id, r.nombre AS rol_nombre
       FROM empresa_usuarios eu
       LEFT JOIN roles r ON r.id = eu.rol_id
       WHERE eu.usuario_id = $1
       ORDER BY eu.id DESC
       LIMIT 1`,
      [user.id]
    );
    const empresaUsuario = empresaUsuarioResult.rows[0] || {};

    const token = require("jsonwebtoken").sign(
      {
        usuarioId: user.id,
        nombreUsuario: user.nombre_usuario,
        empresaUsuarioId: empresaUsuario.id || null,
        empresaId: empresaUsuario.empresa_id || null,
        rolId: empresaUsuario.rol_id || null,
        rolNombre: empresaUsuario.rol_nombre || null,
      },
      process.env.JWT_SECRET,
      { expiresIn: "2h" }
    );

    await pool.query(
      "INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)",
      [user.nombre_usuario, "LOGIN: usuario inició sesión"]
    );

    res.json({ token });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Error en login",
      glosa: "No fue posible iniciar sesión",
    });
  }
}

router.post("/login", validate(loginSchema), loginHandler);

router.post(
  "/",
  verificarToken,
  verificarEmpresa,
  soloAdministrador,
  validate(createUserSchema),
  async (req, res) => {
    const { nombre_usuario, contrasena_hash, correo } = req.body;
    try {
      const result = await pool.query(
        "INSERT INTO usuarios (nombre_usuario, contrasena_hash, correo) VALUES ($1, $2, $3) RETURNING id, nombre_usuario, correo, created_at",
        [nombre_usuario, hashPassword(contrasena_hash), correo]
      );
      res.status(201).json(result.rows[0]);
    } catch (err) {
      console.error(err);
      res.status(500).json({
        error: "Error al crear usuario",
        glosa: "No fue posible crear el usuario",
      });
    }
  }
);

router.get("/", verificarToken, verificarEmpresa, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT DISTINCT u.id, u.nombre_usuario, u.correo, u.created_at, eu.rol_id,
              r.nombre AS rol_nombre
       FROM usuarios u
       INNER JOIN empresa_usuarios eu ON eu.usuario_id = u.id
       LEFT JOIN roles r ON r.id = eu.rol_id
       WHERE eu.empresa_id = $1
       ORDER BY u.id DESC`,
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

router.get(
  "/:id",
  verificarToken,
  verificarEmpresa,
  ownerOrAdmin,
  async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT u.id, u.nombre_usuario, u.correo, u.created_at,
                eu.rol_id, r.nombre AS rol_nombre
         FROM usuarios u
         INNER JOIN empresa_usuarios eu ON eu.usuario_id = u.id AND eu.empresa_id = $2
         LEFT JOIN roles r ON r.id = eu.rol_id
         WHERE u.id = $1`,
        [req.params.id, req.empresaId]
      );
      if (result.rows.length === 0)
        return res.status(404).json({ error: "No encontrado" });

      const usuario = result.rows[0];
      const adminCount = await pool.query(
        "SELECT COUNT(*) AS count FROM empresa_usuarios WHERE empresa_id = $1 AND rol_id = 1",
        [req.empresaId]
      );
      usuario.es_unico_administrador =
        Number(usuario.rol_id) === 1 &&
        Number(adminCount.rows[0].count) === 1;
      res.json(usuario);
    } catch (err) {
      console.error(err);
      res.status(500).json({
        error: "Error al obtener usuario",
        glosa: "No fue posible obtener el usuario",
      });
    }
  }
);

router.put(
  "/:id",
  verificarToken,
  verificarEmpresa,
  ownerOrAdmin,
  validate(updateUserSchema),
  async (req, res) => {
    const { nombre_usuario, contrasena_hash, correo, rol_id } = req.body;
    try {
      const vinculo = await perteneceAEmpresa(req.params.id, req.empresaId);
      if (!vinculo) {
        return res.status(404).json({ error: "No encontrado" });
      }

      if (rol_id !== undefined && Number(req.authUser.rolId) !== 1) {
        return res.status(403).json({
          error: "Acceso denegado",
          glosa: "Solo un administrador puede cambiar roles",
        });
      }

      if (
        rol_id !== undefined &&
        Number(req.authUser.usuarioId) === Number(req.params.id)
      ) {
        return res.status(400).json({
          error: "No se puede cambiar el rol",
          glosa: "No puedes cambiar tu propio rol",
        });
      }

      if (rol_id !== undefined && Number(vinculo.rol_id) === 1 && Number(rol_id) !== 1) {
        const adminCount = await pool.query(
          "SELECT COUNT(*) AS count FROM empresa_usuarios WHERE empresa_id = $1 AND rol_id = 1",
          [req.empresaId]
        );
        if (Number(adminCount.rows[0].count) === 1) {
          return res.status(400).json({
            error: "No se puede cambiar el rol",
            glosa: "No se puede cambiar el rol del único administrador de la empresa",
          });
        }
      }

      const updateFields = [];
      const updateValues = [];
      let paramIndex = 1;

      if (nombre_usuario !== undefined) {
        updateFields.push(`nombre_usuario=$${paramIndex++}`);
        updateValues.push(nombre_usuario);
      }
      if (contrasena_hash !== undefined) {
        updateFields.push(`contrasena_hash=$${paramIndex++}`);
        updateValues.push(hashPassword(contrasena_hash));
      }
      if (correo !== undefined) {
        updateFields.push(`correo=$${paramIndex++}`);
        updateValues.push(correo);
      }

      if (updateFields.length > 0) {
        updateValues.push(req.params.id);
        const result = await pool.query(
          `UPDATE usuarios SET ${updateFields.join(", ")} WHERE id=$${paramIndex} RETURNING id`,
          updateValues
        );
        if (result.rows.length === 0)
          return res.status(404).json({ error: "No encontrado" });
      }

      if (rol_id !== undefined) {
        await pool.query(
          "UPDATE empresa_usuarios SET rol_id = $1 WHERE usuario_id = $2 AND empresa_id = $3",
          [rol_id, req.params.id, req.empresaId]
        );
      }

      const usuarioResult = await pool.query(
        `SELECT u.id, u.nombre_usuario, u.correo, u.created_at,
                eu.rol_id, r.nombre AS rol_nombre
         FROM usuarios u
         LEFT JOIN empresa_usuarios eu ON eu.usuario_id = u.id AND eu.empresa_id = $2
         LEFT JOIN roles r ON r.id = eu.rol_id
         WHERE u.id = $1`,
        [req.params.id, req.empresaId]
      );

      await pool.query(
        "INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)",
        [
          req.authUser.nombreUsuario,
          `USUARIOS_ACTUALIZAR: actualizó usuario ID ${req.params.id}`,
        ]
      );

      res.json(usuarioResult.rows[0]);
    } catch (err) {
      console.error(err);
      res.status(500).json({
        error: "Error al actualizar usuario",
        glosa: "No fue posible actualizar el usuario",
      });
    }
  }
);

router.delete(
  "/:id",
  verificarToken,
  verificarEmpresa,
  soloAdministrador,
  async (req, res) => {
    try {
      const vinculo = await perteneceAEmpresa(req.params.id, req.empresaId);
      if (!vinculo) {
        return res.status(404).json({ error: "No encontrado" });
      }
      if (Number(vinculo.rol_id) === 1) {
        const adminCount = await pool.query(
          "SELECT COUNT(*) AS count FROM empresa_usuarios WHERE empresa_id = $1 AND rol_id = 1",
          [req.empresaId]
        );
        if (Number(adminCount.rows[0].count) === 1) {
          return res.status(400).json({
            error: "No se puede eliminar el único administrador",
          });
        }
      }

      await pool.query(
        "DELETE FROM empresa_usuarios WHERE usuario_id = $1 AND empresa_id = $2",
        [req.params.id, req.empresaId]
      );
      const result = await pool.query(
        "DELETE FROM usuarios WHERE id=$1 RETURNING id",
        [req.params.id]
      );
      if (result.rows.length === 0)
        return res.status(404).json({ error: "No encontrado" });

      await pool.query(
        "INSERT INTO auditoria (usuario_id, accion) VALUES ($1, $2)",
        [
          req.authUser.nombreUsuario,
          `USUARIOS_ELIMINAR: eliminó usuario ID ${req.params.id}`,
        ]
      );

      res.json({ deleted: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({
        error: "Error al eliminar usuario",
        glosa: "No fue posible eliminar el usuario",
      });
    }
  }
);

module.exports = router;
module.exports.loginHandler = loginHandler;
