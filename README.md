# Taller de bases de datos distribuidas en MongoDB

Este repositorio adapta el dataset y el caso de estudio del taller SQL `DistribuidasTaller1` (CockroachDB) a MongoDB. El esquema es `ESTUDIANTE(id,nombre,edad,codigo)`, `HOBBY`, `RECOMPENSA` y `REALIZACION_HOBBY`. Los CSV incluidos son una copia del dataset original (500 estudiantes, 40 hobbies, 40 recompensas y 2.000 realizaciones), por lo que los dos talleres comparan el mismo conjunto de datos.

El [guion de video](GUION.md) reparte una presentación corta entre los integrantes del equipo, con los comandos y resultados de cada demostración.

## Cómo creamos los nodos con MongoDB y en qué se diferencia de CockroachDB

En MongoDB levantamos el clúster con un **replica set** llamado `rs0` formado por tres nodos (contenedores Docker): `mongo1`, `mongo2` y `mongo3`. Además levantamos un cuarto nodo suelto, `mongo_single`, que **no** pertenece al replica set y sirve para comparar rendimiento al final.

### Cómo se gestionan los nodos

- Los tres nodos del replica set guardan **la misma copia completa** de la base `hobbies_mongo`. No se parten los datos entre ellos: cada uno tiene todo.
- El replica set elige **un único nodo primario** (`mongo1`) y deja a los otros dos como **secundarios** (`mongo2` y `mongo3`).
- **Primario = lectura y escritura.** Todas las escrituras (insertar, actualizar, borrar) entran por el primario.
- **Secundarios = solo lectura.** Copian de forma automática lo que escribe el primario (replicación) y sirven para leer, pero no aceptan escrituras.
- Si el primario se cae, los secundarios **votan** y eligen un nuevo primario, siempre que exista **mayoría (quórum)** de nodos vivos. Con 3 nodos, la mayoría son 2.

### Diferencia con CockroachDB (DistribuidasTaller1)

| | CockroachDB (Taller 1) | MongoDB (este taller) |
| --- | --- | --- |
| Dónde se escribe | En **cualquier** nodo | **Solo** en el primario |
| Dónde se lee | En cualquier nodo | Primario o secundarios |
| Reparto de datos | Reparte los datos entre nodos (sharding) | Cada nodo guarda **una copia completa** (replicación) |
| Modelo de datos | Tablas y filas (SQL rígido) | Documentos JSON flexibles |
| Si falla un nodo | El clúster sigue escribiendo | Hace falta **mayoría** para elegir primario y poder escribir |

En resumen: CockroachDB reparte y acepta escritura en todos los nodos; MongoDB replica todo en cada nodo y concentra la escritura en un primario. Esa diferencia es la que probamos en los experimentos.

## Arranque

Desde esta carpeta, levanta los contenedores e inicia la réplica y la carga de datos:

```bash
docker compose up -d
docker compose exec -T mongo1 mongosh --quiet /work/iniciar_replica.mongodb.js
docker compose exec -T mongo1 mongosh --quiet /work/cargar_datos.mongodb.js
```

Comprueba que los tres nodos estén sanos (uno `PRIMARY`, dos `SECONDARY`):

```bash
docker compose exec mongo1 mongosh --quiet --eval "rs.status().members.map(m => ({ name: m.name, state: m.stateStr }))"
```

El script de carga borra y vuelve a crear **solo** `estudiantes`, `hobbies` y `recompensas`; úsalo para reiniciar los experimentos. Para comparar rendimiento al final, carga también el nodo suelto:

```bash
docker compose exec -T mongo_single mongosh --quiet /work/cargar_datos.mongodb.js
```

# Experimentos

Para seguir los experimentos con comodidad, abre **tres terminales**, una por cada nodo del replica set, y en cada una entra a la base `hobbies_mongo`:

**Terminal 1 — mongo1 (primario):**

```bash
docker compose exec mongo1 mongosh
```

```javascript
use hobbies_mongo
```

**Terminal 2 — mongo2 (secundario):**

```bash
docker compose exec mongo2 mongosh
```

```javascript
use hobbies_mongo
```

**Terminal 3 — mongo3 (secundario):**

```bash
docker compose exec mongo3 mongosh
```

```javascript
use hobbies_mongo
```

Cada terminal queda conectada directamente a su nodo. Lo que escribas en mongo1 se replica a mongo2 y mongo3.

## Experimento 1: Replicación de escritura

**Idea:** escribimos en el nodo 1 (primario) y comprobamos que el dato aparece al leer desde el nodo 2 y el nodo 3. Así se ve la replicación automática.

**En la terminal 1 (mongo1)** inserta un estudiante nuevo de 100 años:

```javascript
db.estudiantes.insertOne({ _id: 9999, nombre: "Matusalen Perez", edad: 100, codigo: "99999999999", hobbies: [{ hobby_id: 1, nombre: "Hacer serenatas a sordos", realizaciones: [] }] })
```

