# Zombie Skyscrapper

Roguelike por turnos en el que no bajas a una mazmorra: **subes un rascacielos infestado de zombies** hasta la azotea, enciendes una bengala y aguantas hasta que llega el helicóptero.

## Jugar

**Juega en línea: <https://gomezalvaro.github.io/zombie-skyscrapper/>**

También puedes abrir `index.html` en el navegador. No hay nada que instalar ni compilar.

Para desarrollar con servidor local (Node 20 o superior): `npm start` y abre <http://localhost:5173>.

## Cómo se juega

- Ocho plantas generadas al azar (vestíbulo, oficinas, clínica, seguridad, restaurante, apagón) y la azotea.
- Cuatro personajes: policía, bombero (sin arma a distancia), enfermera y conserje (ve siempre la escalera).
- Cierra puertas para cortar la vista y atráncalas con tablas para frenar a la horda.
- En la planta 4 espera el director. Avisa antes de embestir: apártate para que se estampe y pégale mientras está aturdido.
- Busca la escalera de subida. Algunas piden una tarjeta de acceso que está en la misma planta.
- Cada planta que subes te da a elegir una de tres mejoras.
- **No te entretengas**: a los 210 turnos en una planta, la horda empieza a subir por la escalera. Avisa 30 turnos antes.
- **El ruido importa**: un disparo atrae a todo el que lo oiga. El cuerpo a cuerpo es discreto.
- El despertador hace lo contrario: déjalo en el suelo, aléjate y la horda irá hacia él.
- Hay salas especiales: armerías vigiladas, nidos, cámaras que revelan el plano, máquinas expendedoras, generadores y supervivientes. Choca con ellos para usarlos.
- **Los mordiscos infectan**, y la infección avanza sola. Al 100 % se acaba; los antivirales la bajan.
- En la azotea, pisa el helipuerto para encender la bengala y sobrevive 25 turnos.
- La muerte es permanente. La partida en curso se guarda sola en el navegador.

| Tecla | Acción |
| --- | --- |
| WASD, flechas o teclado numérico | Mover y golpear (Q E Z C en diagonal) |
| F / G | Disparar / lanzar molotov |
| R | Cerrar la puerta de al lado; otra vez para atrancarla |
| T | Dejar un despertador |
| H / J | Botiquín / antiviral |
| X | Cambiar de arma a distancia (la de cuerpo a cuerpo se usa sola al golpear) |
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
| Escupidor | Escupe bilis infecciosa a distancia |
| Antidisturbios | Blindado: las balas le hacen la mitad. Usa ballesta o cuerpo a cuerpo |
| Durmiente | Parece un cadáver hasta que te acercas |
| Director | Jefe de la planta 4: embiste y convoca reuniones urgentes |
| Coloso | Te espera en la azotea |

## Código

- `src/engine.js`: reglas, generación de plantas e IA. Sin DOM, con estado serializable y semilla.
- `src/render.js`: dibujo en canvas.
- `src/ui.js`: controles, paneles, sonido y guardado.
- `npm test`: pruebas del motor.
- `npm run balance`: un bot juega 400 partidas repartidas entre los personajes y resume victorias y muertes, para ajustar la dificultad.
