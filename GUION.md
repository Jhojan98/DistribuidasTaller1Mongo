# Guion: del taller SQL a MongoDB

**Duración objetivo: 10 minutos.** Presentan **Kevin, Jhojan y Saregom**, los mismos integrantes del primer taller. Las frases entre `>` son para decir en voz alta; las indicaciones entre corchetes son acciones de pantalla. Los tiempos incluyen las pausas para mostrar resultados.

| Tiempo | Presenta | En pantalla | Idea nueva |
| --- | --- | --- | --- |
| 0:00–3:20 | Kevin | Documento y consultas de hobbies | Datos embebidos y búsqueda en arreglos |
| 3:20–6:40 | Jhojan | Índice, catálogo y nodos | Coste de duplicar datos; primario y secundarios |
| 6:40–10:00 | Saregom | Agregación y benchmark | Qué mide Mongo y qué no demuestra un replica set |

## Preparación antes de grabar

Desde la raíz del repositorio, ejecutar `docker compose up -d`. Si la base no está cargada, seguir el apartado **Arranque** del [README](README.md). Verificar que haya 500 estudiantes en `mongo1` y en `mongo_single`; si hace falta, cargar cada uno con `/work/cargar_datos.mongodb.js`. Dejar abiertas dos terminales (primario y secundario), el archivo `mongo/consultas_nuevas.mongodb.js` y este guion. **No usar** `Hobbies.mongodb.js`: es el ejemplo histórico de otro esquema. Las mediciones del benchmark pueden variar; leer los valores que salgan durante la grabación.

Comandos que se usarán, en orden:

```bash
# Kevin: un documento completo y una combinación de hobbies
docker compose exec -T mongo1 mongosh --quiet --eval 'const d=db.getSiblingDB("hobbies_mongo"); printjson(d.estudiantes.findOne({"hobbies.hobby_id":22},{nombre:1,hobbies:{$elemMatch:{hobby_id:22}}}))'
docker compose exec -T mongo1 mongosh --quiet --eval 'printjson(db.getSiblingDB("hobbies_mongo").estudiantes.find({"hobbies.hobby_id":{$all:[29,37]}},{_id:0,nombre:1}).toArray())'

# Jhojan: índice, coste de duplicar un nombre y lectura desde un secundario
docker compose exec -T mongo1 mongosh --quiet --eval 'const e=db.getSiblingDB("hobbies_mongo").estudiantes.find({"hobbies.hobby_id":22}).explain("executionStats"); printjson({indice:e.queryPlanner.winningPlan.inputStage.indexName,multikey:e.queryPlanner.winningPlan.inputStage.isMultiKey,documentos:e.executionStats.totalDocsExamined})'
docker compose exec -T mongo1 mongosh --quiet /work/experimento_modelo.mongodb.js
docker compose exec -T mongo2 mongosh --quiet --eval 'db.getMongo().setReadPref("secondary"); const d=db.getSiblingDB("hobbies_mongo"); printjson({secundario:db.hello().secondary,estudiantes:d.estudiantes.countDocuments({}),hobby:d.hobbies.findOne({_id:22}).nombre})'

# Saregom: agregaciones, luego la misma consulta medida en dos escenarios
docker compose exec -T mongo1 mongosh --quiet /work/consultas_nuevas.mongodb.js
docker compose exec -T mongo_single mongosh --quiet /work/benchmark.mongodb.js
docker compose exec -T mongo1 mongosh --quiet /work/benchmark.mongodb.js
```

El comando de `consultas_nuevas.mongodb.js` imprime seis secciones. Para el video, enfocar la **3** (actividad por mes), la **5** (recompensas de los hobbies nuevos) y la **6** (plan del índice); no leer las 500 líneas de salida. El experimento de Jhojan restaura automáticamente el nombre del catálogo al terminar.

## 0:00–3:20 · Kevin: ahora el estudiante es un documento

**0:00–0:40 · Entrada.** [Mostrar por tres segundos una tabla y luego un documento Mongo, sin repetir la introducción a bases distribuidas.]

