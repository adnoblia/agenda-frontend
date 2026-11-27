# Agenda Frontend

Frontend de **Agenda**, un sistema de reservas multitenant para negocios con turnos (clínicas, consultorios, salas, canchas). Está construido sobre la API de [agenda-backend](../agenda-backend/README.md).

- **Stack:** Next.js 16 (App Router) · React 19 · Tailwind CSS 4 · TanStack Query · dnd-kit · Luxon · Zod · Sonner
- **Estilo:** monocromo (blanco y negro) con la paleta de acento para estados y acciones
- **Puerto de desarrollo:** `3001` (el back tiene CORS habilitado para ese origen)

---

## Índice

1. [Puesta en marcha](#1-puesta-en-marcha)
2. [Configuración](#2-configuración)
3. [Estructura del proyecto](#3-estructura-del-proyecto)
4. [Arquitectura](#4-arquitectura)
5. [Pantallas](#5-pantallas)
6. [Agenda: drag & drop](#6-agenda-drag--drop)
7. [Sesión y autenticación](#7-sesión-y-autenticación)
8. [Diseño visual](#8-diseño-visual)
9. [Estado actual](#9-estado-actual)
10. [Scripts](#10-scripts)

---

## 1. Puesta en marcha

**Requisitos:** Node.js 24, y el backend corriendo en `http://localhost:3000`.

```bash
# 1. Dependencias
npm ci

# 2. Backend (en otra terminal, en agenda-backend)
docker compose up -d --wait postgres redis
npm run migration:run
npm run start:dev

# 3. Frontend
npm run dev        # http://localhost:3001
```

Flujo de prueba rápido:

1. Abrí `http://localhost:3001` y elegí **Crear mi agenda**.
2. Creá la cuenta. Después, en **Nueva empresa**, escribí el nombre del negocio.
3. En la sección **Agenda**, creá un recurso y un servicio desde la API (`/docs` del backend), o con la pantalla de catálogo cuando esté lista.
4. Arrastrá citas para reprogramarlas o soltalas en una zona de acción.

---

## 2. Configuración

Las variables viven en `.env.local` (no se versiona):

| Variable | Valor por defecto | Para qué |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:3000/api/v1` | Base de la API del backend. Se expone al navegador. |

El backend debe incluir `http://localhost:3001` en `CORS_ORIGINS`.

---

## 3. Estructura del proyecto

```text
app/
├── layout.tsx                 # Fuentes, <html>, providers globales
├── providers.tsx              # QueryClient, SessionProvider, Toaster
├── globals.css                # Tokens de color y estilos base (Tailwind 4)
├── page.tsx                   # Landing
├── entrar/page.tsx            # Login y crear cuenta
├── nueva-empresa/page.tsx     # Onboarding: nombre del negocio
└── t/
    ├── page.tsx               # Redirige a la empresa activa o muestra invitaciones
    └── [tenantId]/
        ├── layout.tsx         # Guarda de sesión y barra lateral
        └── agenda/page.tsx    # Tablero de agenda

components/
├── agenda/
│   ├── AgendaBoard.tsx        # Tablero: consultas, DnD, grilla por recurso
│   ├── BookingBlock.tsx       # Tarjeta de cita (arrastrable y fantasma)
│   └── ActionZones.tsx        # Zonas para confirmar, completar, no-show, cancelar
└── ui/
    ├── button.tsx             # Botón con sombra que se hunde
    └── sticker.tsx            # Etiqueta de estado rotada

lib/
├── api/
│   ├── client.ts              # fetch + refresh de token + ApiError
│   ├── endpoints.ts           # Una función por endpoint del back
│   ├── errors.ts              # errorCode → mensaje en castellano
│   └── types.ts               # Tipos copiados de las interfaces del back
├── session.tsx                # Contexto de sesión (usuario y empresas)
└── time.ts                    # Helpers de fechas en la zona de la empresa
```

---

## 4. Arquitectura

### Datos

- **Server state:** TanStack Query. Las claves siguen el patrón `["calendar", tenantId, dayKey]`, `["tenant", tenantId]`, `["settings", tenantId]`, `["services", tenantId]`.
- **Estado de sesión:** `SessionProvider` (`lib/session.tsx`) expone `state` (`loading` | `anon` | `in`), con el usuario y sus membresías.
- **Sin estado global extra:** no hay Redux ni Zustand. El estado de UI vive en componentes.

### Zona horaria

Todas las horas se leen y muestran en la **zona horaria de la empresa** (`tenant.timezone`), nunca en la del navegador. Eso evita que una clínica en Buenos Aires vea horas distintas si alguien consulta desde otra zona. Los helpers están en `lib/time.ts`.

### Cliente de API

`lib/api/client.ts` concentra tres reglas del backend:

- **El refresh token rota en cada uso.** Si dos peticiones lo usan a la vez, el backend revoca toda la sesión. Por eso hay **un solo refresh en vuelo** (`refreshSession` comparte la promesa).
- **El access token vive en memoria.** El refresh token va en `localStorage` (clave `agenda.refresh`).
- **Los errores se normalizan** en `ApiError { status, errorCode, message, details }`. La UI decide qué decir según `errorCode`, no según `message`.

---

## 5. Pantallas

| Ruta | Estado | Descripción |
|---|---|---|
| `/` | Lista | Landing con llamadas a crear cuenta o entrar. |
| `/entrar` | Lista | Login y crear cuenta en la misma tarjeta. `?modo=crear` abre el registro. |
| `/nueva-empresa` | Lista | Onboarding de una pregunta. Arma el slug y detecta la zona horaria. |
| `/t` | Lista | Entra a la primera empresa activa. Si hay invitaciones, permite aceptarlas. |
| `/t/[tenantId]/agenda` | Lista | Tablero del día con drag & drop. |
| `/t/[tenantId]/horarios` | Pendiente | Pintar el horario semanal y las excepciones. |
| `/t/[tenantId]/catalogo` | Pendiente | Servicios y recursos. |
| `/t/[tenantId]/clientes` | Pendiente | Búsqueda y edición de clientes. |
| `/t/[tenantId]/equipo` | Pendiente | Personal, invitaciones y roles. |
| `/t/[tenantId]/metricas` | Pendiente | Ocupación, cancelaciones y no-show. |
| `/t/[tenantId]/ajustes` | Pendiente | Políticas de reserva. |
| `/[slug]` | Pendiente | Página pública de reservas, sin cuenta. |

Los enlaces de la barra lateral a las secciones pendientes existen, pero todavía no tienen pantalla.

---

## 6. Agenda: drag & drop

El tablero muestra **una columna por recurso** y **una fila por hora** (07:00 a 22:00). Usa [dnd-kit](https://dndkit.com).

### Reprogramar

- Arrastrá una cita **verticalmente**. La tarjeta se pega a la grilla de `slotGranularityMinutes` (de los ajustes de la empresa).
- El cambio se aplica al instante (**actualización optimista**) y se llama a `PATCH /tenants/:id/bookings/:bookingId` con el nuevo `startsAt`.
- Si el backend rechaza el cambio (`SLOT_TAKEN`, `RESCHEDULE_WINDOW_CLOSED`, etc.), la tarjeta vuelve a su lugar y aparece un aviso.
- El movimiento es **solo en el tiempo**. El backend conserva recurso y servicio, así que soltar una cita en otra columna no la mueve de recurso.

### Zonas de acción

Mientras arrastrás, aparece una barra arriba con cuatro zonas. Soltar una cita en una zona cambia su estado:

| Zona | Acción | Condición |
|---|---|---|
| ✓ Confirmar | `POST …/confirm` | Solo citas `pending`. |
| 🏁 Completar | `POST …/complete` | Solo después de la hora de inicio (si no, la zona aparece atenuada). |
| 👻 No vino | `POST …/no-show` | Solo después de la hora de inicio. |
| ✕ Cancelar | `POST …/cancel` | Siempre disponible. El backend decide si la cancelación es tardía. |

### Estados y comportamiento

| Estado | ¿Se puede arrastrar? | Aspecto |
|---|---|---|
| `hold` | Sí | Amarillo con rayas animadas |
| `pending` | Sí | Lila |
| `confirmed` | Sí | Verde lima |
| `completed` | No | Gris |
| `no_show` | No | Rojo tachado |
| `cancelled` / `expired` | No (no se muestran) | Punteado, oculto en el tablero |

La línea roja marca la hora actual cuando el día visible es hoy.

---

## 7. Sesión y autenticación

1. Al cargar la app, si hay un refresh token guardado, se valida con `GET /me`.
2. Si `/me` responde 401, se limpia la sesión y se manda a `/entrar`.
3. Cada petición privada lleva `Authorization: Bearer <accessToken>`. Si responde 401, el cliente refresca una sola vez y reintenta.
4. Al cerrar sesión se llama a `POST /auth/sign-out` y se borran los tokens.

**Permisos:** la UI todavía no oculta acciones según el rol. Confía en que el backend responda 403, y muestra "No tenés permiso para hacer eso".

---

## 8. Diseño visual

El diseño es monocromo: fondo blanco (`#fafafa`), tinta negra y bordes de 1px. El color aparece solo en los estados y en las acciones.

- **Paleta de acento:** `#ffcc5c` (reserva temporal), `#ffeead` (por confirmar), `#88d8b0` (confirmada), `#96ceb4` (completada), `#ff6f69` (no vino y acento). Los tokens están en `app/globals.css` (`@theme`).
- **Elevación:** sombras suaves (`shadow-card`, `shadow-lift`). Los botones se hunden 4px al apretarlos.
- **Tipografía:** Space Grotesk para textos y títulos, JetBrains Mono para horas, precios y etiquetas (`next/font`).
- **Stickers:** los estados se muestran como etiquetas pequeñas con el color del estado (`components/ui/sticker.tsx`).
- **Modo oscuro:** invierte la base a negro, con tokens (`:root[data-theme="dark"]` y `prefers-color-scheme`).
- **Movimiento reducido:** la animación de las rayas de los holds se apaga con `prefers-reduced-motion`.

---

## 9. Estado actual

### Funciona

- Login, crear cuenta, restauración de sesión y refresh.
- Onboarding de una empresa.
- Agenda por día con columnas por recurso, línea de "ahora" y reprogramación por drag & drop.
- Zonas de acción (confirmar, completar, no-show, cancelar).
- Mensajes de error en castellano según `errorCode`.

### Pendiente

- Página pública de reservas (`/[slug]`), con la búsqueda de huecos y el hold.
- Bandeja de "nueva cita" para crear citas de mostrador arrastrando servicios a la grilla.
- Sombreado de horas cerradas y excepciones en la agenda.
- Vista semana.
- Pantallas de horarios, catálogo, clientes, equipo, métricas y ajustes.
- Control de permisos en la UI.

### Problemas conocidos

- **`npm run build` falla** en este entorno durante el prerender, con `Cannot read properties of null (reading 'useContext')`. `next.config.ts` tiene `cacheComponents: true`, que fuerza el prerender de todas las rutas. El modo desarrollo (`npm run dev`) funciona normalmente. Pendiente de decidir si se desactiva `cacheComponents`.
- La agenda usa una ventana fija de 07:00 a 22:00. Las citas fuera de esa ventana no se ven.

---

## 10. Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo en `http://localhost:3001`. |
| `npm run build` | Build de producción. Ver [problemas conocidos](#9-estado-actual). |
| `npm run start` | Sirve el build de producción. |
| `npm run lint` | ESLint con las reglas de Next. |
| `npx tsc --noEmit` | Chequeo de tipos. |
# agenda-frontend
