# Cómo se calcula la dificultad

`npm run update-levels` descarga los datos públicos de [aceptaelreto.com](https://aceptaelreto.com) y escribe
`data/levels.json` (el que descarga la extensión) y `data/levels.js` (el que lleva dentro). La tarea
`update-levels.yml` lo hace cada lunes.

También escribe los temas de cada problema (`topics` y `topicNames`), que usa «¿Qué hago ahora?».

Cada problema recibe una nota con cuatro señales:

| Señal | Peso | Qué mide |
|---|---|---|
| Popularidad | 40 % | Cuánta gente lo intenta |
| No resuelto | 20 % | Qué parte de los que lo intentan no lo saca |
| Fallos | 20 % | Envíos fallidos por cada persona que lo resuelve (sin contar errores de compilación) |
| Tiempo y memoria | 20 % | Qué parte de los fallos son TLE o MLE |

- Las tres primeras se comparan con la tendencia de los problemas de número parecido. Así uno nuevo no parece difícil
  solo por ser nuevo, ni los primeros por ser los que prueban los principiantes, que fallan más.
- Con pocos intentos cuenta también el tema del problema (sus categorías). Con 30 personas, tema y datos pesan lo
  mismo.
- La nota se pasa a la escala de siempre por posición: Fácil hasta 50, Medio hasta 77, Difícil hasta 94 y Extremo
  desde 95.
- Con menos de 30 personas el nivel es **provisional** (sale con un asterisco). Con menos de 5 no hay nivel.

Es una estimación: los pesos están elegidos a mano, comprobando que los problemas de temas avanzados salgan más
difíciles que los básicos y que el nivel no dependa de lo antiguo que sea el problema.
