# Rediseño «Premium Cozy Voxel Art» de `/arbol`

**Fecha:** 22 de diciembre de 2026 · **Rama local:** `rediseno-voxel` · **Sin publicar, sin desplegar y sin merge.**
En producción sigue la versión SVG anterior.

## 1. Problemas de la auditoría y su estado

| Problema auditado | Estado |
|---|---|
| Gancho separado en las 14 esferas | **Corregido.** Cuello, casquillo y anilla unidos al cuerpo; prueba automática de una sola pieza |
| Adornos sin anclaje, todos en la cara frontal | **Corregido en parte.** Cuelgan sobre el follaje real con ramita e hilo, por cualquier lado. La posición manual sigue viniendo de (x, y, lado), no de un punto de rama elegido |
| Tiras traseras con el perfil delantero | **Corregido** |
| Guirnaldas fusionadas | **Corregido** en perlas, cuentas y palomitas (separación comprobada por prueba). Oropel y cinta se solapan a propósito para verse continuos |
| Estrella descentrada | **Corregido:** se monta en la guía de la copa, centrada en X y Z en las 10 combinaciones |
| Piezas sueltas | **Corregido:** 0 en los 73 modelos medidos |
| Moños de 5 × 2 × 1 | **Sustituidos** por lazos con dos lazadas huecas, nudo y cabos |
| Cámara invertida | **Corregido** en los dos ejes (con prueba) |
| Atravesar muebles | **Corregido:** cuerpo de radio 0,4 u y cajas por mueble |
| 41 materiales en la sala, 268 en la escena | **Reducidos** (ver rendimiento) |
| `PCFSoftShadowMap` eliminado | **Corregido:** `PCFShadowMap` |

## Anclaje físico (segunda iteración)

Sustituye a la colocación por silueta descrita más abajo.

- `lib/arbol/anclajes.ts`: los anclajes salen de la **cara inferior de vóxeles reales** del follaje, con aire debajo; índice espacial para buscarlos.
- `lib/arbol/colocacion.ts`: se elige la rama válida más cercana a donde se toca; el hilo cae **en vertical**; se comprueba el hueco contra el follaje y contra los demás adornos, y se esquivan las tiras sin impedirlo. Fotos sujetas con pinza, lazos fijados a la rama.
- La rama elegida se guarda en `r` (opcional). Lo guardado antes se sigue colocando, de forma determinista.
- Vista previa al arrastrar, con marca verde o roja. Depuración en desarrollo: `/arbol?depurar`.
- Pruebas: `colocacion.test.ts` (19 pruebas en total, todas correctas).
- Límites: las guirnaldas y luces siguen el mapa de radios del follaje y no anclajes de rama; los regalos no comprueban choques entre sí; las ramitas horizontales se eliminaron.

## Mundo vivo (tercera iteración)

- Exterior voxel a escala real (`motor/exterior.ts`): casas, pinos, faroles, montañas; luz de luna horneada y luz cálida de las lámparas calculada en el material.
- Luces reales para tiras y estrella, con halos (`motor/brillos.ts`).
- Sala: adornos (`adornos.ts`), gato que se acaricia (`gato.ts`), taza y televisor con dos casetes (`interactivos.ts`).
- Película compartida (`lib/arbol/cine.ts`, `Cine.tsx`): enlace de YouTube o MP4 por https; se consulta cada 4 s mientras hay casete y la hora la pone el servidor.
- Pendiente antes de publicar: `npm run build` y medir rendimiento en un móvil.

## Interacciones y sorpresas (cuarta iteración)

- Luz suave: bombillas horneadas en una textura 3D (`motor/luzArbol.ts`), entorno cálido y etalonaje (`motor/ambiente.ts`). Comparativas en `capturas/iluminacion/`. No se incorporaron GTAO, perfiles IES, gobos ni volumétrica: coste alto para poca mejora sobre la oclusión por vértice.
- En primera persona: brazos con cinemática inversa (`brazo.ts`), salto, sofás, radio (`lib/arbol/radio.ts`, lista en `public/musica/lista.json`), tallado (`talla.ts`), Papá Noel, tercera persona, gorro (`sorpresas.ts`).
- Fotos de los cuadros y del regalo de Papá Noel: se suben al almacén privado; el repositorio no las contiene.
- Se eliminó la escena «Noche nevada».
- Pendiente antes de publicar: `npm run build` y prueba en un móvil.

