# DICCIONARIO DE DATOS - PLAN_ANUAL_AUDITORIA_CRUD

## Información General

Título: Diccionario de Datos - PLAN_ANUAL_AUDITORIA_CRUD
Base de Datos: MongoDB
ODM: Mongoose
Framework: NestJS
Versión: 2.0
Fecha: 2026-12-02
Revisado contra los schemas de `src/` en `develop` (issue udistrital/sisifo_documentacion#927)

Convenciones:

- **Requerido.** En las colecciones desde `plan_auditoria` hasta `observacion`, y en `ejecutor_dependencia` y `ejecutor_plan`, coincide con `required` del schema de Mongoose. Desde `plan_mejoramiento` hasta `auditoria_externa_hallazgo` ningún campo es `required: true` en el schema: allí «Sí» es orientativo (campo que el cliente o el MID deben enviar, según el DTO de Swagger o las validaciones del MID). Los campos que el CRUD llena solo al crear (`activo`, `fecha_creacion`, `fecha_modificacion` y, en los historiales de estado, `actual` y `fecha_ejecucion_estado`) se marcan «No». El CRUD no valida los DTO.
- **Campo paramétrico.** Id de un parámetro del servicio de parámetros (por ejemplo estados, tipos, vigencias, macroprocesos). Los ids de dependencias son de Oikos («Campo Oikos»). `usuario_id`, `auditor_id` y similares son el id del tercero en el servicio Terceros.
- **`estado_id` en el padre.** En `auditoria_padre`, `auditoria`, `plan_mejoramiento`, `accion_mejora` y `auditoria_externa` es una copia del estado vigente de su colección de historial; el CRUD la actualiza al registrar un nuevo estado.
- **Borrado lógico.** Todos los DELETE ponen `activo = false`. En los historiales de estado, `actual = true` marca el único registro vigente.
- **Campos de fecha.** `fecha_creacion` y `fecha_modificacion` los fija el CRUD (los timestamps `createdAt`/`updatedAt` sólo existen donde se indica).

---

## Colecciones

### plan_auditoria

Plan maestro de auditoría que define objetivos, alcance, criterios y recursos.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| objetivo | String | No | Objetivo general del plan |
| alcance | String | No | Alcance y límites |
| criterio | String | No | Criterios de evaluación |
| recurso | String | No | Descripción de recursos |
| creado_por_id | Number | No | ID del tercero que creó el plan |
| vigencia_id | Number | Sí | ID del parámetro de la vigencia (año fiscal) del plan (OBLIGATORIO). Sólo puede haber un plan activo por vigencia (lo valida el servicio, no hay índice) |

Campo paramétrico: vigencia_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| aprobado_jefe_dependencia | Boolean | No | Legado, sin uso en el MID ni en el MF: la aprobación del jefe se registra en `plan_estado` |
| jefe_dependencia_id | Number | No | Legado, sin uso: tercero que aprobó como jefe |
| aprobado_secretario_tecnico | Boolean | No | Legado, sin uso: la aprobación del secretario se registra en `plan_estado` |
| secretario_tecnico_id | Number | No | Legado, sin uso: tercero que aprobó como secretario |
| auditorias | Array[ObjectId] | No | Ids de las `auditoria_padre` del plan (copia que mantiene el servicio de gestión al crear o eliminar auditorías) |
| activo | Boolean | No | Indicador de estado activo |
| fecha_creacion | Date | No | Fecha de creación |
| fecha_modificacion | Date | No | Fecha de última actualización |

Relaciones: 1:N plan_estado, 1:N auditoria_padre, 1:N auditoria, 1:N documento, 1:N notificacion_registro

---

### plan_estado

Historial de estados de cada plan de auditoría.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| plan_auditoria_id | ObjectId | No | Referencia a plan_auditoria |
| usuario_id | Number | No | ID del tercero que cambió el estado |
| usuario_rol | String | No | Código del rol con el que actuó |
| observacion | String | No | Motivo o comentario del cambio de estado |
| actual | Boolean | No | Indica el único registro vigente del historial (lo fija el CRUD al registrar un estado) |
| estado_id | Number | No | ID del estado (parámetro) |

Campo paramétrico: estado_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| fecha_ejecucion_estado | Date | No | Fecha de ejecución del cambio |
| activo | Boolean | No | Indicador de estado activo |

Relaciones: N:1 plan_auditoria

---

### auditoria_padre

Auditoría padre que contiene múltiples auditorías hijas.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| plan_auditoria_id | ObjectId | No | Referencia a plan_auditoria |
| titulo | String | No | Título de la auditoría; en el PAA es la «actividad» programada |
| tipo_evaluacion_id | Number | No | Tipo de evaluación: auditoría interna, seguimiento o informe |

Campo paramétrico: tipo_evaluacion_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| cronograma_id | Array[Number] | No | IDs de los parámetros de los meses en que se programa la auditoría |

Campo paramétrico: cronograma_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| estado_id | Number | No | Copia del estado vigente de `auditoria_padre_estado` |

Campo paramétrico: estado_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| vigencia_id | Number | No | ID del parámetro de la vigencia (año fiscal) |

Campo paramétrico: vigencia_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| macroproceso_id | Array[Number] | No | IDs de los macroprocesos que cubre la auditoría |

Campo paramétrico: macroproceso_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| proceso_id | Array[Number] | No | IDs de los procesos que cubre la auditoría |

Campo paramétrico: proceso_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| dependencia_id | Array[Number] | No | IDs (Oikos) de las dependencias auditadas (Default: []) |

Campo Oikos: dependencia_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| cantidad_auditorias | Number | No | Cantidad de auditorías hijas que se programan; actúa como tope para la generación |
| activo | Boolean | No | Indicador de estado activo |
| fecha_creacion | Date | No | Fecha de creación |
| fecha_modificacion | Date | No | Fecha de última actualización |
| fecha_eliminacion | Date | No | Fecha de eliminación lógica; sólo la escribe el servicio de gestión al eliminar auditorías (el DELETE normal sólo pone `activo = false`) |

Las auditorías especiales (vigencia sin PAA) se registran con `plan_auditoria_id` nulo.

Relaciones: N:1 plan_auditoria (opcional: nulo en auditorías especiales), 1:N auditoria_padre_estado, 1:N auditoria

---

### auditoria_padre_estado

Historial de estados de auditorías padre.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| auditoria_padre_id | ObjectId | No | Referencia a auditoria_padre |
| usuario_id | Number | No | ID del tercero que cambió el estado (nulo en los estados automáticos) |
| usuario_rol | String | No | Código del rol con el que actuó (nulo en los estados automáticos) |
| observacion | String | No | Motivo o comentario del cambio. Cuando el registro lo crea el CRUD al crear o actualizar la `auditoria_padre` con un `estado_id` nuevo, el texto es fijo: «Estado inicial» o «Cambio de estado» |
| actual | Boolean | No | Indica el único registro vigente del historial |
| estado_id | Number | No | ID del estado (parámetro); el CRUD lo copia a `auditoria_padre.estado_id` |

Campo paramétrico: estado_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| fase_id | String | No | Fase del proceso: texto fijo (PROGRAMACION, PLANEACION, EJECUCION PRELIMINAR, EJECUCION FINAL, PLAN DE MEJORAMIENTO); puede ser nulo en estados iniciales |

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| fecha_ejecucion_estado | Date | No | Fecha de ejecución |
| activo | Boolean | No | Indicador de estado activo |

Relaciones: N:1 auditoria_padre

---

### auditoria

Auditoría individual con detalles específicos de ejecución.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| plan_auditoria_id | ObjectId | No | Referencia a plan_auditoria |
| auditoria_padre_id | ObjectId | No | Referencia a auditoria_padre |
| cronograma_id | Array[Number] | No | IDs de los parámetros de los meses en que se programa la auditoría |

Campo paramétrico: cronograma_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| estado_id | Number | No | Copia del estado vigente de `auditoria_estado` |

Campo paramétrico: estado_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| consecutivo_no_auditoria | Number | No | Número de la auditoría (o seguimiento) que se digita manualmente en Planeación; es un segmento del `no_accion` (VIGENCIA-No.AUDITORIA-No.HALLAZGO-CONSECUTIVO) y sale en el informe y el plan |
| vigencia_id | Number | Sí | ID del parámetro de la vigencia (año fiscal) (OBLIGATORIO) |

Campo paramétrico: vigencia_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| consecutivo_OCI | String | No | Consecutivo OCI de la auditoría; se usa en los nombres de documentos y plantillas |
| consecutivo_IE | String | No | Sin uso: el campo está comentado en los formularios y el MID no lo lee; el significado de «IE» no está confirmado (ver Observaciones para el Product Owner) |
| subtitulo | String | No | Subtítulo de la auditoría; en las de tipo informe es el mes |
| fecha_inicio | Date | No | Inicio planeado de la ejecución de la auditoría |
| fecha_fin | Date | No | Fin planeado de la ejecución de la auditoría |
| objetivo | String | No | Objetivos específicos |
| alcance | String | No | Alcance específico |
| criterio | String | No | Criterios de evaluación |
| rec_tecnologico | String | No | Recursos tecnológicos (van al programa de trabajo) |
| rec_humano | String | No | Recursos humanos (van al programa de trabajo) |
| rec_fisico | String | No | Recursos físicos (van al programa de trabajo) |
| tema | String | No | Texto del tema de la auditoría; no es la colección `tema` |
| correo_complementario | Array[Object] | No | Un correo adicional por dependencia auditada, `[{dependencia_id, correo}]`, usado en las notificaciones |
| activo | Boolean | No | Indicador de estado activo |
| fecha_creacion | Date | No | Fecha de creación |
| fecha_modificacion | Date | No | Fecha de última actualización |

Relaciones: N:1 plan_auditoria, N:1 auditoria_padre, 1:N auditoria_estado, 1:N auditoria_auditor, 1:N actividad, 1:N informe, 1:N documento, 1:N notificacion_registro, 1:N hallazgo, 1:N plan_mejoramiento (los temas se alcanzan por auditoria → informe → tema)

---

### auditoria_estado

Historial de estados de auditorías individuales.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| auditoria_id | ObjectId | No | Referencia a auditoria |
| usuario_id | Number | No | ID del tercero que cambió el estado (nulo en los estados automáticos) |
| usuario_rol | String | No | Código del rol con el que actuó (nulo en los estados automáticos) |
| observacion | String | No | Motivo o comentario del cambio; el CRUD no genera ningún texto, lo envía quien registra el estado |
| actual | Boolean | No | Indica el único registro vigente del historial |
| estado_id | Number | No | ID del estado (parámetro); el CRUD lo copia a `auditoria.estado_id` |

Campo paramétrico: estado_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| fase_id | String | No | Fase del proceso: texto fijo (PROGRAMACION, PLANEACION, EJECUCION PRELIMINAR, EJECUCION FINAL, PLAN DE MEJORAMIENTO); puede ser nulo |

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| fecha_ejecucion_estado | Date | No | Fecha de ejecución |
| activo | Boolean | No | Indicador de estado activo |

Relaciones: N:1 auditoria

---

### auditoria_auditor

Asignación de auditores a auditorías.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| auditoria_id | ObjectId | Sí | Referencia a auditoria (OBLIGATORIO) |
| auditor_id | Number | Sí | ID del tercero asignado como auditor (OBLIGATORIO) |
| asignado | Boolean | Sí | true = auditor vigente en la auditoría; false = fue retirado (Default: true) (OBLIGATORIO) |
| asignado_por_id | Number | Sí | ID del tercero que hizo la asignación (OBLIGATORIO) |
| auditor_lider | Boolean | Sí | true = auditor líder de la auditoría (OBLIGATORIO) |
| activo | Boolean | No | Indicador de estado activo |
| fecha_creacion | Date | No | Fecha de creación |
| fecha_modificacion | Date | No | Fecha de última actualización |

Relaciones: N:1 auditoria

---

### actividad

Actividades del programa de trabajo de la auditoría. Se crean en Planeación (también por cargue masivo); en Ejecución sólo se marcan como completadas. Los campos `referencia`, `descripcion`, `folio`, `medio` y `carpeta` son los datos del papel de trabajo del auditor.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| auditoria_id | ObjectId | No | Referencia a auditoria |
| titulo | String | No | Título de la actividad |
| fecha_inicio | Date | No | Inicio de la actividad |
| fecha_fin | Date | No | Fin de la actividad |
| referencia | String | No | Marca (referencia) que el auditor asigna al papel de trabajo |
| descripcion | String | No | Tipo de documento del papel de trabajo (acta, procedimiento, lista de chequeo, etc.) |
| observacion | String | No | Observaciones |
| folio | Number | No | Número de folios de los documentos de cada referencia |
| medio | String | No | Medio en que se conserva el documento: físico o magnético |
| carpeta | String | No | Carpeta del archivo de gestión donde se archivará (no es una ruta digital) |
| completada | Boolean | No | Indicador de actividad completada |
| activo | Boolean | No | Indicador de estado activo |
| fecha_creacion | Date | No | Fecha de creación |
| fecha_modificacion | Date | No | Fecha de última actualización |

Relaciones: N:1 auditoria

---

### informe

Informe de la auditoría (preliminar y final). Normalmente hay uno por auditoría: el MF lo crea si no existe (el CRUD no impone la unicidad); los hallazgos viven en la colección `hallazgo`.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| auditoria_id | ObjectId | Sí | Referencia a auditoria (OBLIGATORIO) |
| fecha_emision | Date | No | Fecha de emisión del informe preliminar (preinforme) |
| fecha_emision_final | Date | No | Fecha de emisión del informe final, independiente de la del preliminar (#958) |
| fecha_aprobacion_informe | Date | No | Fecha en que se aprobó el informe |
| muestra | String | No | Descripción de la muestra |
| aspecto_general | String | No | Aspectos generales |
| respuesta_preliminar | String | No | Texto del paso «Respuesta Preliminar» del informe; el MID no lo usa |
| informe_final | String | No | Residual: el paso «Informe Final» del MF está comentado y el MID ya no lo envía a la plantilla |
| observacion_conclusion | String | No | Observaciones y conclusiones |
| nota | String | No | Notas adicionales |
| preliminar_auditor_id | Number | No | Sin uso en el MID ni en el MF; semántica no confirmada (por el nombre, auditor del preliminar) |
| final_auditor_id | Number | No | Sin uso en el MID ni en el MF; semántica no confirmada (por el nombre, auditor del final) |
| preliminar_auditado_id | Number | No | Sin uso en el MID ni en el MF; semántica no confirmada (por el nombre, auditado que respondió) |
| fecha_fin_revision | Date | No | Fecha límite para la revisión del auditado |
| dias_revision | Number | No | Días hábiles de revisión otorgados al auditado (Default: 3; se acumulan con las ampliaciones) |
| ampliacion_revision_auditor_id | Number | No | ID del tercero (auditor) que amplió el tiempo de revisión |
| dependencias_decididas | Array[Number] | No | IDs (Oikos) de dependencias que registraron su decisión (aceptar el informe o terminar observaciones) |
| activo | Boolean | No | Indicador de estado activo (Default: true) |
| createdAt | Date | No | Fecha de creación, generada por Mongoose (`timestamps: true`). El schema no declara `fecha_creacion` ni `fecha_modificacion` |
| updatedAt | Date | No | Fecha de última actualización, generada por Mongoose |

Relaciones: N:1 auditoria, 1:N tema, 1:N hallazgo

---

### tema

Tema principal del informe. Agrupa subtemas (embebidos) y los hallazgos se registran en la colección `hallazgo`, referidos al subtema por `subtema_id`.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| informe_id | ObjectId | Sí | Referencia a informe (OBLIGATORIO) |
| titulo | String | Sí | Título del tema (OBLIGATORIO) |
| descripcion_titulo | String | No | Texto descriptivo que acompaña al título del tema; puede ser HTML o `NuxeoEnlace:<uuid>` cuando tiene imágenes |
| activo | Boolean | No | Indicador de estado activo (Default: true) |
| subtema | Array[Object] | No | Subtemas embebidos (relación 1 a pocos) |
| fecha_creacion | Date | No | Fecha de creación (la escribe el servicio) |
| fecha_modificacion | Date | No | Declarada en el schema pero el CRUD no la escribe; usar `updatedAt` |
| createdAt / updatedAt | Date | No | Generadas por Mongoose (`timestamps: true`) |

Relaciones de tema: N:1 informe, 1:N subtema (embebido)

Subestructura: subtema

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único; es el valor que los hallazgos guardan en `subtema_id` |
| titulo | String | Sí | Título del subtema (OBLIGATORIO) |
| descripcion | String | No | Descripción del subtema: HTML o `NuxeoEnlace:<uuid>` cuando tiene imágenes (opcional) |
| activo | Boolean | No | Indicador de estado activo (Default: true) |
| createdAt | Date | No | Fecha de creación, generada por Mongoose (el subtema no declara `fecha_creacion`) |
| updatedAt | Date | No | Fecha de última actualización, generada por Mongoose |

Relaciones de subtema: pertenece a un tema (está embebido), 1:N hallazgo (vía subtema_id)

---

### hallazgo

Hallazgo identificado por el auditor en un subtema del informe de la auditoría. Es la unidad sobre la que el auditado responde (observaciones), se remite a otras dependencias y se formulan las acciones de mejora. Es una colección propia (ya no está anidada en `tema`).

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| informe_id | ObjectId | Sí | Referencia a informe (OBLIGATORIO) |
| auditoria_id | ObjectId | Sí | Referencia a auditoria (OBLIGATORIO) |
| subtema_id | ObjectId | Sí | `_id` del subtema embebido en `tema` al que pertenece (OBLIGATORIO) |
| titulo | String | Sí | Título del hallazgo (OBLIGATORIO) |
| no_hallazgo | String | No | Numeración jerárquica `tema.subtema.hallazgo` (por ejemplo 2.1.3; el contador de tema arranca en 2). La calcula y fija el MID al aprobar el informe final; mientras no esté fijada, la interfaz muestra la posición del hallazgo |
| criterio | String | Sí | Criterio evaluado (OBLIGATORIO) |
| descripcion | String | Sí | Descripción detallada (OBLIGATORIO). Puede ser texto plano (registros anteriores), HTML de texto enriquecido o `NuxeoEnlace:<uuid>` cuando tiene imágenes |
| rechazado | Boolean | No | Indica si el auditor rechazó el hallazgo en fase de revisión (Default: false) |
| rechazado_por | Number | No | ID del tercero que rechazó el hallazgo (Default: null) |
| rechazado_por_rol | String | No | Código del rol del usuario que rechazó el hallazgo (Default: null) |
| dependencia_responsable_id | Array[Number] | No | Dependencias (Oikos) a cargo de formular el hallazgo en el plan de mejoramiento. Vacío = las de `auditoria_padre.dependencia_id`; la remisión (MID `POST hallazgo-remision`) la reemplaza por la dependencia destino. Índice `{ dependencia_responsable_id: 1, activo: 1 }` (Default: []) |
| fecha_formulacion_terminada | Date | No | Cuándo la dependencia responsable de un hallazgo remitido declaró terminada su formulación; null = en formulación. Se reinicia al remitir y el MID la ignora si es anterior al último rechazo del plan (Default: null) |
| formulacion_terminada_por | Number | No | ID del tercero que marcó la formulación del hallazgo remitido como terminada (Default: null) |
| formulacion_terminada_por_rol | String | No | Código del rol con el que se marcó la formulación como terminada (Default: null) |
| activo | Boolean | No | Indicador de estado activo (Default: true) |
| fecha_creacion | Date | No | Declarada en el schema; ningún servicio la escribe (queda vacía) |
| fecha_modificacion | Date | No | Declarada en el schema; ningún servicio la escribe (queda vacía) |

Relaciones: N:1 informe, N:1 auditoria, N:1 subtema (embebido en tema, vía subtema_id), 1:N accion_mejora, 1:N observacion, 1:N hallazgo_remision

---

### hallazgo_remision

Remisión de un hallazgo desde la dependencia que lo recibió hacia otras dependencias, cuando considera que le corresponde a ellas responderlo.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| hallazgo_id | ObjectId | Sí | Referencia a hallazgo (OBLIGATORIO) |
| dependencia_origen_id | Number | Sí | ID (Oikos) de la dependencia que remite el hallazgo (OBLIGATORIO); el MF toma la primera dependencia de la auditoría o 0 |
| dependencia_destino_id | Array[Number] | Sí | IDs (Oikos) de las dependencias a las que se remite (OBLIGATORIO); el MF envía una sola |

Campo Oikos: dependencia_origen_id, dependencia_destino_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| usuario_id | Number | Sí | ID del tercero que registró la remisión (OBLIGATORIO) |
| usuario_rol | String | No | Rol del usuario al registrar |
| observacion | String | Sí | Justificación de la remisión (OBLIGATORIO) |
| estado | String | Sí | Estado de la remisión: `pendiente` al remitir; `aceptada` o `rechazada` cuando responde la dependencia destino (#987; texto libre, sin catálogo en el schema) (OBLIGATORIO) |
| respuesta_observacion | String \| null | No | Motivo del rechazo (obligatorio en el MID) u observación al aceptar; `null` mientras está pendiente |
| respondida_por | Number \| null | No | ID del tercero que respondió la remisión |
| respondida_por_rol | String \| null | No | Rol con el que se respondió |
| fecha_respuesta | Date \| null | No | Fecha en que la dependencia destino respondió |
| activo | Boolean | Sí | Indicador de estado activo (OBLIGATORIO) |
| fecha_creacion | Date | Sí | Fecha de creación (OBLIGATORIO) |
| fecha_modificacion | Date | Sí | Fecha de última actualización (OBLIGATORIO) |

Relaciones: N:1 hallazgo

---

### documento

Referencias a documentos en sistema externo (Nuxeo).

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| referencia_id | ObjectId | Sí | `_id` del registro al que pertenece el documento; la colección depende de `referencia_tipo` (OBLIGATORIO) |
| referencia_tipo | String | Sí | Tipo de registro al que pertenece el documento (enum, ver abajo) (OBLIGATORIO) |

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| nuxeo_id | Number | Sí | Id del registro devuelto por el servicio de documentos (OBLIGATORIO) |
| nuxeo_enlace | String | Sí | UUID/enlace del documento en el gestor documental (Nuxeo); no es una URL, se resuelve con `obtenerPorUUID` (OBLIGATORIO) |
| tipo_id | Number | Sí | ID del parámetro del tipo de documento (OBLIGATORIO) |

Campo paramétrico: tipo_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| metadatos | Object | No | Datos adicionales libres del documento (Default: {}). Claves en uso: `firmado`, `tipo_firma` (electronica o manual) y `nuxeo_enlace_sin_firma`; `dependencia_id`; `plan_auditoria_id` y `vigencia`; `auditoria_id`, `consecutivo_oci` y `vigencia`; `auditoria_padre_estado_id` (actas de modificación) |
| activo | Boolean | Sí | Indicador de estado activo (OBLIGATORIO) |
| fecha_creacion | Date | Sí | Fecha de creación (OBLIGATORIO). El schema no tiene `fecha_modificacion` |

Valores válidos de referencia_tipo: Auditoria, Plan Auditoria, Plan Mejoramiento, Accion Mejora, Auditoria Externa.

Relaciones: N:1 auditoria, N:1 plan_auditoria, N:1 plan_mejoramiento, N:1 accion_mejora, N:1 auditoria_externa (según referencia_tipo)

---

### notificacion_registro

Registro de notificaciones enviadas (correos) a usuarios. Nombre de la colección: `notificacion_registro` (módulo `notificacion`).

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| plantilla | String | No | Nombre de la plantilla de correo usada (SISIFO_PLANTILLA_SOLICITUD, SISIFO_PLANTILLA_RECHAZO, SISIFO_CARTA_REPRESENTACION) |
| fecha_envio | Date | No | Instante del registro de la notificación; lo fija el CRUD y la actualización no lo modifica |
| metadato | Object | No | Variables de la plantilla más `tipo_notificacion` y `destinatarios_to/cc/bcc` |
| referencia_id | ObjectId | No | `_id` del registro que originó la notificación; la colección depende de `referencia_tipo` |
| referencia_tipo | String | Sí | Tipo de registro que originó la notificación (texto libre, ver abajo) (OBLIGATORIO) |

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| activo | Boolean | No | Indicador de estado activo |
| fecha_creacion | Date | No | Declarada en el schema; ningún servicio la escribe (queda vacía) |
| fecha_modificacion | Date | No | Declarada en el schema; ningún servicio la escribe (queda vacía) |

Valores de referencia_tipo que escribe el MF (texto libre, el schema no define enum): `PAA` (referencia_id = plan_auditoria), `AUDITORIA INTERNA` y `AUDITORIA SEGUIMIENTO` (referencia_id = auditoria), `PLAN MEJORAMIENTO` (referencia_id = plan_mejoramiento).

Relaciones: N:1 plan_auditoria, N:1 auditoria, N:1 plan_mejoramiento (según referencia_tipo)

---

### observacion

Observación o respuesta registrada por el auditor o por el auditado (en nombre de una o varias dependencias) sobre un hallazgo durante la revisión del preinforme.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| hallazgo_id | ObjectId | Sí | Identificador de hallazgo relacionado |
| observacion | String | Sí | Texto de la observación (puede ser texto enriquecido) |
| dependencia_id | Array[Number] | No | IDs (Oikos) de las dependencias a las que corresponde la observación (Default: []) |

Campo Oikos: dependencia_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| usuario_id | Number | Sí | ID del tercero que ha realizado la observación |
| usuario_rol | String | Sí | Código del rol con el que actuó (p. ej. AUDITOR, AUDITOR_EXPERTO, JEFE_DEPENDENCIA); el MF distingue auditor de auditado por este código |
| activo | Boolean | No | Indicador de estado activo (Default: true) |
| fecha_creacion | Date | No | Fecha de creación |
| fecha_modificacion | Date | No | Fecha de última actualización |

Relaciones: N:1 hallazgo

---

### plan_mejoramiento

Plan de mejoramiento de la auditoria

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| auditoria_id | ObjectId | No | Identificador de la auditoria (ausente en los planes de auditorías externas) |
| auditoria_externa_id | ObjectId | No | Identificador de la auditoría externa de origen (#953). Solo en planes de auditorías externas, que no tienen auditoria_id; su presencia marca el origen externo |
| vigencia_id | Number | Sí | ID del parámetro de la vigencia (año fiscal) del plan; se copia de la auditoría |

Campo paramétrico: vigencia_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| tipo_evaluacion_id | Number | No | Tipo de evaluación de la auditoría de origen (parámetro) |

Campo paramétrico: tipo_evaluacion_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| fecha_apertura | Date | No | Fecha de inicio del plan: primer día hábil posterior a la aprobación del informe final (la Jefa OCI puede modificarla); de ella derivan las fechas de las acciones. Los planes de auditorías externas se crean sin ella |
| fecha_limite | Date | No | Plazo para formular el plan (días hábiles definidos en el MF). Los planes de auditorías externas se crean sin ella |
| estado_id | Number | Sí | Copia del estado vigente de `plan_mejoramiento_estado` (parámetro, mismo catálogo de estados de la auditoría) |

Campo paramétrico: estado_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| fuente | Number | No | Origen del plan, del catálogo de fuentes de Parámetros (p. ej. Auditoría Interna; los planes de auditoría externa llevan la fuente de auditoría externa). El auditor la elige al formular el plan |

Campo paramétrico: fuente.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| activo | Boolean | No | Indicador de estado activo |
| fecha_creacion | Date | No | Fecha de creación |
| fecha_modificacion | Date | No | Fecha de última actualización |

Índice: `{ auditoria_externa_id: 1 }` (sparse).

Relaciones: 1:N plan_mejoramiento_auditor, N:1 auditoria (opcional), N:1 auditoria_externa (opcional), 1:N accion_mejora, 1:N plan_mejoramiento_estado, 1:N ejecutor_plan, 1:N documento, 1:N notificacion_registro

---

### plan_mejoramiento_estado

Estado del plan de mejoramiento.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| plan_mejoramiento_id | ObjectId | Sí | Identificador del plan de mejoramiento |
| usuario_id | Number | Sí | ID del tercero que realizó el cambio de estado |
| usuario_rol | String | Sí | Código del rol con el que actuó |
| observacion | String | No | Observación del estado |
| actual | Boolean | No | Indica el único registro vigente del historial (lo fija el CRUD) |
| estado_id | Number | Sí | ID del estado (parámetro, mismo catálogo de estados de la auditoría); el CRUD lo copia a `plan_mejoramiento.estado_id` |

Campo paramétrico: estado_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| fecha_ejecucion_estado | Date | No | Fecha de ejecución del estado (la fija el CRUD) |
| activo | Boolean | No | Indicador de estado activo (lo fija el CRUD) |

Relaciones: N:1 plan_mejoramiento

---

### plan_mejoramiento_auditor

Auditores asignados a un plan de mejoramiento (relación entre el plan y el auditor).

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| plan_mejoramiento_id | ObjectId | Sí | Identificador del plan de mejoramiento |
| auditor_id | Number | Sí | ID del tercero asignado como auditor del plan |
| asignado | Boolean | Sí | true = auditor vigente en el plan; false = fue retirado |
| asignado_por_id | Number | Sí | ID del tercero que hizo la asignación |
| auditor_lider | Boolean | No | true = auditor líder del plan (sólo se marca al registrar una auditoría externa; en la asignación interna se envía false) |
| activo | Boolean | No | Indicador de estado activo |
| fecha_creacion | Date | No | Fecha de creación |
| fecha_modificacion | Date | No | Fecha de última actualización |

Relaciones: N:1 plan_mejoramiento

---

### responsable_accion

Responsable de las acciones de mejora.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| accion_mejora_id | ObjectId | Sí | Identificador de la acción de mejora |
| dependencia_id | Number | Sí | ID (Oikos) de la dependencia responsable de la acción |

Campo Oikos: dependencia_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| dependencia_lider | Boolean | No | true = dependencia líder (responsable principal) de la acción; false = de apoyo |
| activo | Boolean | No | Indicador de estado activo |
| fecha_creacion | Date | No | Fecha de creación |
| fecha_modificacion | Date | No | Fecha de última actualización |

Relaciones: N:1 accion_mejora

---

### accion_mejora

Acciones de mejora de un plan de mejoramiento: cada una atiende un hallazgo. Al eliminar una acción se desactiva en cascada su historial en `accion_mejora_estado`.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| plan_mejoramiento_id | ObjectId | Sí | Identificador del plan de mejoramiento |
| hallazgo_id | ObjectId | Sí | Identificador del hallazgo que atiende la acción |
| no_accion | String | No | Número de la acción: lo genera el MID al aprobar el plan con el formato VIGENCIA-No.AUDITORIA-No.HALLAZGO-CONSECUTIVO y no cambia después |
| descripcion | String | No | Descripción de la acción |
| causa | String | No | Causa del hallazgo que atiende la acción, escrita por la dependencia auditada (no se copia del hallazgo) |
| tipo_id | Number | Sí | Tipo de acción: 1 = Preventiva, 2 = Correctiva (valores fijos en el MF y el MID, sin catálogo de Parámetros) |

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| nombre_indicador | String | No | Nombre del indicador de la acción |
| formula_indicador | String | No | Fórmula con la que se calcula el indicador de la acción |
| meta | String | No | Meta de la acción |
| fecha_inicio | Date | No | Fecha de inicio de la acción: el MID la fija igual a la `fecha_apertura` del plan |
| fecha_fin | Date | No | Fecha de finalización de la acción: debe estar entre la apertura del plan y 12 meses después |
| estado_id | Number | Sí | Copia del estado vigente de `accion_mejora_estado` (parámetro, catálogo de estados de la acción; nace en pendiente de revisión) |

Campo paramétrico: estado_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| creado_por_id | Number | Sí | ID del tercero que creó la acción |
| creado_por_rol | String | Sí | Código del rol con el que se creó la acción |
| modificado_por_id | Number | No | ID del tercero que modificó la acción |
| modificado_por_rol | String | No | Código del rol con el que se modificó la acción |
| en_revision | Boolean | No | true = el auditor habilitó el cargue de soportes de avance para el auditado; false = cargue cerrado (el nombre no significa «en revisión») |
| activo | Boolean | No | Indicador de estado activo |
| fecha_creacion | Date | No | Fecha de creación |
| fecha_modificacion | Date | No | Fecha de última actualización |

Relaciones: N:1 hallazgo (por hallazgo_id), 1:N calificacion_accion, 1:N seguimiento_accion, N:1 plan_mejoramiento, 1:N responsable_accion, 1:N accion_mejora_estado, 1:N comentario_accion, 1:N documento

---

### accion_mejora_estado

Historial de estados de cada acción de mejora (aprobación/rechazo del auditor con observación).

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| accion_mejora_id | ObjectId | Sí | Referencia a accion_mejora |
| usuario_id | Number | Sí | ID del tercero que realizó el cambio de estado |
| usuario_rol | String | Sí | Código del rol con el que actuó |
| observacion | String | No | Observación del cambio de estado (obligatoria en aprobación y rechazo) |
| actual | Boolean | No | Indica el único registro vigente del historial (lo fija el CRUD) |
| estado_id | Number | Sí | ID del estado de la acción (parámetro); el CRUD lo copia a `accion_mejora.estado_id` |

Campo paramétrico: estado_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| fecha_ejecucion_estado | Date | No | Fecha de ejecución del cambio de estado (la fija el CRUD) |
| activo | Boolean | No | Indicador de estado activo (lo fija el CRUD) |

Índice: `{ accion_mejora_id: 1, actual: 1 }` (estado vigente de una acción).

Relaciones: N:1 accion_mejora

---

### seguimiento_accion

Seguimiento al plan de acción.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| accion_mejora_id | ObjectId | Sí | Identificador de la acción de mejora |
| usuario_id | Number | Sí | ID del tercero que registró el seguimiento |
| usuario_rol | String | Sí | Código del rol del usuario que registró el seguimiento |
| descripcion_avance | String | No | Descripción del avance de seguimiento |
| fecha_avance | Date | Sí | Fecha de registro del avance |
| activo | Boolean | No | Indicador de estado activo |
| fecha_creacion | Date | No | Fecha de creación |
| fecha_modificacion | Date | No | Fecha de última actualización |

Relaciones: N:1 accion_mejora

---

### calificacion_accion

Calificación de la acción de mejora.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| accion_mejora_id | ObjectId | Sí | Identificador de la acción de mejora |
| auditor_id | Number | Sí | ID del tercero (auditor) que registró la calificación |
| criterio_evaluacion | Number | Sí | Código local del MF según el porcentaje: 1 = Crítico (0-20 %), 2 = En progreso (21-79 %), 3 = Satisfactorio (80-100 %); no es un parámetro |
| calificacion | Number | Sí | Porcentaje de avance o eficacia (0 a 100); el MID considera eficaz una acción con 80 o más |
| observacion | String | No | Análisis o justificación del auditor sobre la calificación (el MF limita a 2000 caracteres) |
| fecha_calificacion | Date | Sí | Fecha de la calificación (la envía el MF, no el CRUD) |
| actual | Boolean | Sí | true = calificación vigente: el MF crea la nueva y luego pone `actual = false` a la anterior (el CRUD no lo hace) |
| activo | Boolean | No | Indicador de estado activo |
| fecha_creacion | Date | No | Fecha de creación |
| fecha_modificacion | Date | No | Fecha de última actualización |

Relaciones: N:1 accion_mejora

---

### comentario_accion

Mensajes del foro de discusión de una acción de mejora (Registro de avances). Lista plana cronológica: los mensajes no se editan ni se borran desde la interfaz.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| accion_mejora_id | ObjectId | Sí | Identificador de la acción de mejora del foro |
| mensaje | String | Sí | Texto plano del comentario (máximo 1000 caracteres, validado en el MID) |
| usuario_id | Number | Sí | Usuario (tercero) que escribió el comentario |
| usuario_rol | String | Sí | Rol con que se escribió el comentario (código del rol) |
| dependencia_id | Number | No | ID (Oikos) de la dependencia responsable que representa el autor (solo roles de dependencia) |

Campo Oikos: dependencia_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| activo | Boolean | No | Indicador de estado activo (borrado lógico) |
| fecha_creacion | Date | No | Fecha del comentario |
| fecha_modificacion | Date | No | Fecha de última actualización |

Índice: `{ accion_mejora_id: 1, activo: 1, fecha_creacion: -1 }` (consulta del foro por acción, del más reciente al más antiguo).

Relaciones: N:1 accion_mejora

---

### auditoria_externa

Auditoría de un ente de control ya terminada, registrada por el auditor (#953). Es independiente de `auditoria`: no tiene padre, informe ni tema. Al registrarla se crea su plan de mejoramiento (`plan_mejoramiento.auditoria_externa_id`).

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| vigencia_id | Number | Sí | ID del parámetro de la vigencia de la auditoría |

Campo paramétrico: vigencia_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| codigo_entidad | String | Sí | Código del ente de control |
| nombre_entidad | String | Sí | Nombre del ente de control |
| nombre_auditoria | String | Sí | Nombre de la auditoría |
| fecha_informe_final | Date | Sí | Fecha de emisión del informe final |
| dependencia_id | Array[Number] | No | IDs (Oikos) de las dependencias: unión de las de los hallazgos (el MID siempre la completa) |

Campo Oikos: dependencia_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| estado_id | Number | Sí | Estado vigente (copia del registro actual de auditoria_externa_estado) |

Campo paramétrico: estado_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| activo | Boolean | No | Indicador de estado activo (borrado lógico) |
| fecha_creacion | Date | No | Fecha de creación |
| fecha_modificacion | Date | No | Fecha de última actualización |

El documento PDF del informe final es un `documento` con `referencia_tipo: 'Auditoria Externa'` y `referencia_id` = `_id` de esta colección.

Índices: `{ vigencia_id: 1, activo: 1, fecha_creacion: -1 }` (listado por vigencia) y `{ codigo_entidad: 1, nombre_auditoria: 1, fecha_informe_final: 1 }` (duplicados al registrar).

Relaciones: 1:N auditoria_externa_estado, 1:N auditoria_externa_hallazgo, 1:N plan_mejoramiento, 1:N documento

---

### auditoria_externa_estado

Historial de estados de una auditoría externa (#953). El registro con `actual: true` es el vigente.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| auditoria_externa_id | ObjectId | Sí | Identificador de la auditoría externa |
| usuario_id | Number | Sí | ID del tercero que ejecutó el estado |
| usuario_rol | String | Sí | Código del rol con que se ejecutó el estado |
| observacion | String | No | Observación del cambio de estado |
| estado_id | Number | Sí | Estado (parámetro). Aún no hay catálogo definido: el MID usa un valor provisional para «Registrada» (pendiente en #953); el CRUD lo copia a `auditoria_externa.estado_id` |

Campo paramétrico: estado_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| actual | Boolean | No | Verdadero si es el estado vigente (lo fija el CRUD) |
| fecha_ejecucion_estado | Date | No | Fecha en que se ejecutó el estado (la fija el CRUD) |
| activo | Boolean | No | Indicador de estado activo (lo fija el CRUD) |

Índice: `{ auditoria_externa_id: 1, actual: 1 }`.

Relaciones: N:1 auditoria_externa

---

### auditoria_externa_hallazgo

Hallazgo del informe de una auditoría externa (#953). No lleva informe, subtema ni criterio.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| auditoria_externa_id | ObjectId | Sí | Identificador de la auditoría externa |
| vigencia_id | Number | Sí | Vigencia del hallazgo |

Campo paramétrico: vigencia_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| codigo_auditoria | String | Sí | Código de auditoría del ente de control (en la interfaz, «Código PAD o PDVCF») |
| numeral | String | Sí | Número de hallazgo en el informe |
| descripcion | String | Sí | Descripción del hallazgo |
| dependencia_id | Array[Number] | Sí | IDs (Oikos) de las dependencias candidatas a responsables (al menos una) |

Campo Oikos: dependencia_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| activo | Boolean | No | Indicador de estado activo (borrado lógico) |
| fecha_creacion | Date | No | Fecha de creación |
| fecha_modificacion | Date | No | Fecha de última actualización |

Índices: `{ auditoria_externa_id: 1, activo: 1 }` y único parcial `{ auditoria_externa_id: 1, codigo_auditoria: 1, numeral: 1 }` sobre los activos (un número de hallazgo no se repite dentro del mismo código de auditoría; un hallazgo eliminado no bloquea registrarlo de nuevo).

Relaciones: N:1 auditoria_externa

---

### ejecutor_dependencia

Asignación del rol Ejecutor a una persona por dependencia (issue SÍSIFO v2). Una dependencia puede tener hasta 3 ejecutores activos (el CRUD rechaza el cuarto) y una persona sólo puede ser ejecutor activo de una dependencia a la vez. El CRUD expone `PATCH /ejecutor-dependencia/desactivar-vencidos`, que un job externo debe invocar para desactivar las asignaciones con `fecha_fin` vencida (no hay planificador dentro del repo). Al eliminar una asignación (`DELETE`) y al desactivar las vencidas, `activo` y `actual` pasan juntos a false; sólo `DELETE` desactiva además en cascada sus `ejecutor_plan`. Ni `desactivar-vencidos` ni un `PUT` con `activo: false` tocan los `ejecutor_plan` (un `PUT` tampoco cambia `actual`), por lo que las filas de `ejecutor_plan` de un ejecutor vencido pueden seguir activas. El MID consulta siempre con `actual = true` y `activo = true`.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| dependencia_id | Number | Sí | ID (Oikos) de la dependencia; el MID la resuelve contra ese servicio |

Campo Oikos: dependencia_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| usuario_id | Number | Sí | ID del tercero (servicio Terceros) asignado como ejecutor; el MF lo toma de la búsqueda por identificación y el MID lo resuelve con Terceros |
| usuario_rol | String | No | Valor descriptivo `ejecutor` (Default); no es el código de rol de WSO2 (EJECUTOR_AUDITADO) |
| asignado_por_id | Number | No | Reservado: ni el MF ni el MID lo escriben hoy; se espera el ID del tercero que realizó la asignación |
| vigencia_id | Number | No | Reservado: ni el MF ni el MID lo escriben hoy; ID del parámetro de la vigencia |

Campo paramétrico: vigencia_id.

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| actual | Boolean | No | Indicador de asignación vigente; se crea y se desactiva siempre junto con `activo` |
| activo | Boolean | No | Indicador de estado activo (eliminación lógica) |
| fecha_asignacion | Date | No | Instante en que se creó la asignación |
| fecha_inicio | Date | No | Inicio de la habilitación como ejecutor (vigencia contractual), tomada del formulario del MF |
| fecha_fin | Date | No | Fin de la habilitación como ejecutor; al vencer, el job de desactivación la cierra |
| fecha_creacion | Date | No | Fecha de creación |
| fecha_modificacion | Date | No | Fecha de última actualización |

Relaciones: 1:N ejecutor_plan. Los planes de mejoramiento de la dependencia se resuelven por la cadena plan_mejoramiento → auditoria → auditoria_padre.dependencia_id[] (sin FK directa); `ejecutor_plan` sólo admite planes de la dependencia del ejecutor, por lo que los planes de auditoría externa (sin `auditoria_id`) no se pueden asignar.

---

### ejecutor_plan

Tabla puente (relación N:N) entre un ejecutor de la dependencia y los planes de mejoramiento concretos que se le asignan. El CRUD valida que el ejecutor esté vigente, que el plan pertenezca a su dependencia y que no se duplique la asignación vigente; sus filas se desactivan en cascada sólo cuando se elimina al ejecutor (`DELETE /ejecutor-dependencia/:id`); al vencer la asignación no se desactivan (ver Observaciones para el Product Owner).

| Campo | Tipo | Requerido | Descripción |
|-------|------|-----------|-------------|
| _id | ObjectId | Sí | Identificador único |
| ejecutor_dependencia_id | ObjectId | Sí | Referencia a ejecutor_dependencia (quién es el ejecutor y de qué dependencia) |
| plan_mejoramiento_id | ObjectId | Sí | Referencia a plan_mejoramiento (plan concreto asignado) |
| asignado_por_id | Number | No | Reservado: no lo escriben hoy el MF ni el MID; se espera el ID del tercero que asignó el plan |
| actual | Boolean | No | Indicador de asignación vigente |
| activo | Boolean | No | Indicador de estado activo (eliminación lógica) |
| fecha_asignacion | Date | No | Fecha en que se asignó el plan |
| fecha_creacion | Date | No | Fecha de creación |
| fecha_modificacion | Date | No | Fecha de última actualización |

Relaciones: N:1 ejecutor_dependencia, N:1 plan_mejoramiento

---

## Relaciones

plan_auditoria (1) → plan_estado (N)
plan_auditoria (1) → auditoria_padre (N)
plan_auditoria (1) → documento (N)
plan_auditoria (1) → auditoria (N)

auditoria_padre (1) → auditoria_padre_estado (N)
auditoria_padre (1) → auditoria (N)

auditoria (1) → auditoria_estado (N)
auditoria (1) → auditoria_auditor (N)
auditoria (1) → actividad (N)
auditoria (1) → informe (N)
auditoria (1) → documento (N)
auditoria (N) → plan_auditoria (1)
auditoria (1) → notificacion_registro (N)
auditoria (1) → hallazgo (N)
auditoria (1) → plan_mejoramiento (N)

plan_auditoria (1) → notificacion_registro (N)
plan_mejoramiento (1) → notificacion_registro (N)
plan_mejoramiento (1) → documento (N)
accion_mejora (1) → documento (N)
auditoria_externa (1) → documento (N)

informe (1) → tema (N)
informe (1) → hallazgo (N)

tema (N) → informe (1)
tema (1) → subtema (N) [embebido]
subtema (1) → hallazgo (N) [por hallazgo.subtema_id]

hallazgo (N) → informe (1)
hallazgo (N) → auditoria (1)
hallazgo (1) → observacion (N)
hallazgo (1) → hallazgo_remision (N)
hallazgo (1) → accion_mejora (N)

observacion (N) → hallazgo (1)

hallazgo_remision (N) → hallazgo (1)

plan_mejoramiento (1) → plan_mejoramiento_auditor (N)
plan_mejoramiento (N) → auditoria (1) [opcional]
plan_mejoramiento (N) → auditoria_externa (1) [opcional]
plan_mejoramiento (1) → ejecutor_plan (N)
plan_mejoramiento (1) → accion_mejora (N)
plan_mejoramiento (1) → plan_mejoramiento_estado (N)

plan_mejoramiento_auditor (N) → plan_mejoramiento (1)

responsable_accion (N) → accion_mejora (1)

accion_mejora (N) → hallazgo (1)
accion_mejora (1) → calificacion_accion (N)
accion_mejora (1) → seguimiento_accion (N)
accion_mejora (N) → plan_mejoramiento (1)
accion_mejora (1) → responsable_accion (N)
accion_mejora (1) → accion_mejora_estado (N)
accion_mejora (1) → comentario_accion (N)

accion_mejora_estado (N) → accion_mejora (1)

plan_mejoramiento_estado (N) → plan_mejoramiento (1)

seguimiento_accion (N) → accion_mejora (1)

calificacion_accion (N) → accion_mejora (1)

comentario_accion (N) → accion_mejora (1)

auditoria_externa (1) → auditoria_externa_estado (N)
auditoria_externa (1) → auditoria_externa_hallazgo (N)
auditoria_externa (1) → plan_mejoramiento (N)

auditoria_externa_estado (N) → auditoria_externa (1)

auditoria_externa_hallazgo (N) → auditoria_externa (1)

ejecutor_dependencia (1) → ejecutor_plan (N)

ejecutor_plan (N) → ejecutor_dependencia (1)
ejecutor_plan (N) → plan_mejoramiento (1)

---

## Observaciones para el Product Owner

Campos o colecciones cuyo propósito de negocio no se puede confirmar sólo con el código y requieren validación funcional.

| # | Colección | Campo | Duda |
|---|-----------|-------|------|
| 1 | seguimiento_accion | (colección) | Existe el schema y el CRUD, pero el MID no la usa y en el MF sólo hay una interfaz sin uso (con campos que el schema no tiene, como `porcentaje_avance`). ¿Está vigente (avances reportados) o es obsoleta y puede retirarse? |
| 2 | hallazgo_remision | estado | Es texto libre sin catálogo; el MID (#987) sólo escribe `pendiente`. Queda reservado para el flujo de aceptar/rechazar la remisión (#966). ¿Qué valores válidos tiene (p. ej. pendiente, aceptada, rechazada) y quién los cambia? |
| 3 | hallazgo | no_hallazgo | El MID lo calcula como numeración jerárquica por informe al aprobar el informe final; si no está fijado, la interfaz usa la posición. ¿Se confirma que no lo define el auditor y que debe ser único por informe (hoy ningún índice lo garantiza)? |
| 4 | informe | informe_final | Con #958 la fecha del informe final salió a `fecha_emision_final`. El paso «Informe Final» del MF está comentado y el MID ya no envía `informe_final` a la plantilla. ¿Se retira el campo? |
| 5 | informe | fecha_emision / fecha_emision_final / fecha_aprobacion_informe | ¿Cuál es la fecha oficial del informe preliminar, del final y de la aprobación, y en qué orden se registran? |
| 6 | informe | dias_revision | ¿Los 3 días hábiles por defecto y sus ampliaciones son regla de negocio fija o configurable? |
| 7 | ejecutor_dependencia | actual | `actual` y `activo` se crean en true y se desactivan juntos en el borrado y el vencimiento, pero un `PUT` con `activo: false` sólo cambia `activo`; el MID filtra por ambos. ¿Se mantiene `actual` o puede retirarse? Además, al vencer una asignación sus `ejecutor_plan` siguen activos (sólo `DELETE` los desactiva): ¿es esperado o debe corregirse en el CRUD? |
| 8 | documento | metadatos | Objeto libre; las claves en uso están listadas en la descripción. ¿Son las únicas esperadas por tipo de documento? |
| 9 | notificacion_registro | plantilla, metadato | `referencia_tipo` es texto libre; el MF escribe `PAA`, `AUDITORIA INTERNA`, `AUDITORIA SEGUIMIENTO` y `PLAN MEJORAMIENTO`. ¿Son esos los tipos oficiales y qué plantillas y metadato corresponden a cada uno? |
| 10 | plan_mejoramiento | auditoria_id / auditoria_externa_id | Exactamente uno de los dos debería estar presente, pero el schema no lo exige (el MID de externas crea el plan sin `auditoria_id`). En la práctica hay un plan por auditoría y uno por auditoría externa. ¿Se confirma la regla y la relación 1:1? |
| 11 | tema / hallazgo | subtema_id | El subtema vive embebido en `tema` y el hallazgo lo referencia por su `_id` (sin colección propia). ¿Se mantiene así o el subtema debe tener colección propia? |
| 12 | plan_auditoria | aprobado_jefe_dependencia, jefe_dependencia_id, aprobado_secretario_tecnico, secretario_tecnico_id | Ni el MID ni el MF los usan: la aprobación se registra en `plan_estado`. ¿Son legado y pueden retirarse, o los escribe algún flujo externo? |
| 13 | auditoria | consecutivo_IE | El campo está comentado en los formularios y el MID no lo lee. ¿Qué significa «IE» y sigue vigente? |
| 14 | informe | preliminar_auditor_id, final_auditor_id, preliminar_auditado_id | No los usa ni el MID ni el MF (la firma se guarda en `documento.metadatos`). ¿Qué representan y siguen vigentes? |
| 15 | informe | respuesta_preliminar | El MF muestra el paso «Respuesta Preliminar» pero el MID no usa el campo. ¿Quién la redacta (auditor o auditado) y debe salir en el informe? |
| 16 | plan_mejoramiento / accion_mejora | fecha_apertura, fecha_limite, hallazgo_id | Los planes de auditoría externa se crean sin fechas ni `auditoria_id`: hoy no se pueden formular acciones (el MID exige fecha de inicio) ni asignar ejecutor, y `accion_mejora.hallazgo_id` sólo referencia `hallazgo`, no `auditoria_externa_hallazgo`. Además el tipo de evaluación y el estado «Registrada» de las externas tienen valor provisional (0). ¿Cómo se formularán las acciones de una auditoría externa (pendiente de #953)? |

---
