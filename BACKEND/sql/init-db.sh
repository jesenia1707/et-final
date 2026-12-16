#!/bin/bash
set -e

echo "========================================="
echo "Inicializando base de datos Atlas..."
echo "========================================="

sleep 2

echo "Procesando dump-atlas.sql..."

PROCESSED_DUMP="/tmp/dump-processed.sql"

grep -v "^DROP DATABASE" /tmp/dump-atlas.sql | \
grep -v "^CREATE DATABASE" | \
grep -v "^ALTER DATABASE atlas" | \
grep -v "^CREATE SCHEMA public" | \
grep -v "^ALTER SCHEMA public OWNER" | \
sed "s/\\\\connect atlas/\\\\c $POSTGRES_DB/g" | \
sed "s/\\\\connect $POSTGRES_DB/\\\\c $POSTGRES_DB/g" > "$PROCESSED_DUMP"

echo "Cargando dump procesado en la base de datos $POSTGRES_DB..."
psql -v ON_ERROR_STOP=0 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" < "$PROCESSED_DUMP"

echo "Verificando tablas creadas..."
TABLE_COUNT=$(psql -t -A --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public';")
echo "Tablas creadas: $TABLE_COUNT"

echo "Creando usuarios de demostracion (si no existen)..."
if [ -z "$SEED_ADMIN_PASSWORD" ] || [ -z "$SEED_EDITOR_PASSWORD" ]; then
  echo "ERROR: SEED_ADMIN_PASSWORD y SEED_EDITOR_PASSWORD son requeridas para crear los usuarios de demostracion."
  exit 1
fi

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v admin_pass="$SEED_ADMIN_PASSWORD" \
  -v editor_pass="$SEED_EDITOR_PASSWORD" <<'SQL'
CREATE EXTENSION IF NOT EXISTS pgcrypto;

INSERT INTO public.usuarios (nombre_usuario, contrasena_hash, correo)
SELECT 'admin', crypt(:'admin_pass', gen_salt('bf', 12)), 'admin@atlasfake.com'
WHERE NOT EXISTS (SELECT 1 FROM public.usuarios WHERE nombre_usuario = 'admin');

INSERT INTO public.usuarios (nombre_usuario, contrasena_hash, correo)
SELECT 'editor', crypt(:'editor_pass', gen_salt('bf', 12)), 'editor@atlasfake.com'
WHERE NOT EXISTS (SELECT 1 FROM public.usuarios WHERE nombre_usuario = 'editor');

INSERT INTO public.empresa_usuarios (empresa_id, usuario_id, rol_id)
SELECT 1, u.id, 1
FROM public.usuarios u
WHERE u.nombre_usuario = 'admin'
  AND NOT EXISTS (
    SELECT 1 FROM public.empresa_usuarios eu
    WHERE eu.empresa_id = 1 AND eu.usuario_id = u.id
  );

INSERT INTO public.empresa_usuarios (empresa_id, usuario_id, rol_id)
SELECT 1, u.id, 2
FROM public.usuarios u
WHERE u.nombre_usuario = 'editor'
  AND NOT EXISTS (
    SELECT 1 FROM public.empresa_usuarios eu
    WHERE eu.empresa_id = 1 AND eu.usuario_id = u.id
  );

SELECT pg_catalog.setval('public.usuarios_id_seq', GREATEST((SELECT COALESCE(MAX(id), 1) FROM public.usuarios), 1), true);
SELECT pg_catalog.setval('public.empresa_usuarios_id_seq', GREATEST((SELECT COALESCE(MAX(id), 1) FROM public.empresa_usuarios), 1), true);
SQL

echo "Usuarios de demostracion verificados."
echo "========================================="
echo "Base de datos inicializada correctamente."
echo "========================================="