## Vida en la sala (quinta iteración)

- Luces configurables (`lib/arbol/animacion.ts`); la luz proyectada y las luces reales siguen a las bombillas. La punta se enciende con ellas.
- Ventanas que se abren (brisa, copos, cortinas) y claro de luna o de farol que entra con la sala a oscuras.
- Gato negro que pasea (`motor/gatoNegro.ts`), libros que se abren (`libro.ts`), regalos con foto (`regalo.ts`), perchero nuevo, gorro con las manos, sentarse animado.

## Puerta y libros

- La puerta se abre a un porche: un vecino entrega un regalo, que queda bajo el árbol (hasta diez). No se puede salir.
- Los libros contienen las frases diarias del 4 de julio al 25 de diciembre, en orden de balda y de izquierda a derecha (`/api/arbol/libros`, con sesión).

## Lectura, saltos y lámparas

- Las frases se leen en el propio libro 3D (sin panel): tocar la página derecha o izquierda, o las flechas.
- Saltando se sube a sofás, mesitas y tocón (`alto` en los obstáculos).
- Cuatro lámparas de techo dan la luz de la sala.

## 2. Cambios de arquitectura

- **Voxelizador por volúmenes** (`lib/arbol/voxel/rejilla.ts`, `formas.ts`): cada modelo se describe en unidades reales y se muestrea; desaparecen `afinar()`, los mapas de píxeles extruidos y el medio vóxel de desplazamiento.
- **Anclaje explícito** en cada modelo (`modelo.ts`).
- **Árbol procedural de ramas** (`follaje.ts`) con mapa de radios consultable y puntos de rama.
- **Trayectorias 3D** (`trayectorias.ts`): Catmull-Rom, longitud de arco y separación en línea recta.
- **Cámara y colisiones puras** (`caminar.ts`), probadas sin navegador.
- **Mallado voraz** con oclusión ambiental y **un solo material voxel**; rugosidad, metal y emisión van por vértice.
- **Actualización incremental** por identificador en `motor.ts`.
- **Datos:** `Item` y `Foto` admiten `a` (lado del árbol, opcional). Lo guardado antes se interpreta como frente; no hay migración que ejecutar.

Archivos nuevos: `lib/arbol/{unidades,superficie,trayectorias,caminar}.ts`, `lib/arbol/voxel/{rejilla,formas,modelo,esferas,lazos,clasicos,regalos,puntas,follaje}.ts`, `components/arbol/motor/muebles.ts`, `components/arbol/Galeria.tsx`, `app/arbol/galeria/page.tsx` y dos archivos de pruebas. Eliminados: `voxel.ts`, `motor/mundo.ts`, `motor/caminar.ts`.

## 3. Dimensiones

Convención: ojos 2,90 u = 1,60 m (1 u ≈ 55,2 cm), en `unidades.ts`.

### Modelos: antes y después

