# Carpeta `services`

Esta carpeta contiene **todos los servicios backend** (APIs y workers en segundo plano) relacionados con la compañía para el proyecto transversal de AI Engineering.

Cada subcarpeta dentro de `services/` debe corresponder a **un servicio concreto** (por ejemplo `admin-api`, `data-processor-worker`) e incluir su propia documentación técnica y funcional.

- **Propósito principal**: centralizar toda la lógica backend, APIs y consumidores de colas que dan soporte a los casos de uso de la compañía.
- **Recomendación**: documenta en este archivo (o en sub-READMEs) los servicios que vayas añadiendo, su objetivo, tecnología usada y cómo ejecutarlos.

## Proyectos

- [`api/`](./api/README.md) — servicio FastAPI centralizado. Actualmente
  ofrece validación de CSV de incidentes, métricas resumidas y exportación CSV.
- [`api/`](./api/README.md#supplier-directory) también ofrece el directorio
  de proveedores con TinyDB y su carga inicial.
- [`api/`](./api/README.md#authentication-and-accounts) ofrece autenticación
  JWT, cuentas y perfiles en TinyDB y rutas internas solo para personal.
- [`api/`](./api/README.md#supplier-directory) responde con 404 al eliminar
  un proveedor que no existe.
- [`api/`](./api/README.md#talent-pipeline-api) ofrece rutas de candidatos y
  notas solo para gerentes y administradores, con una base TinyDB inicialmente vacía.
- [`api/`](./api/README.md#password-recovery-and-change-auth-03) ofrece correos
  de recuperación con Resend, enlaces de un solo uso con vencimiento, cambios
  de contraseña verificados y revocación de sesiones. Configura la clave del
  proveedor en las variables de entorno.
- [`api/`](./api/README.md) devuelve errores estructurados y saneados, e
  informa fallos de administración y carga inicial sin exponer datos del almacenamiento.
