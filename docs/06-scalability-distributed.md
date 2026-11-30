# 06. Escalabilidad: Sharding y Réplicas

La necesidad de procesar peticiones masivas y volúmenes de datos que superan la capacidad física de una sola máquina motivó el desarrollo de las arquitecturas de bases de datos distribuidas.

---

## 1. Escalamiento Vertical (*Scale-Up*) vs Horizontal (*Scale-Out*)

```mermaid
flowchart TD
    subgraph Escalamiento_Vertical [Escalamiento Vertical (Scale-Up - Típico SQL)]
        V1["Servidor Único\n8 Cores, 32GB RAM"] -->|Comprar Hardware Caro| V2["Supercomputador\n128 Cores, 1TB RAM"]
    end

    subgraph Escalamiento_Horizontal [Escalamiento Horizontal (Scale-Out - Típico NoSQL)]
        H1["Nodo 1\n(Commodity)"]
        H2["Nodo 2\n(Commodity)"]
        H3["Nodo 3\n(Commodity)"]
        H4["Nodo N...\n(Elástico)"]
    end
```

| Criterio | Escalamiento Vertical (SQL) | Escalamiento Horizontal (NoSQL) |
| :--- | :--- | :--- |
| **Mecanismo** | Mejorar hardware del servidor existente (CPU, RAM, SSD NVMe). | Agregar más máquinas estándar (*commodity hardware*) al clúster. |
| **Límite Físico** | Existe un techo técnico de hardware comercial disponible. | Prácticamente ilimitado (miles de nodos). |
| **Costo** | Exponencial a mayor tamaño de máquina. | Lineal y elástico (pagar solo por máquinas encendidas). |
| **Punto Único de Falla** | Alto si no hay clúster activo-pasivo de respaldo. | Tolerancia nativa a fallos; si un nodo cae, los demás continúan. |
| **Complejidad de Software** | Baja: el código de la aplicación no cambia. | Media/Alta: requiere particionamiento de claves y balanceo. |

---

## 2. Estrategias de Replicación

La replicación resuelve dos problemas fundamentales: **alta disponibilidad** y **distribución de carga de lectura**.

### A. Replicación Primario-Secundario (MongoDB Replica Set)
- **Un nodo Primario (Leader):** Recibe todas las escrituras. Escribe en su registro de operaciones (`oplog`).
- **Múltiples Secundarios (Followers):** Replican el `oplog` de forma asíncrona.
- **Elección Automática:** Si el Primario cae, los secundarios realizan una votación mediante el algoritmo de consenso (Raft-like) para elegir un nuevo Primario en segundos.

```mermaid
sequenceDiagram
    autonumber
    actor Cliente
    participant Primario as Nodo Primario
    participant Secundario1 as Nodo Secundario 1
    participant Secundario2 as Nodo Secundario 2

    Cliente->>Primario: insertOne(estudiante)
    Primario->>Primario: Escribe en disco + oplog
    Primario-->>Cliente: Ack (Escritura exitosa)
    par Replicación Asíncrona
        Primario-->>Secundario1: Sincroniza oplog
        Primario-->>Secundario2: Sincroniza oplog
    end
```

### B. Consistencia Ajustable (Read/Write Concerns)
En MongoDB es posible configurar la garantía de durabilidad en cada consulta:
- `w: 1`: Escritura confirmada únicamente por el nodo primario (rápido, pero vulnerable si cae antes de replicar).
- `w: "majority"`: Confirmada cuando la mayoría estricta de réplicas haya escrito el cambio en su journal (garantía anti-pérdida).

---

## 3. Particionamiento Horizontal (*Sharding*)

El *Sharding* divide un conjunto masivo de datos entre múltiples máquinas independientes, de modo que cada nodo almacena una porción del total.

```mermaid
flowchart TD
    App["Aplicación"] --> Router["Router (mongos / Balanceador)"]
    Config["Config Servers (Metadatos de Rangos)"] <--> Router

    Router --> Shard1["Shard 1\n(Estudiantes ID 1 - 100,000)"]
    Router --> Shard2["Shard 2\n(Estudiantes ID 100,001 - 200,000)"]
    Router --> Shard3["Shard 3\n(Estudiantes ID 200,001 - 300,000)"]
```

### Estrategias de Elección de Shard Key:
1. **Sharding por Rango (*Ranged Sharding*):**
   - Agrupa documentos por intervalos continuos de valores.
   - *Ventaja:* Consultas por rango muy eficientes.
   - *Riesgo:* Cuello de botella en escrituras con claves monótonas crecientes (e.g., auto-incrementables o timestamps).
2. **Sharding por Hash (*Hashed Sharding*):**
   - Aplica una función hash a la clave para dispersar los datos uniformemente.
   - *Ventaja:* Distribución de escrituras balanceada y sin puntos calientes (*hotspots*).

---

## 4. ¿Por qué los JOINs son el talón de Aquiles del Sharding en SQL?

En una base de datos SQL distribuida:
- Si la tabla `ESTUDIANTE` está particionada en el Servidor A y la tabla `REALIZACION_HOBBY` está en el Servidor B, un `JOIN` requiere transferir millones de registros a través del cable de red local entre servidores (*Cross-Node Network Shuffling*).
- Esto destruye el rendimiento y la latencia.
- **Ventaja de NoSQL:** Al tener los hobbies y realizaciones **embebidos dentro del documento del estudiante**, toda la información reside en el mismo Shard, eliminando el tráfico de red inter-nodo.