| ID | Antes (u) | Después (u) | Después (cm) | Vóxel antes | Vóxel ahora | Vóxeles antes | Vóxeles ahora | Piezas sueltas |
|---|---|---|---|---|---|---|---|---|
| roja | 0.338 × 0.442 × 0.338 | 0.162 × 0.209 × 0.162 | 8.9 × 11.5 × 8.9 | 0.026 | 0.0095 | 1365 | 2239 | 0 |
| dorada | 0.338 × 0.442 × 0.338 | 0.162 × 0.209 × 0.162 | 8.9 × 11.5 × 8.9 | 0.026 | 0.0095 | 1365 | 2239 | 0 |
| azul | 0.338 × 0.442 × 0.338 | 0.162 × 0.209 × 0.162 | 8.9 × 11.5 × 8.9 | 0.026 | 0.0095 | 1365 | 2239 | 0 |
| verde | 0.338 × 0.442 × 0.338 | 0.162 × 0.209 × 0.162 | 8.9 × 11.5 × 8.9 | 0.026 | 0.0095 | 1365 | 2239 | 0 |
| plateada | 0.338 × 0.442 × 0.338 | 0.162 × 0.209 × 0.162 | 8.9 × 11.5 × 8.9 | 0.026 | 0.0095 | 1365 | 2239 | 0 |
| morada | 0.338 × 0.442 × 0.338 | 0.162 × 0.209 × 0.162 | 8.9 × 11.5 × 8.9 | 0.026 | 0.0095 | 1365 | 2239 | 0 |
| rosa | 0.338 × 0.442 × 0.338 | 0.162 × 0.209 × 0.162 | 8.9 × 11.5 × 8.9 | 0.026 | 0.0095 | 1365 | 2239 | 0 |
| naranja | 0.338 × 0.442 × 0.338 | 0.162 × 0.209 × 0.162 | 8.9 × 11.5 × 8.9 | 0.026 | 0.0095 | 1365 | 2239 | 0 |
| turquesa | 0.338 × 0.442 × 0.338 | 0.162 × 0.209 × 0.162 | 8.9 × 11.5 × 8.9 | 0.026 | 0.0095 | 1365 | 2239 | 0 |
| cobre | 0.338 × 0.442 × 0.338 | 0.162 × 0.209 × 0.162 | 8.9 × 11.5 × 8.9 | 0.026 | 0.0095 | 1365 | 2239 | 0 |
| nevada | 0.338 × 0.442 × 0.338 | 0.162 × 0.209 × 0.162 | 8.9 × 11.5 × 8.9 | 0.026 | 0.0095 | 1365 | 2239 | 0 |
| brillante | 0.338 × 0.442 × 0.338 | 0.162 × 0.209 × 0.162 | 8.9 × 11.5 × 8.9 | 0.026 | 0.0095 | 1365 | 2239 | 0 |
| rayada | 0.338 × 0.442 × 0.338 | 0.162 × 0.209 × 0.162 | 8.9 × 11.5 × 8.9 | 0.026 | 0.0095 | 1365 | 2239 | 0 |
| plata-antigua | 0.338 × 0.442 × 0.338 | 0.162 × 0.209 × 0.162 | 8.9 × 11.5 × 8.9 | 0.026 | 0.0095 | 1365 | 2239 | 0 |
| gota | 0.260 × 0.494 × 0.260 | 0.130 × 0.290 × 0.130 | 7.2 × 16 × 7.2 | 0.026 | 0.01 | 724 | 1798 | 0 |
| finial | 0.260 × 0.624 × 0.260 | 0.130 × 0.350 × 0.130 | 7.2 × 19.3 × 7.2 | 0.026 | 0.01 | 584 | 2234 | 0 |
| campana-vidrio | 0.364 × 0.520 × 0.364 | 0.170 × 0.250 × 0.170 | 9.4 × 13.8 × 9.4 | 0.026 | 0.01 | 1536 | 1212 | 0 |
| baston | 0.260 × 0.468 × 0.104 | 0.136 × 0.288 × 0.040 | 7.5 × 15.9 × 2.2 | 0.026 | 0.008 | 184 | 985 | 0 |
| baston-menta | 0.260 × 0.468 × 0.104 | 0.136 × 0.288 × 0.040 | 7.5 × 15.9 × 2.2 | 0.026 | 0.008 | 184 | 985 | 0 |
| campana | 0.364 × 0.650 × 0.364 | 0.162 × 0.266 × 0.162 | 8.9 × 14.7 × 8.9 | 0.026 | 0.0095 | 1894 | 1770 | 0 |
| lazo | 0.364 × 0.312 × 0.104 | 0.257 × 0.209 × 0.133 | 14.2 × 11.5 × 7.3 | 0.026 | 0.0095 | 360 | 1087 | 0 |
| copo | 0.416 × 0.416 × 0.052 | 0.203 × 0.266 × 0.035 | 11.2 × 14.7 × 1.9 | 0.026 | 0.007 | 152 | 1285 | 0 |
| carambano | 0.260 × 0.364 × 0.104 | 0.064 × 0.288 × 0.064 | 3.5 × 15.9 × 3.5 | 0.026 | 0.008 | 256 | 629 | 0 |
| pina | 0.260 × 0.494 × 0.260 | 0.128 × 0.213 × 0.128 | 7 × 11.7 × 7 | 0.026 | 0.0085 | 852 | 1859 | 0 |
| corazon | 0.468 × 0.416 × 0.156 | 0.162 × 0.209 × 0.105 | 8.9 × 11.5 × 5.8 | 0.026 | 0.0095 | 1068 | 1719 | 0 |
| estrella-fieltro | 0.468 × 0.364 × 0.104 | 0.181 × 0.228 × 0.067 | 10 × 12.6 × 3.7 | 0.026 | 0.0095 | 492 | 623 | 0 |
| arbol-fieltro | 0.364 × 0.364 × 0.104 | 0.162 × 0.275 × 0.085 | 8.9 × 15.2 × 4.7 | 0.026 | 0.0095 | 376 | 2155 | 0 |
| caramelo | 0.364 × 0.364 × 0.104 | 0.162 × 0.204 × 0.060 | 8.9 × 11.3 × 3.3 | 0.026 | 0.0085 | 568 | 1315 | 0 |
| pepinillo | 0.260 × 0.598 × 0.182 | 0.080 × 0.232 × 0.072 | 4.4 × 12.8 × 4 | 0.026 | 0.008 | 820 | 1027 | 0 |
| corona | 0.468 × 0.468 × 0.104 | 0.238 × 0.275 × 0.095 | 13.1 × 15.2 × 5.2 | 0.026 | 0.0095 | 700 | 1390 | 0 |
| regalo-rojo | 0.525 × 0.525 × 0.525 | 0.602 × 0.630 × 0.602 | 33.2 × 34.8 × 33.2 | 0.0375 | 0.013999999999999999 | 1996 | 53861 | 0 |
| regalo-verde | 0.525 × 0.600 × 0.525 | 0.853 × 0.580 × 0.628 | 47.1 × 32 × 34.6 | 0.0375 | 0.0161 | 2388 | 41877 | 0 |
| regalo-azul | 0.375 × 0.675 × 0.375 | 0.416 × 0.769 × 0.365 | 22.9 × 42.4 × 20.2 | 0.0375 | 0.012599999999999998 | 1436 | 39066 | 0 |
| regalo-dorado | 0.525 × 0.450 × 0.525 | 0.668 × 0.391 × 0.517 | 36.8 × 21.6 × 28.5 | 0.0375 | 0.012599999999999998 | 1604 | 38454 | 0 |
| regalo-rayas | 0.525 × 0.525 × 0.525 | 0.347 × 0.381 × 0.347 | 19.2 × 21 × 19.2 | 0.0375 | 0.0112 | 1996 | 20285 | 0 |
| regalo-morado | 0.375 × 0.525 × 0.375 | 0.488 × 0.428 × 0.369 | 26.9 × 23.6 × 20.4 | 0.0375 | 0.0119 | 1036 | 30569 | 0 |
| sombrerera | 0.750 × 0.975 × 0.750 | 0.517 × 0.484 × 0.517 | 28.5 × 26.7 × 28.5 | 0.0375 | 0.011 | 3404 | 53021 | 0 |
| bolsa | 0.525 × 0.750 × 0.375 | 0.377 × 0.533 × 0.247 | 20.8 × 29.4 × 13.6 | 0.0375 | 0.013 | 1668 | 6843 | 0 |
| estrella-oro | 0.676 × 0.520 × 0.156 | 0.540 × 0.636 × 0.156 | 29.8 × 35.1 × 8.6 | 0.026 | 0.012 | 1512 | 5829 | 0 |
| estrella-norte | 0.676 × 0.676 × 0.104 | 0.612 × 0.708 × 0.156 | 33.8 × 39.1 × 8.6 | 0.026 | 0.012 | 872 | 3451 | 0 |
| estrella-rubi | 0.676 × 0.520 × 0.156 | 0.540 × 0.636 × 0.156 | 29.8 × 35.1 × 8.6 | 0.026 | 0.012 | 1512 | 5829 | 0 |
| destello | 0.676 × 0.676 × 0.104 | 0.588 × 0.684 × 0.156 | 32.4 × 37.7 × 8.6 | 0.026 | 0.012 | 816 | 5577 | 0 |
| copo-punta | 0.676 × 0.676 × 0.104 | 0.540 × 0.672 × 0.108 | 29.8 × 37.1 × 6 | 0.026 | 0.012 | 632 | 3422 | 0 |
| lazo-punta | 0.728 × 0.624 × 0.104 | 0.564 × 0.444 × 0.288 | 31.1 × 24.5 × 15.9 | 0.026 | 0.012 | 1608 | 3684 | 0 |
| angel | 0.572 × 0.572 × 0.104 | 0.636 × 0.576 × 0.276 | 35.1 × 31.8 × 15.2 | 0.026 | 0.012 | 948 | 7617 | 0 |

