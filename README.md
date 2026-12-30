# Bug Tactic

Tower defense de laberintos para el navegador, en JavaScript puro (Canvas y Web Audio), sin dependencias ni compilación.
Es un juego original: comparte género con los tower defense de la era Flash, pero el nombre, el arte, las plantas, los jardines y el sonido son propios.

## Jugar

Abre `index.html` en el navegador.

- Las plagas buscan el camino más corto hacia la flor. Tus plantas y setos las obligan a rodear, pero nunca puedes cerrar el paso del todo.
- Las polillas vuelan en línea recta e ignoran el laberinto.
- Cada especie distinta que toque a una planta le da +12 % de daño.
- La partida se guarda sola en el navegador, una por jardín y dificultad. Al volver, pulsa **Continuar**; **Reiniciar** la borra y empieza de cero.
- Vender devuelve el 75 % de lo gastado.

| Tecla | Acción |
| --- | --- |
| 1 a 7 | Elegir planta |
| N | Enviar la siguiente oleada |
| U / X | Mejorar / vender la planta seleccionada |
| Espacio, V, M | Pausa, velocidad, sonido |
| Esc o clic derecho | Cancelar |

## Código

- `src/data.js`: plantas, plagas, jardines y oleadas (todo el balance)
- `src/sim.js`: simulación sin DOM
- `src/draw.js`, `src/audio.js`, `src/main.js`: dibujo, sonido e interfaz

Pruebas: `node --test test/sim.test.mjs`. Informe de balance con un jugador automático: `node test/bot.mjs`.
