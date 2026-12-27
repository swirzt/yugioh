# Carpeta de Duelos

Ocho mazos de Yu-Gi-Oh! armados con una colección clásica (hasta la era GX) para jugar entre amigos, con un buscador de toda la colección, el detalle de cuántas copias sobran de cada carta y el análisis de cada mazo.

| Mazo | Tema | Nivel |
|---|---|---|
| Magos de Yugi | Dark Magician · Caos · Control | Alto |
| Dragones de Kaiba | Blue-Eyes · XYZ · Beatdown | Alto |
| Guerreros de Joey | Warriors · Aggro · Equipos | Alto |
| Máquinas de Crowler | Gadgets · Ancient Gear · Tributos | Medio |
| Exodia el Prohibido | Exodia · Muro · Robo | Medio |
| HEROs de Jaden | Elemental HERO · Destiny HERO · Fusión | Medio |
| Damas de Mai | Amazonas · Harpías · Equipos | Medio-bajo |
| Dragones de Joey | Red-Eyes · Fusión · Azar | Medio-alto |

- Listas completas: [`docs/MAZOS.md`](docs/MAZOS.md)
- Análisis, decisiones y pendientes: [`docs/ANALISIS.md`](docs/ANALISIS.md)
- Sección aparte **Viaje por las Eras (Proxies)**: [`eras.html`](eras.html) — 7 etapas históricas (de Goat Format 2005 a Master Rule 5 2022), 21 mazos equilibrados, guías de juego en español, reglas progresivas por Master Rule, 10 scans históricos pre-errata en [`assets/pre_errata/`](assets/pre_errata/) e impresor de proxies. Validable con `python3 scripts/validar_eras.py` y generador de PDF para imprenta (320 × 470 mm · 5×5) en [`scripts/generar_pdf_proxies.py`](scripts/generar_pdf_proxies.py).

## Estructura

```
index.html                 Página principal
assets/app.css             Estilos
assets/app.js              Lógica: carga los datos y arma la página
data/config.json           Qué export de la colección se usa (actual y anterior)
data/coleccion/*.json      Exports de la colección, uno por fecha
data/mazos.json            Definición de los ocho mazos (fuente de verdad)
data/ajustes.json          Correcciones manuales al export
scripts/validar.py         Chequea que los mazos sean válidos con la colección
scripts/exportar_listas.py Genera docs/MAZOS.md
docs/                      Análisis y listas
```

## Verla en tu computadora

La página carga los JSON con `fetch`, así que no funciona abriendo `index.html` con doble clic. Levantá un servidor local desde la carpeta del repo:

```bash
python3 -m http.server 8000
# o: npx serve .
```

y abrí http://localhost:8000.

## Publicarla con GitHub Pages

1. En GitHub: **Settings → Pages**.
2. En **Build and deployment**, elegí **Deploy from a branch**, rama `main`, carpeta `/ (root)`.
3. Guardá. En un par de minutos queda en `https://swirzt.github.io/yugioh/`.

El archivo `.nojekyll` evita que GitHub procese el sitio con Jekyll.

## Cómo actualizar

**Cargar un export nuevo de la colección**

1. Guardalo en `data/coleccion/AAAA-MM-DD.json` (mismo formato que los anteriores).
2. En `data/config.json`, poné el nuevo en `actual` y el que estaba antes en `anterior`. Las cartas con más copias se marcan como "+N nuevas".
3. Corré `python3 scripts/validar.py` para confirmar que los mazos siguen siendo válidos.

**Cambiar un mazo**

1. Editá `data/mazos.json`. Cada carta lleva `n` (nombre exacto en inglés), `q` (copias), `part` (`main` o `extra`) y `t` (`normal`, `effect`, `ritual`, `spell`, `trap` o `fusion`). Verificá el tipo en YGOPRODeck antes de cargarlo.
2. Opcional: `b` para marcar un préstamo de otro mazo, `nw: 1` para marcarla como nueva y una entrada en `ch` (`["sale", "entra"]`) para que el cambio aparezca en la columna derecha.
3. Corré `python3 scripts/validar.py` y `python3 scripts/exportar_listas.py`.

## Créditos

- Datos e imágenes de cartas: [YGOPRODeck](https://ygoprodeck.com/api-guide/) y [Yugipedia](https://yugipedia.com).
- Yu-Gi-Oh! es marca de Konami. Este es un proyecto personal sin fines comerciales.
