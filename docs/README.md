# Introducción General: SQL vs NoSQL

Bienvenido al portal de documentación técnica y comparativa entre **Bases de Datos Relacionales (SQL)** y **Bases de Datos No Relacionales (NoSQL)**.

Este material ha sido desarrollado con rigor conceptual para la cátedra de **Bases de Datos Distribuidas**, integrando la teoría con el caso de estudio práctico del sistema **Hobbies** desarrollado en **PostgreSQL** y **MongoDB**.

---

## 🎯 Arquitectura Conceptual

<div class="grid-2">
  <div class="card">
    <div class="card-title">
      <span class="badge badge-sql">SQL Relacional</span>
      <span>PostgreSQL / MySQL</span>
    </div>
    <p class="card-desc">
      Basado en el <strong>álgebra relacional</strong> y el rigor matemático de E. F. Codd (1970). Los datos se estructuran en tablas rígidas con claves primarias y foráneas, priorizando la <strong>integridad transaccional ACID</strong> y eliminando la redundancia mediante normalización.
    </p>
  </div>
  <div class="card">
    <div class="card-title">
      <span class="badge badge-nosql">NoSQL Documental</span>
      <span>MongoDB / Couchbase</span>
    </div>
    <p class="card-desc">
      Diseñado para el <strong>escalamiento horizontal elástico</strong> y el desarrollo ágil. Los datos se modelan en documentos semiestructurados (JSON/BSON) con estructuras anidadas (arrays y subdocumentos), priorizando la <strong>localidad de datos</strong> sobre los JOINs.
    </p>
  </div>
</div>

---

## ⚡ Tabla Comparativa de Criterios

| Criterio de Ingeniería | <span class="badge badge-sql">SQL (Relacional)</span> | <span class="badge badge-nosql">NoSQL (Documental)</span> |
| :--- | :--- | :--- |
| **Unidad de Almacenamiento** | Tablas, filas (tuplas) y columnas | Colecciones y documentos (BSON) |
| **Esquema de Datos** | **Rígido** (*Schema-on-Write*) con DDL previa | **Flexible** (*Schema-on-Read*) con `$jsonSchema` |
| **Integridad Referencial** | Nativa (`PRIMARY KEY`, `FOREIGN KEY`, `CHECK`) | Por diseño de embebido o validadores lógicos |
| **Unión de Entidades** | Operación `JOIN` nativa en el motor | Desnormalización en el documento o `$lookup` |
| **Garantías de Transacción** | **ACID** estricto por defecto | **BASE** (Consistencia Eventual), ACID opcional |
| **Modelo de Escalamiento** | Principalmente **Vertical** (*Scale-Up* - Hardware) | Nativo **Horizontal** (*Scale-Out* - Sharding) |
| **Tráfico en Clúster** | Alto en JOINs distribuidos (*network shuffling*) | Mínimo gracias a la agregación local del documento |

---

## 🧭 Módulos de la Documentación

<div class="grid-2">
  <div class="card">
    <div class="card-title">📖 Fundamentos Teóricos</div>
    <p class="card-desc">
      <a href="#/01-paradigms-overview">01. Paradigmas: SQL vs NoSQL</a><br>
      <a href="#/02-data-modeling">02. Modelado de Datos y Esquemas</a>
    </p>
  </div>
  <div class="card">
    <div class="card-title">💻 Implementación Práctica</div>
    <p class="card-desc">
      <a href="#/03-case-study-hobbies">03. Caso Práctico: Proyecto Hobbies</a><br>
      <a href="#/04-queries-and-crud">04. Mecánica de Consultas y CRUD</a>
    </p>
  </div>
  <div class="card">
    <div class="card-title">🌐 Sistemas Distribuidos</div>
    <p class="card-desc">
      <a href="#/05-acid-vs-base-cap">05. Consistencia: ACID vs BASE y CAP</a><br>
      <a href="#/06-scalability-distributed">06. Escalabilidad: Sharding y Réplicas</a>
    </p>
  </div>
  <div class="card">
    <div class="card-title">🎯 Rendimiento y Arquitectura</div>
    <p class="card-desc">
      <a href="#/07-indexing-performance">07. Rendimiento e Índices</a><br>
      <a href="#/08-decision-matrix">08. Matriz de Selección y Conclusión</a>
    </p>
  </div>
</div>

> [!TIP]
> **Navegación interactiva:** cambia entre el tema oscuro y claro con el botón de la esquina inferior derecha, usa la barra de búsqueda para localizar conceptos o explora las pestañas de código comparativas.
