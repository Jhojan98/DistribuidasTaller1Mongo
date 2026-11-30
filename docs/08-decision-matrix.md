# 08. Matriz de Selección y Conclusión

## 1. Diagrama de Decisión Arquitectónica

Utiliza este árbol de decisión para determinar si un requerimiento de software debe implementarse en SQL, NoSQL o un modelo híbrido:

```mermaid
flowchart TD
    Inicio(["Inicio: Nuevo Proyecto / Módulo"]) --> Q1{"¿El esquema de datos es estable\ny altamente estructurado?"}

    Q1 -- Sí --> Q2{"¿Requiere transacciones ACID\nmulti-entidad críticas (e.g. contabilidad)?"}
    Q1 -- No --> Q3{"¿Datos semiestructurados, variables\no jerárquicos (JSON)?"}

    Q2 -- Sí --> SQL["Elegir SQL Relacional\n(PostgreSQL / MySQL)"]
    Q2 -- No --> Q4{"¿El volumen superará la capacidad\nde un solo servidor masivo?"}

    Q3 -- Sí --> NoSQL_Doc["Elegir NoSQL Documental\n(MongoDB)"]
    Q4 -- Sí --> NoSQL_Dist["Elegir NoSQL Distribuido\n(Cassandra / DynamoDB / MongoDB Sharded)"]
    Q4 -- No --> SQL
```

---

## 2. Matriz Comparativa Exhaustiva

| Característica | SQL (PostgreSQL, MySQL, Oracle) | NoSQL (MongoDB, DynamoDB, Cassandra) |
| :--- | :--- | :--- |
| **Nivel de Madurez** | > 40 años; estándares ANSI sumamente estables | > 15 años; ecosistema maduro y en rápida evolución |
| **Modelo de Concurrencia** | Bloqueo pesimista / MVCC fuerte | Control de concurrencia optimista / Atómico a nivel doc |
| **Flexibilidad de Esquema** | Baja (requiere migraciones DDL) | Alta (esquema dinámico o evolutivo) |
| **Complejidad de Consultas** | Ilimitada (soporta CTEs, Window Functions, JOINs recursivos) | Optimizada para el patrón de modelado previsto |
| **Sobrecarga de Red en Clúster** | Alta si se realizan JOINs distribuidos | Mínima si los datos se modelan embebidos |
| **Riesgo Principal** | Cuello de botella en escalabilidad vertical | Posible inconsistencia por desnormalización descuidada |

---

## 3. El Enfoque Moderno: Persistencia Políglota (*Polyglot Persistence*)

En la arquitectura de microservicios contemporánea, la pregunta ya no es *"¿SQL o NoSQL para toda mi empresa?"*, sino **"¿Cuál es el motor adecuado para cada caso de uso?"**:

```mermaid
flowchart LR
    App["Arquitectura de Microservicios"]
    App -->|Transacciones Financieras| RDBMS["PostgreSQL (SQL - ACID)"]
    App -->|Catálogo de Productos y Perfiles| Mongo["MongoDB (NoSQL Documental)"]
    App -->|Caché y Sesiones Rápidas| Redis["Redis (NoSQL Clave-Valor)"]
    App -->|Análisis de Red Social / Amigos| Graph["Neo4j (NoSQL Grafo)"]
```

---

## 4. Conclusiones para Bases de Datos Distribuidas

1. **La Estructura Dicta el Rendimiento:** En SQL, el diseño se enfoca en **cómo son los datos** (entidades y relaciones puras). En NoSQL, el diseño se enfoca en **cómo se van a consultar los datos** (patrones de acceso de la aplicación).
2. **El Mito de la Ausencia de Esquema:** Todo sistema en producción tiene un esquema; la diferencia radica en si la validación la asume el motor de base de datos (`PostgreSQL` / `$jsonSchema` en Mongo) o el código de la aplicación.
3. **El Costo del Teorema CAP:** En un entorno distribuido real, el aislamiento y la consistencia perfecta siempre tienen un precio en latencia o disponibilidad. Comprender este compromiso es la habilidad definitoria de un ingeniero de bases de datos avanzadas.