> Hola, somos Kevin, Jhojan y Saregom. En el primer taller usamos CockroachDB para comprobar cómo se comportaban varios nodos con tablas SQL. Esta vez conservamos el caso de estudio Hobbies y los mismos datos, pero cambiamos el modelo: vamos a ver qué preguntas son más directas con documentos, qué problema aparece cuando duplicamos información y cómo se comportan los nodos de MongoDB. No vamos a repetir la teoría del clúster; cada idea saldrá de una consulta o una prueba.

**0:40–1:30 · Mostrar la estructura.** [Abrir `mongo/cargar_datos.mongodb.js` o un documento de `estudiantes`. Señalar `hobbies` y, dentro, `realizaciones`.]

> En SQL teníamos cuatro tablas: estudiantes, hobbies, recompensas y realizaciones. Aquí tenemos tres colecciones: estudiantes, hobbies y recompensas. Las 2.000 realizaciones siguen existiendo, pero están dentro de los documentos de estudiantes. Cada hobby realizado incluye sus fechas y el valor de su recompensa. Por eso no digamos que tenemos 2.580 documentos: son 500 estudiantes y dos catálogos de 40 documentos cada uno, con la actividad anidada. No cambiamos los CSV del taller anterior, así que podemos comparar el mismo conjunto de datos.

**1:30–2:25 · Una historia sin cruces.** [Ejecutar el primer comando de Kevin. Resaltar a Andrea, “Pescar en volcanes”, las tres fechas y “anzuelos a prueba de lava”.]

> Aquí aparece Andrea Gómez Medina. En un solo resultado vemos que pescó en volcanes tres veces: en febrero, agosto y octubre; también aparece la recompensa de cada realización. En la versión relacional tendríamos que recomponer esta vista con estudiantes, realizaciones, hobbies y recompensas. En MongoDB basta buscar el elemento del arreglo que nos interesa. Eso hace cómoda la lectura de la historia de una persona, siempre que aceptemos guardar algunas copias de los datos de los catálogos.

**2:25–3:20 · Combinación inesperada.** [Ejecutar el segundo comando. Señalar `$all: [29,37]` y los cuatro nombres, sin leerlos todos.]

> Probemos una pregunta nueva: ¿quién secó la ropa en agua y también se cepilló con agua del inodoro? Con `$all` pedimos que ambos identificadores aparezcan en el arreglo del mismo estudiante. Salen cuatro personas. Estos hobbies no eran los protagonistas del video anterior; el dataset ya los tenía. La consulta es corta porque la combinación pertenece a un solo documento. Jhojan va a mostrar qué pasa cuando un dato que guardamos dentro de esos documentos cambia en el catálogo.

## 3:20–6:40 · Jhojan: rapidez de lectura y coste de actualización

**3:20–4:10 · Índice de arreglo.** [Ejecutar el comando `explain`. Mostrar `hobbies.hobby_id_1`, `multikey: true` y el conteo.]

> Buscamos “Pescar en volcanes” por un campo que está dentro de un arreglo. MongoDB creó un índice multikey para ese campo. El plan usa ese índice y, con este dataset, examina 29 documentos de estudiantes. El punto no es memorizar el tiempo de una consulta pequeña, sino ver que el motor puede localizar elementos de arreglos sin revisar los 500 estudiantes. El documento sigue siendo la unidad que recibimos cuando queremos ver el historial completo.

**4:10–5:25 · Renombrar un hobby.** [Ejecutar `experimento_modelo.mongodb.js`. Mantener en pantalla los tres estados: antes, catálogo cambiado, restaurado.]

> Ahora renombro “Pescar en volcanes” solo en el catálogo. Miren las dos líneas: el catálogo ya dice “renombrado”, pero la copia guardada con Andrea sigue diciendo “Pescar en volcanes”. Hay 29 documentos de estudiantes con ese hobby. Si el nuevo nombre fuera definitivo, tendríamos que sincronizarlos. El script devuelve el catálogo a su nombre original al terminar, así que la demostración no deja datos inconsistentes. En SQL, cuando el nombre vive en una sola fila de HOBBY y las realizaciones guardan su identificador, actualizar esa fila evita este trabajo adicional. El documento nos facilita la lectura conjunta; actualizar datos compartidos exige disciplina.

**5:25–6:40 · Roles diferentes en el clúster.** [Mostrar `db.hello()` en `mongo1` y ejecutar el comando de `mongo2`. Señalar `secundario: true` y `estudiantes: 500`.]