### Tallas de esfera

| Talla | Diámetro (u) | cm | Vóxel | Vóxeles |
|---|---|---|---|---|
| p | 0.104 | 5.7 | 0.008 | 1165 |
| m | 0.162 | 8.9 | 0.0095 | 2239 |
| g | 0.209 | 11.5 | 0.011 | 3439 |

La talla sale del identificador y la altura (medianas sobre todo, pequeñas hacia la copa); no se guarda nada nuevo.

### Árbol

| Forma | Tamaño | Diámetro | Cima | Vóxeles | Puntos de rama | Masa principal | Generación (ms, Node) |
|---|---|---|---|---|---|---|---|
| clasico | grande | 4.336 | 5.565 | 77317 | 260 | 99.8 % | 207 |
| clasico | mediano | 3.742 | 4.725 | 50037 | 203 | 100.0 % | 135 |
| nevado | grande | 4.543 | 5.565 | 81158 | 280 | 100.0 % | 225 |
| nevado | mediano | 3.839 | 4.725 | 50473 | 200 | 100.0 % | 115 |
| azul | grande | 4.258 | 5.355 | 67897 | 231 | 99.9 % | 170 |
| azul | mediano | 3.708 | 4.557 | 47717 | 194 | 100.0 % | 107 |
| alto | grande | 3.647 | 5.985 | 58827 | 245 | 100.0 % | 131 |
| alto | mediano | 2.97 | 5.103 | 38316 | 187 | 100.0 % | 80 |
| mesa | grande | 3.149 | 4.599 | 29313 | 143 | 100.0 % | 65 |
| mesa | mediano | 2.638 | 4.053 | 19422 | 105 | 100.0 % | 38 |

