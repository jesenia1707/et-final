require("dotenv").config();

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET no está configurado");
}

function verificarToken(req, res, next) {
  const authorization = req.headers.authorization;

  if (!authorization || !authorization.startsWith("Bearer ")) {
    return res.status(401).json({ error: "No autorizado" });
  }

  try {
    const token = authorization.split(" ")[1];
    const decoded = jwt.verify(token, JWT_SECRET);

    if (!decoded || !decoded.usuarioId) {
      return res.status(401).json({ error: "Token inválido" });
    }

    req.authUser = decoded;
    req.usuario = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ error: "Token inválido o expirado" });
  }
}

function verificarEmpresa(req, res, next) {
  if (!req.authUser || !req.authUser.empresaId) {
    return res.status(403).json({
      error: "Acceso denegado",
      glosa: "El usuario no tiene una empresa asociada",
    });
  }
  req.empresaId = req.authUser.empresaId;
  next();
}

function soloAdministrador(req, res, next) {
  if (Number(req.authUser?.rolId) !== 1) {
    return res.status(403).json({
      error: "Acceso denegado",
      glosa: "Se requiere rol de administrador",
    });
  }
  next();
}

module.exports = {
  verificarToken,
  verificarEmpresa,
  soloAdministrador,
  hashPassword: (password) => bcrypt.hashSync(password, 12),
  verifyPassword: (password, hash) => {
    if (!password || !hash) return false;
    if (typeof hash === "string" && hash.startsWith("$2")) {
      return bcrypt.compareSync(password, hash);
    }
    return password === hash;
  },
};
