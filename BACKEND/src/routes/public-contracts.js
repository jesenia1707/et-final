const express = require("express");
const crypto = require("crypto");
const { pool } = require("../db");
const { verifyPassword } = require("../middleware/verificarToken");
const { pathSafeFilename } = require("../utils/files");

const router = express.Router();
const sessions = new Map();
const SESSION_TTL_MS = 30 * 60 * 1000;

function crearSesion(contratoId) {
  const sessionToken = crypto.randomBytes(32).toString("hex");
  sessions.set(sessionToken, {
    contratoId,
    expira: Date.now() + SESSION_TTL_MS,
  });
  return sessionToken;
}

function sesionValida(sessionToken, contratoId) {
  const session = sessions.get(sessionToken);
  if (!session) return false;
  if (session.expira < Date.now() || String(session.contratoId) !== String(contratoId)) {
    sessions.delete(sessionToken);
    return false;
  }
  return true;
}

function obtenerSesion(req) {
  return (
    req.headers["x-share-session"] ||
    req.query.sessionToken ||
    ""
  );
}

async function verificarContrato(token, password, res) {
  const result = await pool.query(
    `SELECT c.id, c.titulo, c.descripcion, c.fecha_inicio, c.fecha_fin,
            c.share_password_hash, c.share_enabled, cl.nombre AS cliente_nombre
     FROM contratos c
     INNER JOIN clientes cl ON cl.id = c.cliente_id
     WHERE c.share_token = $1`,
    [token]
  );

  if (result.rows.length === 0) {
    res.status(404).json({
      error: "Contrato no encontrado",
      glosa: "El enlace compartido no es válido o ha sido desactivado",
    });
    return null;
  }

  const contrato = result.rows[0];
  if (!contrato.share_enabled) {
    res.status(403).json({
      error: "Enlace desactivado",
      glosa: "Este enlace compartido ha sido desactivado",
    });
    return null;
  }

  if (!verifyPassword(password, contrato.share_password_hash)) {
    res.status(401).json({
      error: "Contraseña incorrecta",
      glosa: "La contraseña proporcionada no es correcta",
    });
    return null;
  }

  return contrato;
}

router.post("/:token/verify", async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body;

    if (!password) {
      return res.status(400).json({
        error: "Contraseña requerida",
        glosa: "Debe proporcionar una contraseña",
      });
    }

    const contrato = await verificarContrato(token, password, res);
    if (!contrato) return;

    res.json({
      sessionToken: crearSesion(contrato.id),
      id: contrato.id,
      titulo: contrato.titulo,
      descripcion: contrato.descripcion,
      fecha_inicio: contrato.fecha_inicio,
      fecha_fin: contrato.fecha_fin,
      cliente_nombre: contrato.cliente_nombre,
      verified: true,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Error al verificar contraseña",
      glosa: "No fue posible verificar la contraseña",
    });
  }
});

router.get("/:token/files", async (req, res) => {
  try {
    const { token } = req.params;
    const sessionToken = obtenerSesion(req);

    const contratoResult = await pool.query(
      "SELECT id FROM contratos WHERE share_token = $1 AND share_enabled = true",
      [token]
    );
    if (contratoResult.rows.length === 0) {
      return res.status(404).json({ error: "Enlace no válido" });
    }
    if (!sesionValida(sessionToken, contratoResult.rows[0].id)) {
      return res.status(401).json({ error: "Sesión de acceso requerida" });
    }

    const docs = await pool.query(
      "SELECT id, nombre_archivo, created_at FROM documentos_contrato WHERE contract_id=$1 ORDER BY created_at DESC",
      [contratoResult.rows[0].id]
    );
    res.json(docs.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Error al obtener archivos",
      glosa: "No fue posible obtener los archivos",
    });
  }
});

router.get("/:token/file/:fileId", async (req, res) => {
  try {
    const { token, fileId } = req.params;
    const sessionToken = obtenerSesion(req);

    const contratoResult = await pool.query(
      "SELECT id FROM contratos WHERE share_token = $1 AND share_enabled = true",
      [token]
    );
    if (contratoResult.rows.length === 0) {
      return res.status(404).json({ error: "Enlace no válido" });
    }
    if (!sesionValida(sessionToken, contratoResult.rows[0].id)) {
      return res.status(401).json({ error: "Sesión de acceso requerida" });
    }

    const doc = await pool.query(
      "SELECT document, nombre_archivo FROM documentos_contrato WHERE id=$1 AND contract_id=$2",
      [fileId, contratoResult.rows[0].id]
    );
    if (doc.rows.length === 0) {
      return res.status(404).json({ error: "Archivo no encontrado" });
    }

    const buffer = doc.rows[0].document;
    const nombreArchivo = pathSafeFilename(doc.rows[0].nombre_archivo || "contrato.pdf");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Disposition", `attachment; filename="${nombreArchivo}"`);
    res.send(buffer);
  } catch (err) {
    console.error(err);
    res.status(500).json({
      error: "Error al obtener archivo",
      glosa: "No fue posible obtener el archivo",
    });
  }
});

module.exports = router;
