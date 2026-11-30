# Taller de bases de datos distribuidas en MongoDB

Este repositorio adapta el dataset y las consultas del repositorio SQL `DistribuidasTaller1` al esquema vigente: `ESTUDIANTE(id,nombre,edad,codigo)`, `HOBBY`, `RECOMPENSA` y `REALIZACION_HOBBY`. Ya no existe `ESTUDIANTE_HOBBY` ni `correo_electronico`. Los CSV incluidos son una copia del dataset fuente (500 estudiantes, 40 hobbies, 40 recompensas y 2.000 realizaciones).

Para el laboratorio usa el `docker-compose.yml` de esta raíz y los scripts de `mongo/`. La carpeta `docs/` contiene el portal teórico SQL/NoSQL; `docs/README.md` es su portada, no otro manual de instalación. Puedes abrirlo con `python3 -m http.server 3000 --directory docs`. Los archivos `Hobbies.sql` y `Hobbies.mongodb.js` se conservan porque el portal los cita como ejemplos del esquema anterior.

El [guion de video](GUION.md) reparte una presentación de unos diez minutos entre Kevin, Jhojan y Saregom, con comandos y resultados para cada demostración.

El modelo Mongo conserva `hobbies` y `recompensas` como catálogos. Cada estudiante contiene un arreglo de hobbies realizados y, dentro de cada hobby, las realizaciones con fecha y recompensa. El nombre del hobby y los datos de recompensa se duplican en los documentos para simplificar las lecturas; cambios en los catálogos requieren actualizar esas copias. Los identificadores de las cuatro entidades siguen siendo los del SQL.

## Arranque

Desde esta carpeta:

```bash
docker compose up -d
docker compose exec -T mongo1 mongosh --quiet /work/iniciar_replica.mongodb.js
docker compose exec -T mongo1 mongosh --quiet --eval 'while (!db.hello().isWritablePrimary) sleep(500); printjson(rs.status().members.map(m => ({name:m.name,state:m.stateStr})))'
docker compose exec -T mongo1 mongosh --quiet /work/cargar_datos.mongodb.js
```

El script de carga elimina y vuelve a crear **solo** `estudiantes`, `hobbies` y `recompensas` de la base `hobbies_mongo`; úsalo para reiniciar los experimentos. El Compose incluye `mongo_single` en el puerto 27021 para comparar rendimiento con una instancia independiente. Los datos persistentes quedan en `mongo/runtime/`, una carpeta local ignorada por Git.

## Consultas

```bash
docker compose exec -T mongo1 mongosh --quiet /work/consultas.mongodb.js
```

Las 16 secciones del archivo corresponden, por número, a las 16 consultas de `DistribuidasTaller1/consultas.sql`: búsquedas, hobbies por estudiante, realizaciones, totales por estudiante/hobby/recompensa/fecha, promedio y filtros. La consulta 5 cuenta hobbies con al menos una realización; la 6 incluye estudiantes sin realizaciones. Las fechas se almacenan como UTC y el rango de septiembre usa límite superior exclusivo.

### Otras consultas para presentar el laboratorio

El guion del primer taller destacaba, entre otros, los hobbies 1, 2, 4 y 17. Las seis consultas de `consultas_nuevas.mongodb.js` se centran en los IDs 22, 24, 29, 31, 32, 37, 39 y 40: pescar en volcanes, coleccionar tréboles de mala suerte, secar la ropa en agua, llevar calculadoras a exámenes de español, darle la bendición a ateos, cepillarse con agua del inodoro, ir a la universidad con maletas de rueditas y contratar abogados para sacar las muelas del juicio. Cada uno ya tiene entre 49 y 51 realizaciones en el dataset original, por lo que **no se cambiaron las semillas** ni se alteró la comparación con el SQL.

```bash
docker compose exec -T mongo1 mongosh --quiet /work/consultas_nuevas.mongodb.js
# Las mismas consultas desde un secundario:
docker compose exec -T mongo2 mongosh --quiet --eval 'db.getMongo().setReadPref("secondary"); load("/work/consultas_nuevas.mongodb.js")'
```

| Consulta | Pregunta de la demostración | Qué muestra de MongoDB |
| --- | --- | --- |
| 1 | ¿Quién pescó en volcanes y cuándo? | Un `find` recupera fechas y recompensas embebidas sin cruces. |
| 2 | ¿Quién combinó secar la ropa en agua con cepillarse con agua del inodoro? | `$all` busca dos hobbies dentro del mismo arreglo; hay cuatro estudiantes. |
| 3 | ¿Cómo cambia la actividad de tres hobbies a lo largo de los meses? | `$unwind` despliega las realizaciones y `$group` calcula una serie mensual. |
| 4 | ¿Qué estudiantes acumulan varios hobbies del conjunto elegido? | `$filter` y `$map` procesan arreglos dentro de cada documento. |
| 5 | ¿Qué recompensas suman más entre estos hobbies? | Una agregación por realización, comparable con `GROUP BY` del SQL. |
| 6 | ¿Cuánto lee Mongo para encontrar a quienes pescan en volcanes? | `explain` muestra el uso del índice multikey sobre `hobbies.hobby_id`. |

Para mostrar un coste del modelo documental, ejecuta `docker compose exec -T mongo1 mongosh --quiet /work/experimento_modelo.mongodb.js`. El script renombra temporalmente “Pescar en volcanes” **solo en el catálogo**, imprime el nombre distinto que conservan los documentos de estudiantes y restaura el nombre original en `finally`. La prueba local encontró 29 documentos de estudiantes que habría que sincronizar si el cambio fuera permanente. Esta es una diferencia útil frente a la tabla normalizada del primer taller: el dato embebido acelera la lectura conjunta, pero una modificación del catálogo requiere actualizar sus copias.

