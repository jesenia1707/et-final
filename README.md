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

Copia `.env.example` como `.env` y reemplaza `JWT_SECRET` por un valor aleatorio largo antes de iniciar el sistema. No subas el archivo `.env` al repositorio.

Variables principales:

1. `JWT_SECRET`: llave para firmar los tokens de sesión.
2. `PORT_POSTGRES`: puerto expuesto de PostgreSQL.
3. `PORT_BACKEND`: puerto expuesto de la API.
4. `PORT_FRONTEND`: puerto expuesto del frontend.

Para ejecutar backend y frontend por separado:

1. `npm install` en la raíz.
2. `npm run start-backend` en una terminal.
3. `npm run start-frontend` en otra terminal.

También puedes ejecutar `npm start`, que inicia ambos servicios simultáneamente.

## Inicialización con Docker

1. Ejecuta `docker-compose up -d` desde la raíz del proyecto.
2. El frontend estará disponible en `http://localhost:3351` o el puerto configurado en `.env`.
3. El backend estará disponible en `http://localhost:4451` o el puerto configurado en `.env`.
4. PostgreSQL estará disponible en `localhost`, puerto `15433`, base de datos `atlas`.

Las contraseñas iniciales de los usuarios de demostración deben obtenerse del administrador del sistema; no se publican en el código ni en esta documentación.
