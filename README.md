# Froggy Fight

Plataformas 3D en Three.js con Frogbert, Pato Lemus, TALACORP y ascenso por el Árbol Sagrado. La fuente conserva el juego 3D y la lógica de movimiento/salto; esta rama de trabajo añade un primer pase visual y controles responsive.

## Estado

El build de la fuente compila. La ronda final de Playwright comprobó HTTP 200, cero errores de consola/red y ajuste de canvas en escritorio, portrait y landscape. La verificación cubrió interacciones iniciales, no una partida completa: recorrido, cima y jefe siguen pendientes. Las banderas cargan la cara de Pato Lemus, aunque no se lee en el encuadre inicial porque quedan fuera o cortadas. Vite reporta el bundle JavaScript de 641 kB sobre su umbral de 500 kB.

## Dirección visual

La imagen de abajo es un concepto IA v2 preparado para orientar el pulido. No es una captura del juego ni una reconstrucción exacta de la referencia visual original del usuario. La referencia original se describió como Pato Lemus con traje frente a un bosque vertical cálido; no se conserva como archivo en este repositorio.

![Concepto visual generado v2: bosque, tronco facetado y banderas con Pato Lemus](docs/evidence/art/frogbert-concepto-v2-pato-lemus.png)

[Abrir el concepto v2](docs/evidence/art/frogbert-concepto-v2-pato-lemus.png).

## Ruta de 96 metros

La subida original conserva checkpoints de 14 y 27 m. Desde 40 m, tres tramos —puente de las tres hojas, balsas de lianas y carrera de la copa— conducen a la copa del árbol, a 96.8 m; la ruta superior guarda progreso cerca de 40, 63 y 83 m, y en la cima.

El puente de tres hojas comparte una cuenta atrás: al pisar una, las tres empiezan a desmoronarse. Las balsas de lianas se alejan del tronco y oscilan; espera una fase cercana al punto de salida o al siguiente apoyo antes de saltar.

Los hongos rebotadores lanzan a Frogbert a 22 m/s y hacen posibles los saltos verticales de 5.6 m hacia los checkpoints de 63 y 83 m. También hay superficies seguras, ráfagas, pinchos y un salto final a la copa.

Tras activar el primer checkpoint, caer más de 8 m quita una vida; desde 16 m quita dos y desde 28 m, tres. Una caída de 5 m no causa daño. La lengua sirve para comer bichos y agarrar al jefe; la ruta no tiene puntos de enganche.

«Continúa» conserva el checkpoint, las monedas y los bichos; «Desde cero» reinicia el progreso.

## Para continuar

- [Hoja de ruta y objetivo visual/gameplay](docs/roadmap.md)
- [Informe, clips y capturas de evidencia](docs/evidence/REPORT.md)
- [Conceptos, prompts y procedencia del asset](docs/evidence/art/)
- [Handoff técnico](CODEX_HANDOFF.md)

## Ejecutar

```bash
npm ci
npm run dev
```

Abre `http://localhost:5173/`. Para compilar: `npm run build`; para preview compilado: `npm run preview`.