El clásico grande pasa de 5,10 u de diámetro a unos 4,3.

### Guirnaldas y luces

| Tipo | Eslabón (ancho × alto × prof.) | Vóxel | Hueco entre eslabones |
|---|---|---|---|
| oropel-oro | 0.088 × 0.088 × 0.088<br>0.088 × 0.100 × 0.088<br>0.088 × 0.100 × 0.100 | 0.0125 | -0.008 |
| oropel-plata | 0.088 × 0.088 × 0.088<br>0.088 × 0.100 × 0.088<br>0.088 × 0.100 × 0.100 | 0.0125 | -0.008 |
| oropel-rojo | 0.088 × 0.088 × 0.088<br>0.088 × 0.100 × 0.088<br>0.088 × 0.100 × 0.100 | 0.0125 | -0.008 |
| palomitas | 0.026 × 0.026 × 0.026<br>0.043 × 0.036 × 0.043<br>0.050 × 0.043 × 0.043 | 0.0072 | 0.006 |
| cuentas-oro | 0.025 × 0.025 × 0.025<br>0.038 × 0.038 × 0.038 | 0.005375 | 0.006 |
| perlas | 0.021 × 0.021 × 0.021<br>0.030 × 0.030 × 0.030 | 0.00425 | 0.003 |
| cinta-roja | 0.054 × 0.114 × 0.018 | 0.006 | -0.006 |
| cadena-papel | 0.138 × 0.078 × 0.030 | 0.006 | -0.022000000000000002 |

