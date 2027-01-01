# Zombie Skyscrapper

Roguelike por turnos en el que no bajas a una mazmorra: **subes un rascacielos infestado de zombies** hasta la azotea, enciendes una bengala y aguantas hasta que llega el helicóptero.

## Jugar

Abre `index.html` en el navegador. No hay nada que instalar ni compilar.

Para desarrollar con servidor local (Node 20 o superior): `npm start` y abre <http://localhost:5173>.

## Cómo se juega

- Ocho plantas generadas al azar (vestíbulo, oficinas, clínica, seguridad, restaurante, apagón) y la azotea.
- Busca la escalera de subida. Algunas piden una tarjeta de acceso que está en la misma planta.
- Cada planta que subes te da a elegir una de tres mejoras.
- **El ruido importa**: un disparo atrae a todo el que lo oiga. El cuerpo a cuerpo es discreto.
- **Los mordiscos infectan**, y la infección avanza sola. Al 100 % se acaba; los antivirales la bajan.
- En la azotea, pisa el helipuerto para encender la bengala y sobrevive 25 turnos.
- La muerte es permanente. La partida en curso se guarda sola en el navegador.

| Tecla | Acción |
| --- | --- |
| WASD, flechas o teclado numérico | Mover y golpear (Q E Z C en diagonal) |
| F / G | Disparar / lanzar molotov |
| H / J | Botiquín / antiviral |
| X | Cambiar de arma |
| O | Explorar automáticamente |
| Espacio / Intro | Esperar / subir la escalera |
| M / ? | Silenciar / ayuda |

También se juega con ratón o pantalla táctil: toca un sitio para ir o un zombie para atacarlo.

| Zombie | Qué hace |
| --- | --- |
| Caminante | Lento y constante |
| Corredor | Más rápido que tú |
| Hinchado | Aguanta mucho y revienta al morir: mátalo de lejos |
| Gritón | Da la alarma a media planta |
| Coloso | Te espera en la azotea |

## Código

- `src/engine.js`: reglas, generación de plantas e IA. Sin DOM, con estado serializable y semilla.
- `src/render.js`: dibujo en canvas.
- `src/ui.js`: controles, paneles, sonido y guardado.
- `npm test`: pruebas del motor.
- `npm run balance`: un bot juega 300 partidas y resume victorias y muertes, para ajustar la dificultad.
