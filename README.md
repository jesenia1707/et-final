# Bienvenido/a

Este proyecto fue desarrollado para la asignatura ISY1102 - Calidad y seguridad en el desarrollo de software. Incluye un frontend y un backend del caso A: "Sistema de Gestión Atlas".

El sistema permite a usuarios registrados por empresas gestionar clientes, contratos, documentos, usuarios, roles y auditoría.

## Estructura

```
root
	|/BACKEND
	|/FRONTEND
	|.env
	|.env.example
	|.gitignore
	|docker-compose.yml
	|package.json
	|README.md
```

## Configuración

Copia `.env.example` como `.env` y reemplaza los valores requeridos antes de iniciar el sistema. No subas el archivo `.env` al repositorio.

Variables principales:

1. `JWT_SECRET`: llave para firmar los tokens de sesión.
2. `SEED_ADMIN_PASSWORD`: contraseña para crear el usuario de demostración `admin` en la inicialización de la base de datos.
3. `SEED_EDITOR_PASSWORD`: contraseña para crear el usuario de demostración `editor` en la inicialización de la base de datos.
4. `PORT_POSTGRES`: puerto expuesto de PostgreSQL.
5. `PORT_BACKEND`: puerto expuesto de la API.
6. `PORT_FRONTEND`: puerto expuesto del frontend.

Para ejecutar backend y frontend por separado:

1. `npm install` en la raíz.
2. `npm run start-backend` en una terminal.
3. `npm run start-frontend` en otra terminal.

También puedes ejecutar `npm start`, que inicia ambos servicios simultáneamente.

## Inicialización con Docker

1. Define `JWT_SECRET`, `SEED_ADMIN_PASSWORD` y `SEED_EDITOR_PASSWORD` en tu `.env` (sin valores por defecto en archivos versionados).
2. Ejecuta `docker-compose up -d` desde la raíz del proyecto.
3. El frontend estará disponible en `http://localhost:3351` o el puerto configurado en `.env`.
4. El backend estará disponible en `http://localhost:4451` o el puerto configurado en `.env`.
5. PostgreSQL estará disponible en `localhost`, puerto `15433`, base de datos `atlas`.

La inicialización crea los usuarios de demostración (`admin` y `editor`) de forma idempotente usando las contraseñas definidas en el entorno y almacena solo hashes bcrypt. Las contraseñas no se publican en el código ni en esta documentación.