> En CockroachDB escribíamos en cualquiera de los nodos. Este replica set funciona de otra manera: `mongo1` es el primario y `mongo2` y `mongo3` son secundarios. En pantalla consulto desde `mongo2` con preferencia de lectura secundaria y aparecen los 500 estudiantes y el nombre restaurado. Las escrituras normales se envían al primario; después se replican a los otros miembros. Esa copia puede tardar un instante en ponerse al día, así que una lectura inmediata desde un secundario puede ver un estado anterior. La prueba de apagar nodos ya la hicimos en el primer video; aquí lo importante es que la distribución tiene roles y consecuencias distintas para leer y escribir.

## 6:40–10:00 · Saregom: agregaciones y medición honesta

**6:40–7:45 · Preguntas nuevas.** [Ejecutar `consultas_nuevas.mongodb.js`; desplazarse a las secciones 3 y 5. Elegir una fila de cada una.]

> Para cerrar, miremos preguntas que no salían del ranking general del taller anterior. La sección tres agrupa por mes tres hobbies: pescar en volcanes, cepillarse con agua del inodoro e ir a la universidad con maletas de rueditas. MongoDB primero despliega los arreglos de hobbies y realizaciones con `$unwind`, y luego agrupa con `$group`. La sección cinco suma las recompensas de ocho hobbies distintos. Esto muestra el otro lado del modelo embebido: leer la historia de una persona es directo, pero para comparar todas las realizaciones volvemos a desplegar y agrupar datos. No es que MongoDB no pueda hacer análisis; cambia la forma de escribirlo y el trabajo que hace cada consulta.

**7:45–9:00 · Un nodo frente a tres.** [Ejecutar los dos comandos `benchmark.mongodb.js`, uno después del otro. Mostrar `muestras`, mediana, percentil 95 y `documentos_examinados`.]

> En el primer video medimos CockroachDB con una consulta pesada y mostramos una pequeña diferencia entre uno y tres nodos. Aquí usamos la misma consulta de recompensas por estudiante en dos despliegues Mongo: una instancia independiente y un replica set de tres miembros. El script hace cinco corridas de calentamiento y treinta mediciones. Lean los números de esta ejecución; pueden cambiar entre ensayos. En nuestra verificación anterior, ambas medianas rondaron los tres milisegundos y cada consulta examinó 500 estudiantes. Un replica set mantiene copias y permite elegir dónde leer, pero una consulta enviada al primario no se reparte automáticamente entre los tres nodos. Por eso un resultado parecido no significa que los secundarios estén acelerando esa consulta.

**9:00–9:40 · Qué sí aprendimos.** [Volver a tres capturas: documento de Andrea, nombres distintos del experimento y resultado del secundario.]

> La primera captura resume la ventaja del documento: una persona, sus hobbies y sus realizaciones se leen juntos. La segunda muestra el coste: un nombre duplicado puede quedar desactualizado en varios documentos. La tercera muestra la arquitectura: existe un primario para escribir y secundarios que también pueden servir lecturas. Las consultas por mes y recompensas nos recuerdan que, cuando la pregunta abarca a todos los estudiantes, necesitamos una agregación. Cada elección de modelo favorece unas preguntas y complica otras.

**9:40–10:00 · Cierre.** [Mostrar el repositorio y los nombres de los tres.]

> Usamos los mismos datos para que el contraste fuera visible, sin inventar un dataset nuevo. El repositorio contiene las consultas, los experimentos y los pasos para repetirlos. Somos Kevin, Jhojan y Saregom. Gracias.

## Ensayo y recuperación

Cronometrar una lectura en voz alta con los comandos ya copiados. Si se pasa de diez minutos, recortar primero la lista de hobbies de la sección 5 y las pausas entre consultas. Si `mongo1` no es primario, comprobar `rs.status()` antes de grabar; la configuración le da prioridad, pero una elección puede tardar. Si el benchmark varía, comentar las cifras de la pantalla y conservar la conclusión sobre replicación. Si se interrumpe el experimento de renombrado, comprobar `d.hobbies.findOne({_id:22})` y restaurar el nombre con `d.hobbies.updateOne({_id:22},{$set:{nombre:"Pescar en volcanes"}})` desde `mongosh` en el primario.
