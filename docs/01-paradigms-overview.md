# 01. Paradigmas: SQL vs NoSQL

## 1. El Paradigma Relacional (SQL)

El modelo relacional fue introducido por **Edgar F. Codd en 1970** en los laboratorios de IBM. Se fundamenta en la **teoría matemática de conjuntos** y la **lógica de predicados de primer orden**.

### Principios Fundamentales de SQL
- **Relaciones como Tablas:** Los datos se estructuran en relaciones bidimensionales llamadas tablas.
- **Tuplas y Atributos:** Cada fila es una tupla irrepetible identificada por una clave primaria (*Primary Key*), y cada columna representa un atributo con un tipo de dato estricto.
- **Álgebra Relacional:** Las consultas se expresan mediante proyecciones ($\pi$), selecciones ($\sigma$), productos cartesianos y uniones (*joins*).
- **Esquema en Escritura (*Schema-on-Write*):** El motor exige que la estructura física de la tabla (columnas, tipos, restricciones) exista y sea validada antes de aceptar cualquier inserción.

```mermaid
flowchart LR
    subgraph Modelo_Relacional [Modelo Relacional SQL]
        T1["Tabla: ESTUDIANTE\n(ID, Nombre, Edad)"]
        T2["Tabla: HOBBY\n(ID, Nombre)"]
        T3["Tabla Intermedia: ESTUDIANTE_HOBBY\n(ESTUDIANTE_ID, HOBBY_ID)"]
        T1 ---|Clave Foránea| T3
        T2 ---|Clave Foránea| T3
    end
```

---

## 2. El Movimiento NoSQL ("Not Only SQL")

A mediados de la década de 2000, gigantes de la web como Google (Bigtable) y Amazon (Dynamo) enfrentaron retos que los sistemas RDBMS tradicionales no podían satisfacer con eficiencia:
- Volúmenes masivos de datos no estructurados o semiestructurados (*Big Data*).
- Necesidad de alta disponibilidad sin caídas en clústeres distribuidos globales.
- Costos prohibitivos de escalamiento vertical (servidores monolíticos de gran tamaño).

El término **NoSQL** no significa "enemigo de SQL", sino **"Not Only SQL"** (No solo SQL). Su filosofía prioriza la flexibilidad, el escalamiento horizontal y patrones de acceso optimizados para lectura o escritura intensiva.

---

## 3. Las Cuatro Familias de NoSQL

NoSQL no es una tecnología homogénea; se divide en cuatro grandes arquitecturas según su modelo de datos:

```mermaid
mindmap
  root((Bases de Datos NoSQL))
    Documentales
      MongoDB
      CouchDB
      Amazon DocumentDB
      Formato JSON/BSON
      Modelado Jerárquico
    Clave-Valor
      Redis
      Amazon DynamoDB
      Memcached
      Acceso O de 1 por Llave
      Caché y Sesiones
    Columnares
      Apache Cassandra
      ScyllaDB
      Google Bigtable
      Familias de Columnas
      Grandes volúmenes de escritura
    Grafos
      Neo4j
      Amazon Neptune
      OrientDB
      Nodos y Aristas
      Redes y Grafos Sociales
```

### A. Documentales (e.g., MongoDB, CouchDB)
- **Estructura:** Almacenan datos en documentos semiestructurados, comúnmente en formato **BSON** (Binary JSON) o JSON.
- **Ventaja:** Permiten estructuras anidadas (arrays y subdocumentos) que reflejan directamente los objetos de los lenguajes de programación modernos.
- **Uso ideal:** Aplicaciones web modernas, perfiles de usuario, e-commerce, content management systems (CMS).

### B. Clave-Valor (e.g., Redis, DynamoDB)
- **Estructura:** Tablas hash distribuidas donde cada clave única apunta a un valor binario o primitivo.
- **Ventaja:** Latencias ultra bajas (submilisegundo) con complejidad algorítmica $O(1)$.
- **Uso ideal:** Gestión de sesiones, carritos de compras temporales, cachés de alta velocidad, tablas de clasificación.

### C. Columnares / Familias de Columnas (e.g., Apache Cassandra, ScyllaDB)
- **Estructura:** Organizan físicamente los datos por columnas en lugar de filas. Una fila puede tener millones de columnas dinámicas.
- **Ventaja:** Altísima tasa de escritura y compresión superior para análisis de columnas específicas.
- **Uso ideal:** Series de tiempo (*time-series*), telemetría de IoT, logs de auditoría masivos.

### D. Basadas en Grafos (e.g., Neo4j, Amazon Neptune)
- **Estructura:** Nodos (entidades), Aristas (relaciones dirigidas/bidireccionales) y Propiedades.
- **Ventaja:** Recorrer relaciones complejas de muchos niveles sin el costo exponencial de múltiples `JOIN`.
- **Uso ideal:** Redes sociales, motores de recomendación, detección de fraude financiero, árboles de dependencias.

---

## 4. Comparativa Conceptual: Schema-on-Write vs Schema-on-Read

<!-- tabs:start -->

#### **Schema-on-Write (SQL)**

- **Definición:** El esquema se declara antes de ingresar cualquier dato (`CREATE TABLE ...`).
- **Validación:** Si un campo intenta ingresar con un tipo inválido o violando una restricción de integridad (`NOT NULL`, `CHECK`, `FOREIGN KEY`), el motor **aborta la transacción**.
- **Ventaja:** Garantía absoluta de consistencia semántica en todo el almacenamiento.
- **Desventaja:** Las migraciones de esquema en producción (`ALTER TABLE`) pueden bloquear tablas enteras y ralentizar el desarrollo ágil.

#### **Schema-on-Read (NoSQL)**

- **Definición:** La estructura del dato se interpreta en el momento de la lectura. Dos documentos en la misma colección pueden tener campos y tipos distintos.
- **Validación:** Tradicionalmente delegada a la capa de aplicación (e.g., Mongoose en Node.js, Pydantic en Python), aunque motores como MongoDB permiten validación nativa mediante `$jsonSchema`.
- **Ventaja:** Alta velocidad de iteración y flexibilidad para estructuras polimórficas.
- **Desventaja:** Riesgo de inconsistencias si la aplicación comete errores en la deserialización.

<!-- tabs:end -->