Luces: bombilla 0,030 × 0,045 u, cable de 0,006 de diámetro, una cada 0,17 u, sin halos; el brillo lo pone el bloom.

### Excepciones a los rangos pedidos

- Perlas de 0,034 y 0,024 u con vóxel d/8 (≈ 0,004): con vóxeles mayores se leían como cruces.
- Los regalos usan vóxel de 0,011 a 0,016 (por debajo del 0,018–0,025 pedido): con más grueso las lazadas no tenían hueco.
- El oropel usa vóxel de 0,0125 y 10 fibras por tramo para contener los triángulos.
- El árbol de mesa y el alto se salen del rango 4,0–4,5 u a propósito (3,1 y 3,6).

## 4. Materiales, luz y entorno

- Acabados: mate, satinado, metal, vidrio, nácar, tela, nieve y emisivo. Reflejos con un mapa de entorno procedural (`RoomEnvironment`).
- Luz cálida principal con sombras suaves, relleno, contraluz azul, resplandor agrupado (4 puntos) y lumbre animada. Exposición 0,95. Bloom con umbral alto.
- Sala de 7,3 u de alto (antes 9): tablones con vetas, paneles y molduras, biblioteca con libros variados, sofás con cojines y manta, chimenea con leña, brasas, llamas y calcetines, ventanas con paisaje y cortinas, mesitas con taza y vela, alfombra y puerta con corona.
- Calidad **Baja / Media / Alta** (selector sobre el árbol). No cambia medidas ni posiciones.

## 5. Cámara y controles

Editor: 30° verticales (≈ 45 mm), arrastrar gira el árbol, botones ⟲ ＋ － ⟳ y rueda para acercar. Primera persona: 68°, sensibilidad configurable, invertir vertical (desactivado), balanceo desactivable y captura de ratón opcional.

## 6. Pruebas

`npm test`: **14 pruebas, 14 correctas.** `npm run build` compila.

Cubren: conexión y medidas de los modelos, anclajes de puntas y regalos, separación de perlas y cuentas delante y detrás, continuidad de la espiral, tiras fuera del follaje, guía de la copa en 10 variantes, masa y diámetro del follaje, reparto en 360°, datos antiguos, sentido de la cámara y colisiones.

Comprobado a mano en el navegador: colgar, seleccionar, girar el árbol, arrastrar, quitar, deshacer, subir una foto, guardar imagen, abrir el recorrido y la vista de 375 px.

## 7. Rendimiento

Escena calculada: 51 adornos y 16 tiras (azulada, oropel-plata).

| Medida (misma escena y decoración) | Antes | Después |
|---|---|---|
| Llamadas de dibujo | 623 | 277 |
| Triángulos | 372334 | 787494 |
| Materiales | 268 | 49 |
| Construir lo decorativo (ms, Node) | 398 | 702 |
| Rehacer una pieza al arrastrar (ms) | toda la decoración | 0.08 |
| Triángulos: entorno / árbol / colgado | 5260 / 105530 / 261544 | 33666 / 241050 / 512778 |

En el navegador (RTX 3060, lienzo 568 × 681, con 78 adornos y 16 tiras, **antes de aligerar el oropel**):

| Calidad | FPS | Llamadas/fotograma | Triángulos/fotograma |
|---|---|---|---|
| Baja | 59,7 | 95 | 238 409 |
| Media | 60,0 | 326 | 792 227 |
| Alta | 57,0 | 337 | 781 168 |

La auditoría midió 49 FPS con la versión anterior, pero con otra decoración: **no son comparables**. Los triángulos **suben** respecto a antes (sobre todo por las guirnaldas); las llamadas de dibujo y los materiales bajan. No se midió ningún teléfono ni equipo modesto, ni memoria de GPU.

## 8. Lo que no se hizo o queda limitado