**En la terminal 2 (mongo2)** consulta el top 3 de estudiantes más viejos. Debe aparecer de primero el estudiante recién insertado, con sus datos y sus hobbies, pero **sin las realizaciones**:

```javascript
db.estudiantes.aggregate([
  { $sort: { edad: -1, _id: 1 } },
  { $limit: 3 },
  { $project: { _id: 1, nombre: 1, edad: 1, codigo: 1,
      hobbies: { $map: { input: "$hobbies", as: "h",
        in: { hobby_id: "$$h.hobby_id", nombre: "$$h.nombre" } } } } }
])
```

**En la terminal 3 (mongo3)** repite exactamente la misma consulta:

```javascript
db.estudiantes.aggregate([
  { $sort: { edad: -1, _id: 1 } },
  { $limit: 3 },
  { $project: { _id: 1, nombre: 1, edad: 1, codigo: 1,
      hobbies: { $map: { input: "$hobbies", as: "h",
        in: { hobby_id: "$$h.hobby_id", nombre: "$$h.nombre" } } } } }
])
```

El mismo estudiante de 100 años aparece en los dos secundarios aunque solo se escribió en el primario: eso prueba que la escritura se replicó. (La replicación es casi inmediata; si no aparece al instante, repite la consulta.)

Para dejar la base limpia, borra el estudiante de prueba **en la terminal 1 (mongo1)**:

```javascript
db.estudiantes.deleteOne({ _id: 9999 })
```

## Experimento 2: Flexibilidad de los documentos

**Idea:** en SQL, agregar una columna nueva obliga a hacer `ALTER TABLE` sobre toda la tabla. En MongoDB cada documento es libre: podemos agregar campos nuevos solo a algunos estudiantes, sin tocar a los demás ni cambiar el esquema.

**En la terminal 1 (mongo1)** agrega una película favorita a dos estudiantes:

```javascript
db.estudiantes.updateOne(
  { nombre: "Paula Sanchez Mendoza" },
  { $set: { pelicula_favorita: "a todo gas", veces_pelicula_vista: 5 } }
)
```

```javascript
db.estudiantes.updateOne(
  { nombre: "Catalina Torres Restrepo" },
  { $set: { pelicula_favorita: "Las flipantes aventuras de alvin y sus tios", veces_pelicula_vista: 3 } }
)
```

Solo esos dos documentos ganaron los campos nuevos; los otros 498 estudiantes siguen igual. En SQL eso no es posible: la columna existiría (vacía) para todos.

**En la terminal 2 (mongo2)** consulta el top 3 de estudiantes que más dinero ganaron (suma del valor de sus recompensas), mostrando sus datos y sus hobbies **sin las realizaciones**. Como Paula y Catalina son las dos que más ganaron, salen de primeras y se ven los campos nuevos de película:

```javascript
db.estudiantes.aggregate([
  { $addFields: { dinero_total: { $sum: { $map: { input: "$hobbies", as: "h",
      in: { $sum: "$$h.realizaciones.valor" } } } } } },
  { $sort: { dinero_total: -1, _id: 1 } },
  { $limit: 3 },
  { $project: { _id: 1, nombre: 1, edad: 1, codigo: 1, dinero_total: 1,
      pelicula_favorita: 1, veces_pelicula_vista: 1,
      hobbies: { $map: { input: "$hobbies", as: "h",
        in: { hobby_id: "$$h.hobby_id", nombre: "$$h.nombre" } } } } }
])
```

Paula y Catalina aparecen con sus campos `pelicula_favorita` y `veces_pelicula_vista`; el tercer estudiante no los tiene, y eso está bien: Mongo no exige que todos los documentos sean iguales.

Para limpiar, **en la terminal 1 (mongo1)**:

```javascript
db.estudiantes.updateMany({}, { $unset: { pelicula_favorita: "", veces_pelicula_vista: "" } })
```

## Experimento 3: Cambio de rol cuando el primario falla (quórum)

**Idea:** mostrar que si el primario se cae, un secundario toma su lugar mientras haya mayoría; y que sin mayoría ya no se puede escribir.

Antes de empezar, `mongo1` es el primario. Compruébalo **en cualquier terminal**:

```javascript
rs.status().members.map(m => ({ name: m.name, state: m.stateStr }))
```

**Apaga mongo1** (desde una terminal normal del sistema, no dentro de mongosh):

```bash
docker compose stop mongo1
```

Ahora **en la terminal 2 (mongo2)** vuelve a mirar los roles. `mongo2` pasó a ser el nuevo primario:

```javascript
rs.status().members.map(m => ({ name: m.name, state: m.stateStr }))
```

Como quedan 2 nodos vivos (mongo2 y mongo3) todavía hay **mayoría**, así que se puede escribir. Inserta un hobby nuevo **en la terminal 2 (mongo2)**:

