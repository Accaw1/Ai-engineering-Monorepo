# Carpeta `uis`

Esta carpeta contiene **todos los proyectos con interfaz de usuario** para el proyecto transversal de AI Engineering de la compañía — por ejemplo: un sitio web público, un frontend de panel de administración, una interfaz de ecommerce, portales para clientes, aplicaciones Streamlit/Gradio u otras herramientas sólo-frontend.

Los dos proyectos principales que se almacenan aquí son:

- **`website`** — la presencia web pública de la compañía.
- **`backoffice`** — la aplicación interna de administración. Es el lugar ideal para desarrollar múltiples soluciones dentro de un mismo proyecto: autenticación, gestión de personas, gestión de operaciones, comunicación interna y otras capacidades de back-office.

El **Backoffice de Brasaland** está en [`backoffice/`](./backoffice/README.md).
Su primera página de Operaciones permite subir CSV de incidentes, mostrar la
validación y las métricas resumidas, y descargar los resultados analizados.

El backoffice también incluye un directorio de proveedores con filtros por
país y categoría, registro, actualización de tarifas y suspensión.
Incidentes, proveedores y talento son vistas React con una barra de navegación
común y una sesión JWT persistente, incluidas las
exportaciones autenticadas de incidentes.
El backoffice Vite/React existente incluye `/login`, `/register` y un perfil
editable en `/account/profile`. Las cuentas nuevas solo tienen acceso al perfil;
las herramientas internas siguen limitadas a gerentes y administradores.
Las solicitudes protegidas envían tokens bearer; al cerrar sesión o recibir
un 401, se elimina la sesión y se vuelve al inicio de sesión. El sitio web
sigue siendo público.
La recuperación de contraseñas se integra mediante `/forgot-password`,
enlaces de `/reset-password` por correo y la ruta protegida
`/account/change-password`. Los cambios de contraseña exitosos cierran todas
las sesiones; la API utiliza Resend para los correos de recuperación.
Ambas aplicaciones React ofrecen recuperación ante errores inesperados de
visualización. El backoffice también muestra errores seguros y permite
reintentar la carga de proveedores.
El **Talent Pipeline Tracker** forma parte del [`backoffice`](./backoffice/README.md#talent-pipeline)
y gestiona las candidaturas de People & Culture mediante la API protegida de Brasaland.

El sitio público de Brasaland está en [`website/`](./website/README.md). Su
aplicación Vite/React ofrece las páginas de inicio, Brasa Points y contacto
simulado localmente con navegación compartida. Consulta su README para las
instrucciones de ejecución en Codespaces.

Organiza `uis/` por **distintas áreas de la compañía** — cada subcarpeta agrupa un ámbito diferente (por ejemplo, web pública frente a operaciones internas) e incluye su propia documentación técnica y funcional.

- **Propósito principal**: centralizar en un único lugar todas las aplicaciones frontend que dan soporte a los casos de uso de la compañía.
- **Recomendación**: documenta en este archivo (o en sub-READMEs) las aplicaciones que vayas añadiendo, su objetivo, tecnología usada y cómo ejecutarlas.

> _These instructions are also available in [English](./README.md)._
