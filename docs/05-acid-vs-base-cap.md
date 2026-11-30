# 05. Consistencia: ACID vs BASE y Teorema CAP

En la asignatura de **Bases de Datos Distribuidas**, los dos conceptos teóricos más determinantes son el modelo transaccional y el comportamiento del clúster ante fallos de red.

---

## 1. ACID: El Estándar Relacional

Los motores SQL tradicionales fueron concebidos para garantizar la integridad absoluta de cada transacción:

```mermaid
flowchart LR
    A["Atomicidad (All or Nothing)"] --> T["Transacción Segura"]
    C["Consistencia (Reglas de Integridad)"] --> T
    I["Aislamiento (Concurrencia)"] --> T
    D["Durabilidad (WAL / Persistencia)"] --> T
```

- **Atomicidad (A):** O se ejecutan todas las operaciones de la transacción, o ninguna tiene efecto (`COMMIT` o `ROLLBACK`).
- **Consistencia (C):** La base de datos pasa de un estado válido a otro, cumpliendo todas las restricciones (`NOT NULL`, claves foráneas, triggers).
- **Aislamiento (I):** Las transacciones concurrentes no interfieren entre sí. Niveles de aislamiento ANSI SQL:
  1. *Read Uncommitted* (permite lecturas sucias).
  2. *Read Committed* (evita lecturas sucias).
  3. *Repeatable Read* (evita lecturas no repetibles).
  4. *Serializable* (aislamiento perfecto mediante bloqueos o MVCC).
- **Durabilidad (D):** Una vez confirmada la transacción, los datos persisten incluso ante apagones repentinos del servidor (mediante *Write-Ahead Log - WAL*).

---

## 2. BASE: El Modelo NoSQL

Para alcanzar alta disponibilidad y baja latencia en miles de nodos distribuidos geográficamente, muchos sistemas NoSQL flexibilizan el modelo ACID y adoptan **BASE**:

- **B - Basically Available (Disponibilidad Básica):** El sistema garantiza disponibilidad para todas las peticiones, aunque algunas respuestas puedan reflejar datos desactualizados o degradados.
- **S - Soft State (Estado Blando/Cambiante):** El estado del sistema puede fluctuar con el tiempo sin que medien nuevas operaciones, debido al proceso de sincronización en segundo plano.
- **E - Eventual Consistency (Consistencia Eventual):** Si no se realizan nuevas escrituras, eventualmente todas las réplicas convergerán hacia el mismo dato exacto.

---

## 3. El Teorema CAP (Eric Brewer)

El Teorema CAP establece que un sistema de datos distribuido únicamente puede garantizar **dos de las tres propiedades siguientes al mismo tiempo**:

```mermaid
flowchart TD
    subgraph CAP [Teorema CAP de Brewer]
        C["Consistencia (C)\nTodas las réplicas ven el mismo dato"]
        A["Disponibilidad (A)\nToda petición recibe respuesta sin error"]
        P["Tolerancia a Particiones (P)\nEl sistema sobrevive a caídas de red entre nodos"]
    end
    C --- P
    A --- P
    C --- A
```

### La Realidad de las Redes Distribuidas:
En cualquier red física distribuida, los cables se desconectan, los enrutadores fallan y los paquetes se pierden. Por lo tanto, **la Tolerancia a Particiones ($P$) no es negociable**. La decisión real de arquitectura ocurre durante una partición:

<!-- tabs:start -->

#### **Sistemas CP (Consistencia + Tolerancia a Partición)**

- **Comportamiento:** Si un nodo queda aislado por una falla de red, **rechaza las lecturas o escrituras** antes que devolver un dato desactualizado o generar un conflicto (*split-brain*).
- **Ejemplos:** MongoDB (con réplicas y quórum estándar), Google Cloud Spanner, Apache HBase, Redis (modo clúster estándar).
- **Ideal para:** Sistemas bancarios, control de inventario estricto, cobros.

#### **Sistemas AP (Disponibilidad + Tolerancia a Partición)**

- **Comportamiento:** Durante una partición, todos los nodos continúan aceptando lecturas y escrituras locales. Cuando la red se restablece, el sistema resuelve los conflictos (e.g., *Last-Write-Wins* o *Vector Clocks*).
- **Ejemplos:** Apache Cassandra, Amazon DynamoDB, CouchDB.
- **Ideal para:** Redes sociales, carritos de compra e-commerce, registros de métricas IoT.

#### **Sistemas CA (Consistencia + Disponibilidad)**

- **Comportamiento:** Garantizan consistencia y disponibilidad total **solo si la red nunca falla**.
- **Realidad:** Corresponden a bases de datos relacionales tradicionales monolíticas (PostgreSQL o MySQL en un único servidor). Si se distribuyen sobre una red, forzosamente deben elegir entre $CP$ o $AP$.

<!-- tabs:end -->

---

## 4. Más allá de CAP: El Teorema PACELC (Daniel Abadi)

El teorema CAP solo describe el comportamiento **cuando hay una falla de partición**. ¿Qué sucede en condiciones normales? El teorema **PACELC** lo complementa:

> **Si hay Partición ($P$):** ¿prefieres Disponibilidad ($A$) o Consistencia ($C$)?
> **Else ($E$ - en funcionamiento normal):** ¿prefieres Latencia ($L$) o Consistencia ($C$)?

| Base de Datos | Clasificación PACELC | Explicación |
| :--- | :--- | :--- |
| **MongoDB** | **PC / EC** | En partición prefiere consistencia ($C$). En operación normal prefiere consistencia ($C$) leyendo del nodo Primario. |
| **Apache Cassandra** | **PA / EL** | En partición prefiere disponibilidad ($A$). En operación normal prefiere baja latencia ($L$) escribiendo en cualquier nodo. |
| **PostgreSQL Monolítico** | **PC / EC** | Garantía transaccional estricta a costa de latencia de sincronización. |