```javascript
db.hobbies.insertOne({ _id: 101, nombre: "Coleccionar agua de streamers" })
```

La inserción funciona porque el quórum (2 de 3) sigue en pie.

Ahora **apaga mongo3** (terminal del sistema):

```bash
docker compose stop mongo3
```

Queda un solo nodo vivo (mongo2). Un nodo solo **no es mayoría**, así que mongo2 deja de ser primario y pasa a secundario. Compruébalo **en la terminal 2 (mongo2)**:

```javascript
rs.status().members.map(m => ({ name: m.name, state: m.stateStr }))
```

Intenta insertar otro hobby **en la terminal 2 (mongo2)**. Ahora **falla** con un error de "not primary", porque sin quórum nadie puede escribir:

```javascript
db.hobbies.insertOne({ _id: 102, nombre: "Hobby sin quorum" })
```

Esto demuestra el papel del quórum: MongoDB prefiere **no escribir** antes que aceptar datos sin la seguridad de una mayoría.

Para restaurar todo, vuelve a levantar los nodos (terminal del sistema) y espera a que haya primario de nuevo:

```bash
docker compose start mongo1 mongo3
```

```bash
docker compose exec mongo2 mongosh --quiet --eval "rs.status().members.map(m => ({ name: m.name, state: m.stateStr }))"
```

Si quieres dejar el dataset como al inicio, recárgalo:

```bash
docker compose exec -T mongo1 mongosh --quiet /work/cargar_datos.mongodb.js
```

## Experimento 4: Rendimiento en paralelo — nodos distribuidos vs nodo aislado

**Idea:** correr una consulta muy pesada **dos veces al mismo tiempo** y comparar cuánto tarda cuando usamos nodos distribuidos frente a un solo nodo aislado.

La consulta pesada es `consulta_pesada.mongodb.js`: despliega las 2.000 realizaciones embebidas, hace varios cruces de la colección consigo misma y calcula rankings, acumulados y percentiles. Es intencionalmente costosa e imprime su **tiempo de ejecución** en milisegundos.

### Caso A — nodos distribuidos (reparten la carga)

Abre **dos terminales** apuntando a nodos **distintos** del replica set.

**Terminal A1 — mongo1 (primario):**

```bash
docker compose exec mongo1 mongosh --quiet /work/consulta_pesada.mongodb.js
```

**Terminal A2 — mongo2 (secundario):**

```bash
docker compose exec mongo2 mongosh --quiet /work/consulta_pesada.mongodb.js
```

Lanza las dos **al mismo tiempo**. Cada consulta corre en una máquina diferente, así que la carga se reparte. Anota los dos tiempos.

### Caso B — nodo aislado (una sola máquina)

Abre **dos terminales** apuntando al **mismo** nodo suelto `mongo_single`.

**Terminal B1 — mongo_single:**

```bash
docker compose exec mongo_single mongosh --quiet /work/consulta_pesada.mongodb.js
```

**Terminal B2 — mongo_single:**

```bash
docker compose exec mongo_single mongosh --quiet /work/consulta_pesada.mongodb.js
```

Lanza las dos **al mismo tiempo**. Ahora las dos consultas pelean por los recursos de la misma máquina. Anota los dos tiempos.

### Comparación

Las dos consultas en paralelo sobre **nodos distribuidos** terminan antes que las dos sobre el **nodo aislado**, porque cada nodo del replica set atiende una consulta por separado en lugar de competir por la CPU de una sola máquina. Así se ve la ventaja de distribuir la carga de lectura entre varios nodos.

## Conclusiones

- **Replicación (Exp. 1):** en MongoDB se escribe en el primario y el dato aparece solo en los secundarios de forma automática. Cada nodo tiene una copia completa, a diferencia de CockroachDB, que reparte los datos y acepta escritura en cualquier nodo.
- **Flexibilidad (Exp. 2):** los documentos no obligan a un esquema fijo. Podemos agregar campos a unos pocos estudiantes sin `ALTER TABLE` ni afectar a los demás, algo que el modelo rígido de SQL no permite.
- **Tolerancia a fallos y quórum (Exp. 3):** mientras exista mayoría de nodos, el clúster elige un nuevo primario y sigue escribiendo. Sin mayoría, MongoDB prefiere bloquear la escritura antes que arriesgar datos inconsistentes.
- **Rendimiento distribuido (Exp. 4):** repartir consultas pesadas entre varios nodos las termina más rápido que concentrarlas en una sola máquina, porque cada nodo trabaja en paralelo.

En conjunto, MongoDB prioriza la replicación y la consistencia de escritura en un primario, con un modelo de documentos flexible; CockroachDB prioriza repartir datos y aceptar escritura en cualquier nodo. Cada diseño favorece distintos tipos de aplicación.
