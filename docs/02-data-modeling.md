# 02. Modelado de Datos y Esquemas

El modelado de datos representa la diferencia más profunda entre el mundo relacional y el no relacional. Determina cómo se almacenan físicamente los datos, cómo se leen y cuánto cuesta actualizarlos.

---

## 1. El Enfoque Relacional: Normalización y Claves

En las bases de datos relacionales, el objetivo supremo del modelado es **evitar la redundancia de datos** y garantizar la **integridad referencial** mediante formas normales (1NF, 2NF, 3NF, BCNF).

### Características Clave:
1. **Descomposición:** Si una entidad tiene una relación $1:N$ o $N:M$, se descompone en tablas independientes conectadas por claves foráneas (`FOREIGN KEY`).
2. **Tablas Intermedias:** Las relaciones muchos a muchos ($N:M$) requieren una tabla de unión (junction table) con una clave primaria compuesta.
3. **Costo en Lectura:** Para recomponer el objeto de negocio completo, el motor debe ejecutar múltiples operaciones `JOIN`, lo cual consume memoria y CPU a medida que crecen las tablas.

```mermaid
erDiagram
    ESTUDIANTE ||--o{ ESTUDIANTE_HOBBY : participa
    HOBBY ||--o{ ESTUDIANTE_HOBBY : asignado
    ESTUDIANTE_HOBBY ||--o{ REALIZACION_HOBBY : genera
    RECOMPENSA ||--o{ REALIZACION_HOBBY : premia

    ESTUDIANTE {
        int ID PK
        string NOMBRE
        int EDAD
        string CORREO_ELECTRONICO
    }
    HOBBY {
        int ID PK
        string NOMBRE
    }
    ESTUDIANTE_HOBBY {
        int ESTUDIANTE_ID PK, FK
        int HOBBY_ID PK, FK
    }
    RECOMPENSA {
        int ID PK
        string NOMBRE
        int VALOR
    }
    REALIZACION_HOBBY {
        int ID PK
        int ESTUDIANTE_ID FK
        int HOBBY_ID FK
        int RECOMPENSA_ID FK
        date FECHA
    }
```

---

## 2. El Enfoque Documental: Embebido vs Referencia

En bases de datos documentales (como MongoDB), los datos que se consultan juntos **se almacenan juntos** en un solo documento (*Data Locality*).

```mermaid
flowchart TD
    subgraph DocEstudiante ["Documento Estudiante (MongoDB)"]
        id["_id: 1"]
        nom["nombre: 'Ana Garcia'"]
        email["correo_electronico: 'ana@ejemplo.com'"]
        subgraph ArrHobbies ["Array: hobbies [ ]"]
            subgraph Hobby1 ["Hobby: Dormir"]
                h1_id["hobby_id: 1"]
                h1_nom["nombre: 'Dormir'"]
                subgraph Rec1 ["Subdocumento: recompensa"]
                    r1_val["valor: 1"]
                end
                subgraph ArrRealiz ["Array: realizaciones [ ]"]
                    rz1["{ realizacion_id: 1, fecha: 2026-09-01 }"]
                end
            end
        end
    end
```

### ¿Cuándo Embeber (Embedding / Desnormalización)?
- Relaciones $1:1$ de acceso simultáneo.
- Relaciones $1:\text{Pocos}$ donde el número de hijos está acotado (e.g., las direcciones de un cliente, los números telefónicos).
- Cuando los subdocumentos pertenecen estrictamente a la entidad padre y no tienen ciclo de vida independiente.
- **Beneficio:** Lectura atómica en una sola operación I/O de disco sin `JOIN`.

### ¿Cuándo Referenciar (Referencing / Normalización)?
- Relaciones $1:\text{Muchos Infinitos}$ (e.g., millones de logs de un sensor). Si se embeben, se excedería el límite de **16 MB por documento en MongoDB**.
- Relaciones $N:M$ donde las entidades cambian con frecuencia y duplicarlas generaría inconsistencias masivas al actualizar.
- Catálogos compartidos de gran escala (como productos en un sistema de inventario).

---

## 3. Matriz Comparativa: Relacional vs Documental

| Dimensión | SQL (Normalizado) | NoSQL Documental (Embebido) |
| :--- | :--- | :--- |
| **Atomicidad de Escritura** | Transacción multi-tabla con `BEGIN ... COMMIT` | Transacción atómica en el documento raíz por defecto |
| **Velocidad de Lectura** | Menor si involucra $4$ o más `JOIN`s | Máxima; el documento completo se obtiene en $1$ solo `find()` |
| **Duplicación de Datos** | Nula (cero redundancia) | Controlada (se desnormaliza a favor de la velocidad) |
| **Sobrecarga de Actualización** | Mínima (se actualiza en un solo lugar) | Mayor si un dato desnormalizado cambia con frecuencia |
| **Desajuste de Impedancia (*Impedance Mismatch*)** | Alto: requiere mapeo Objeto-Relacional (ORM) para convertir tuplas a objetos | Nulo: el documento BSON mapea 1:1 con objetos JSON en el código |

---

## 4. Validación de Esquema en NoSQL (`$jsonSchema`)

Existe el mito de que NoSQL implica "anarquía sin reglas". Motores modernos como MongoDB incorporan validadores de esquema utilizando el estándar **JSON Schema**.

Esto combina lo mejor de ambos mundos:
1. **Flexibilidad:** Campos opcionales y polimorfismo.
2. **Gobernanza:** Validación de tipos primitivos (`bsonType`), campos obligatorios (`required`) y rangos (`minimum`, `maximum`) a nivel de base de datos antes de escribir.