## Experimento 1: escritura visible en otros nodos

Conecta al primario `mongo1` y crea los documentos de prueba:

```bash
docker compose exec -T mongo1 mongosh --quiet --eval 'db.getSiblingDB("hobbies_mongo").estudiantes.insertOne({_id:1000,nombre:"Prueba Nodo 1",edad:25,codigo:"20261010001",hobbies:[]})'
docker compose exec -T mongo2 mongosh --quiet --eval 'db.getMongo().setReadPref("secondary"); printjson(db.getSiblingDB("hobbies_mongo").estudiantes.findOne({_id:1000}))'
docker compose exec -T mongo1 mongosh --quiet --eval 'db.getSiblingDB("hobbies_mongo").estudiantes.insertOne({_id:2000,nombre:"Prueba Nodo 2",edad:27,codigo:"20261010002",hobbies:[]})'
docker compose exec -T mongo3 mongosh --quiet --eval 'db.getMongo().setReadPref("secondary"); db.getSiblingDB("hobbies_mongo").estudiantes.find({_id:{$in:[1000,2000]}}).forEach(printjson)'
docker compose exec -T mongo1 mongosh --quiet --eval 'db.getSiblingDB("hobbies_mongo").estudiantes.deleteMany({_id:{$in:[1000,2000]}})'
```

MongoDB replica desde el primario a los secundarios de forma asíncrona: si una lectura inmediata aún no encuentra el dato, repítela tras unos instantes. A diferencia de CockroachDB, el secundario no acepta escrituras normales; la segunda inserción se envía al primario y luego se verifica en el tercero.

## Experimento 2: campo país y hobbies por país

```bash
docker compose exec -T mongo1 mongosh --quiet /work/experimento_pais.mongodb.js
docker compose exec -T mongo2 mongosh --quiet /work/consultas_pais.mongodb.js
```

Mongo no necesita `ALTER TABLE`: `updateMany` agrega `pais` a los documentos. El validador permite ese campo. `consultas_pais.mongodb.js` incluye todos los empates del hobby más popular por país, como `hobbies_por_pais.sql`. Para limpiar: `docker compose exec -T mongo1 mongosh --quiet --eval 'db.getSiblingDB("hobbies_mongo").estudiantes.updateMany({},{$unset:{pais:""}})'`.

## Experimento 3: tolerancia a fallos

Confirma `rs.status()` con los tres nodos. Ejecuta una consulta desde `mongo2` usando `db.getMongo().setReadPref("secondary")`. Detén `mongo3` con `docker compose stop mongo3` y repite la consulta; una escritura en `mongo1` también debe seguir funcionando después de la elección/estabilización. Detén `mongo2`: con un solo miembro no hay mayoría para elegir primario, así que las escrituras con reconocimiento de mayoría no pueden confirmarse. Restaura con `docker compose start mongo2 mongo3` y espera a que `rs.status()` marque los tres miembros sanos. Las lecturas directas a secundarios pueden seguir respondiendo sin mayoría; eso no prueba disponibilidad de escrituras.

## Experimento 4: rendimiento

Carga el mismo dataset en la instancia independiente y ejecuta la misma consulta 9 en ambos escenarios:

```bash
docker compose exec -T mongo_single mongosh --quiet /work/cargar_datos.mongodb.js
docker compose exec -T mongo_single mongosh --quiet /work/benchmark.mongodb.js
docker compose exec -T mongo1 mongosh --quiet /work/benchmark.mongodb.js
```

El script hace 5 corridas de calentamiento y 30 medidas por escenario; imprime mediana, percentil 95 y documentos examinados. Registra también hardware y versión de MongoDB. Un replica set replica datos, pero una consulta dirigida al primario no se reparte automáticamente entre nodos; no se debe presentar como mejora de rendimiento por paralelismo. Para comparar lecturas concurrentes, reparte clientes entre secundarios explícitamente y reporta también el coste de replicación de escrituras.

El archivo `Hobbies.mongodb.js` corresponde al esquema anterior (correo y tabla intermedia); no se usa para este laboratorio.

## Verificación local (2026-11-30)

Con MongoDB 8.0 se cargaron 500 estudiantes, 40 hobbies, 40 recompensas y 2.000 realizaciones. Las 16 consultas terminaron sin errores; la consulta 8 devolvió 2.000 realizaciones y un total de 582.943. La consulta 14 devolvió un promedio de 291,47 y la 15 encontró 180 realizaciones en septiembre por un total de 50.829. Los dos documentos de prueba escritos en el primario se leyeron desde ambos secundarios. Con un secundario detenido se confirmó una escritura con mayoría; con dos detenidos el miembro restante perdió el estado de primario. Tras restaurarlos, los tres miembros volvieron a `PRIMARY`/`SECONDARY` y se eliminaron los registros de prueba.

La consulta 9 examinó 500 documentos en ambos escenarios. En una corrida secuencial de 30 muestras, la mediana fue 2,75 ms en la instancia independiente y 2,79 ms en el primario del replica set; el percentil 95 fue 3,52 ms y 4,18 ms, respectivamente. Son medidas locales de una sola corrida, con los dos escenarios levantados en el mismo equipo; no demuestran una ventaja general de rendimiento.
