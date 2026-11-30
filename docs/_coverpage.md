<!-- _coverpage.md -->

<div class="cover-meta">Bases de Datos Distribuidas — Semestre 10</div>

# SQL vs NoSQL

<p class="cover-subtitle">Arquitectura, modelado y sistemas distribuidos</p>

<p class="cover-lead">Una guía comparativa entre PostgreSQL y MongoDB construida sobre el caso real del proyecto Hobbies: esquemas, consultas, índices y decisiones de arquitectura distribuida.</p>

<div class="duo">
  <figure class="duo-panel">
    <figcaption><span class="key key-sql">sql</span> PostgreSQL (relacional)</figcaption>
    <pre><code class="language-sql">SELECT e.nombre AS estudiante, h.nombre AS hobby
FROM estudiante e
JOIN estudiante_hobby eh ON eh.estudiante_id = e.id
JOIN hobby h ON h.id = eh.hobby_id;</code></pre>
  </figure>
  <figure class="duo-panel">
    <figcaption><span class="key key-nosql">nosql</span> MongoDB (documental)</figcaption>
    <pre><code class="language-javascript">db.estudiantes.find(
  {},
  { _id: 0, nombre: 1, "hobbies.nombre": 1 }
);</code></pre>
  </figure>
</div>

<p class="duo-caption">La misma pregunta (qué hobbies practica cada estudiante) resuelta en cada paradigma. El resto de la guía profundiza en el porqué de cada decisión.</p>

[Empezar lectura](README.md)
[Ver caso práctico](03-case-study-hobbies.md)
