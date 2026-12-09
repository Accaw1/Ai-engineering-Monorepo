# Carpeta `scripts`

Esta carpeta contiene **scripts auxiliares** del monorepo: automatizaciones de desarrollo, utilidades de mantenimiento, tareas repetitivas (setup, lint, migraciones, generación de datos, etc.) y tooling interno.

- **Propósito principal**: agrupar herramientas de soporte que no pertenecen a una app/agente/pipeline específico, pero facilitan el trabajo del equipo.
- **Recomendación**: documenta cada script (qué hace, parámetros, requisitos, ejemplos de uso) y procura que sean reproducibles (y seguros) en distintos entornos.

## Análisis de incidentes

Ejecuta el validador compartido de incidentes de Brasaland desde la raíz del
repositorio:

```sh
python scripts/analyze.py scripts/incidents-brasaland.csv
```

El script muestra métricas de registros, categorías, estados, validación y
satisfacción. Confirma con `y` la pregunta interactiva para crear
`results.csv`.
La entrada ilegible, el CSV inválido o un fallo de exportación se informan en
stderr con un código de salida distinto de cero. Si no hay entrada interactiva,
se omite la exportación y se muestra un aviso.
