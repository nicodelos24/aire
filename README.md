# aire

App para dejar de fumar, pensada para el teléfono: contador de tabacos, pausa antes del
primero y respiración guiada 4-7-8 para cuando aparecen las ganas.

Publicada en https://nicodelos24.github.io/aire/ (GitHub Pages, rama `main`).

## Qué hace

- **Primera apertura**: pregunta cuántos tabacos fumás en un día normal y a qué hora solés
  fumar el primero (el precio de la caja es opcional). Se cambia después en Progreso › Ajustes.
- **Contador del día** con deshacer. El día de Aire empieza a las 05:00, para que un tabaco
  de madrugada cuente en la noche anterior.
- **Retrasar el primero**: cronómetro desde que abriste Aire (o desde la hora en que te
  despertaste, si la ajustás) hasta el primer tabaco, comparado con tu hora habitual.
- **Modo ganas**: respiración 4-7-8 mientras mantenés el botón, con la fase en curso y el aviso
  de soltar si te mareás. Cada vez que entrás aparece un consejo distinto.
- **Tu día contra tu promedio**: los días por debajo muestran las ventajas concretas
  (tabacos menos, plata que no se fue, pausas hechas) y una frase de ánimo.
- **Progreso**: últimos 7 días, promedio real y los hitos de recuperación de la OMS.
- **Instalable y sin internet** (manifest + service worker). Todo queda en `localStorage`
  del teléfono: sin cuenta ni servidor.

## Datos de salud

Sólo se muestran con fuente citada dentro de la app (Progreso › Fuentes y límites):

- Hitos: OMS, *Tobacco: Health benefits of smoking cessation* (2020),
  https://www.who.int/news-room/questions-and-answers/item/tobacco-health-benefits-of-smoking-cessation
- Consejos para las ganas: OMS, *Quick tips*,
  https://www.who.int/campaigns/world-no-tobacco-day/2021/quitting-toolkit/quick-tips
- «El impulso no es una orden»: Bowen y Marlatt (2009), https://pubmed.ncbi.nlm.nih.gov/20025372/

Regla del proyecto: ningún plazo ni cifra de salud sin una fuente citada que lo diga.

## Estructura

- `index.html`, `css/aire.css` — la app (diseño: ruta Laguna con contador ovalado).
- `js/estado.js` — datos y reglas del día, sin DOM (se prueba en Node).
- `js/textos.js` — consejos, frases, hitos y sus fuentes.
- `js/respiracion.js` — la pauta 4-7-8.
- `js/app.js` — pantallas y eventos.
- `sw.js`, `manifest.webmanifest`, `icons/` — la parte instalable.
- `fonts/` — Manrope (con su licencia).

## Probar

```
npm test                      # node --test, sin dependencias
python3 -m http.server 8000   # y abrir http://localhost:8000/
```

## Al publicar un cambio

Subí `VERSION` en `sw.js`. El service worker sirve la app desde la caché: sin cambiar la
versión, un teléfono que ya la instaló sigue viendo los archivos viejos mezclados con los nuevos.