- Sin LOD ni generación en *workers*; los adornos no se instancian (una malla por pieza).
- El bucle de dibujo sigue siendo continuo (la calidad Baja lo limita a 24 FPS); no hay render bajo demanda.
- Sin evitación de choques entre adornos colgados a mano, ni capacidad de soporte por rama.
- El follaje aún deja ver cierta disposición por pisos.
- La galería no incluye la comparación antes/después (está en `16_antes_despues.png`).
- No existía una función de cambiar colores de un adorno y no se añadió.
- Sin probar a mano: captura de puntero, controles táctiles reales y abrir una Polaroid en 3D.
- La selección tiene un margen de 24 px; con piezas muy juntas elige la más cercana al dedo.

## 9. Evidencias

- ![01_editor](capturas/01_editor.png) `01_editor.png`
- ![02_frontal_cotas](capturas/02_frontal_cotas.png) `02_frontal_cotas.png`
- ![03_lateral](capturas/03_lateral.png) `03_lateral.png`
- ![04_superior](capturas/04_superior.png) `04_superior.png`
- ![05_esferas](capturas/05_esferas.png) `05_esferas.png`
- ![06_clasicos](capturas/06_clasicos.png) `06_clasicos.png`
- ![07_puntas](capturas/07_puntas.png) `07_puntas.png`
- ![08_regalos](capturas/08_regalos.png) `08_regalos.png`
- ![09_monos](capturas/09_monos.png) `09_monos.png`
- ![10_guirnaldas](capturas/10_guirnaldas.png) `10_guirnaldas.png`
- ![11_estrella_frente](capturas/11_estrella_frente.png) `11_estrella_frente.png`
- ![12_estrella_lateral](capturas/12_estrella_lateral.png) `12_estrella_lateral.png`
- ![13_primera_persona](capturas/13_primera_persona.png) `13_primera_persona.png`
- ![14_planta_sala](capturas/14_planta_sala.png) `14_planta_sala.png`
- ![15_isometricas](capturas/15_isometricas.png) `15_isometricas.png`
- ![16_antes_despues](capturas/16_antes_despues.png) `16_antes_despues.png`
- ![17_editor_noche](capturas/17_editor_noche.png) `17_editor_noche.png`

## Editor "cozy minimal" y detalles del recorrido (22 de diciembre)

- Editor de `/arbol`: barra superior, categorías a la izquierda, visor completo, inventario a la derecha
  (hoja inferior en el teléfono) y barra de ambiente. Deshacer y rehacer, panel del objeto
  seleccionado, modos Recorrer y Disfrutar. Iconos Lucide, miniaturas 3D de los propios modelos.
  Atajos: Ctrl+Z, Ctrl+Y, R (girar), D (duplicar), Supr, H (inventario), Esc.
- Al recargar no se abre la película: queda en «Ver película».
- Recorrido: manos lisas y articuladas; Tab oculta los botones; velas que se apagan y se encienden
  con un encendedor; billete de juguete tras el sofá; y saltando desde el sofá por una ventana
  abierta se sale al jardín (se vuelve igual).
- Sonidos y música nuevos: créditos en `public/sonidos/CREDITOS.md`.

Pendiente antes de publicar: `npm run build` con el servidor de desarrollo parado y prueba en un
teléfono real.

### Secretos del recorrido (añadidos después)

- Tocar una planta: cuatro duendes entran por la puerta, bailan y se van.
- Tocar el muñeco del sofá: un ladrón de regalos (personaje propio) sale tras el árbol, se lleva un
  regalo y huye; el regalo reaparece a los pocos segundos. No cambia nada guardado.
- Las tres ventanas, abiertas, dejan salir saltando. Fuera hay pueblo en los 360 grados y nieve.
- Trineo: aparece un reno gigante y se vuela en tercera persona (mirar para subir y bajar, W/S
  velocidad, A/D virar, E o tocar la nieve para aterrizar).
- Shift para correr. Radio con siete canciones y modo aleatorio.

### Más variedad en el editor

En dos tandas: 12 esferas, 15 clásicos, 7 puntas, 7 regalos, 7 colores de luces, 10 guirnaldas y 9 formas de árbol
(entre ellas ciprés, redondo, lila y otoño), con miniatura de cada forma. Mismas reglas de medidas
(centímetros), piezas conectadas y luz propia solo en lo que brilla (`lib/arbol/voxel/revisar.test.ts`).
