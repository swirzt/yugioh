# Instrucciones para trabajar en este repo

- Proyecto personal: mazos de Yu-Gi-Oh! armados con una colección clásica (hasta la era GX), publicados con GitHub Pages. Leé `docs/ANALISIS.md` antes de proponer cambios a los mazos: tiene las reglas, el criterio de nivel de poder, el historial de decisiones y los pendientes.
- Escribí en español rioplatense (vos, tenés), igual que la página y la documentación.
- `data/mazos.json` es la fuente de verdad de los mazos. Nunca edites `docs/MAZOS.md` a mano: se genera con `python3 scripts/exportar_listas.py`.
- Después de cualquier cambio en `data/`, corré `python3 scripts/validar.py`. No dejes errores.
- Verificá el tipo de cada carta nueva (`t`) en YGOPRODeck o Yugipedia. Ya hubo errores por cargarlo a mano (Ring of Defense y Tribute to the Doomed estaban como trampas).
- Las copias físicas no se repiten entre mazos. La única excepción documentada es Polymerization (campo `b`).
- La versión/expansión de las cartas no importa; la página suma todas las filas del export por nombre.
- Cuando tomes una decisión nueva sobre los mazos, agregala al historial de `docs/ANALISIS.md`.
- La página no tiene build: `index.html` + `assets/` + `data/`. Para probarla, servila con `python3 -m http.server`.
