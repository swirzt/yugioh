# Análisis y decisiones

Este documento junta todo el razonamiento detrás de la Carpeta de Duelos: cómo se armaron los mazos, por qué tienen el nivel que tienen, qué se cambió y qué queda pendiente. Sirve para retomar el proyecto sin tener que reconstruir la conversación original.

Las listas completas están en [`MAZOS.md`](MAZOS.md) (generado) y la fuente de verdad es [`../data/mazos.json`](../data/mazos.json).

## Contexto

- La colección es de cartas clásicas, hasta la era de Yu-Gi-Oh! GX. No hay Synchro, Xyz ni nada posterior; solo Fusión y Ritual.
- Los mazos son para jugar casual con un amigo, no para torneo. Por eso se usan cartas que en torneo oficial están prohibidas o limitadas (Change of Heart, Pot of Greed en sugerencias, etc.), con una copia por mazo como regla de la casa.
- Las cartas físicas no son originales y la versión (expansión, rareza, edición) no importa. El export se hizo cargando el primer resultado que devolvía YGOPRODeck para cada carta, así que una misma carta puede aparecer en varias filas con distintas expansiones. La página suma todas las filas por nombre.
- Los ocho mazos están armados físicamente (al 29/11/2026).

## Reglas que se usaron para armar

1. 40 cartas exactas en el Main Deck, como mucho 15 en el Extra Deck, máximo 3 copias de una carta.
2. Ninguna copia física se repite entre mazos, para poder jugar cualquier par de mazos a la vez. La única excepción es Polymerization (ver Pendientes).
3. Las cartas genéricas fuertes se repartieron para que los mazos queden parejos, en vez de concentrarlas en uno.
4. Cada mazo tiene un tema reconocible del anime (Kaiba, Yugi, Joey, Jaden, Crowler, Mai) y un plan de juego claro.
5. Si faltaba una carta barata e indispensable, va en "Sugerencias" del mazo en lugar de inventarla.

## Cómo se determina el nivel de poder

No sale de una fórmula ni de simulaciones. Es criterio de jugador, comparando cada mazo con los demás en seis puntos:

1. **Cartas fuertes genéricas**: Monster Reborn, Change of Heart, Dark Hole, Heavy Storm, Snatch Steal, Torrential Tribute, Swords of Revealing Light. Kaiba, Magos y Guerreros quedaron arriba sobre todo porque se repartieron estas cartas cuando eran escasas.
2. **Consistencia**: copias de las cartas clave y buscadores (Reinforcement of the Army, E - Emergency Call, los Gadgets, Witch of the Black Forest).
3. **Velocidad**: cuánto cuesta bajar las amenazas. Muchos nivel 4 de 1700-1900 presionan desde el turno uno; tributos dobles y fusiones traban.
4. **Techo**: lo mejor que puede pasar (Blue-Eyes Ultimate Dragon, XYZ-Dragon Cannon, Black Skull Dragon, Exodia).
5. **Interacción**: trampas y remoción para frenar al rival.
6. **Dependencias y azar**: se resta si depende de una carta que falta o se comparte (Polymerization) o de monedas y dados.

Las etiquetas son estimaciones. La forma de ajustarlas es jugar partidas entre mazos y anotar resultados.

| Mazo | Nivel | Por qué |
|---|---|---|
| Magos de Yugi | Alto | Heavy Storm, Snatch Steal, Magical Dimension, BLS Envoy y Chaos Sorcerer. Control fuerte. |
| Dragones de Kaiba | Alto | Blue-Eyes ×3, Dark Hole, Change of Heart, fusiones XYZ sin Polymerization. |
| Guerreros de Joey | Alto | Rápido, buscadores de guerreros, Torrential Tribute, Jinzo y Gilford. |
| Dragones de Joey | Medio-alto | Buen techo y genéricas, pero depende de Polymerization prestada y del azar. |
| HEROs de Jaden | Medio | Fusiones limitadas: faltan Avian y Wildheart; usa The Light - Hex-Sealed Fusion en su lugar. |
| Máquinas de Crowler | Medio | Gadgets dan ventaja de cartas; el techo es Ancient Gear Golem (2 copias). |
| Exodia el Prohibido | Medio | Gana solo contra mazos lentos; sufre contra Guerreros o Dragones de Joey. Le falta robo (Pot of Greed, Upstart Goblin). |
| Damas de Mai | Medio-bajo | Una copia de cada Amazona y pocos buscadores. Mejoró con la actualización de noviembre. |

## Historial de decisiones

### 11/10/2026: primeros tres mazos

- Se armaron Dragones de Kaiba, Magos de Yugi y Guerreros de Joey con la colección original (1675 copias).
- A Dragones de Kaiba le faltaba una carta para llegar a 40 y se agregó Giant Trunade.

### 11/10/2026: tres mazos más

- Se pidió revisar HEROs, Cyber Dragon y Amazonas.
- **HEROs de Jaden**: se arma mezclando Elemental HERO y Destiny HERO. The Light - Hex-Sealed Fusion reemplaza a Avian como material.
- **Cyber Dragon: no se arma**, no hay ningún Cyber Dragon. Las Máquinas útiles (Gadgets, Ancient Gear) formaron **Máquinas de Crowler**.
- **Damas de Mai**: Amazonas + Harpías + Lady Ninja Yae. Se arma pero queda flojo.
- HEROs toma prestada la Polymerization de Magos.

### 6/11/2026: actualización de la colección

El export nuevo trajo 620 copias más (2295 en total). Lo más importante:

- Monster Reborn pasó de 3 a 8, Change of Heart de 1 a 6 y Fissure de 4 a 9. Se repartieron para emparejar mazos.
- Se completó Exodia (llegaron Right Arm y Left Leg) y aparecieron 7 Red-Eyes Black Dragon. Salieron dos mazos nuevos: **Exodia el Prohibido** y **Dragones de Joey**.
- En Exodia se descartó Mystic Tomato: invoca la pieza al campo, y Exodia necesita las piezas en la mano. Se usó un tercer Wall of Illusion.
- Dragones de Joey también toma prestada la Polymerization de Magos.

Cambios a los mazos existentes (sale → entra):

| Mazo | Cambios |
|---|---|
| Magos de Yugi | Mind Crush → Change of Heart |
| HEROs de Jaden | Summoned Skull → Elemental HERO Sparkman · Mid Shield Gardna → The Light - Hex-Sealed Fusion · Time Machine → Monster Reborn · Magic Drain → Change of Heart · Kunai with Chain → Fissure |
| Máquinas de Crowler | Magical Arm Shield → Monster Reborn · Kunai with Chain → Change of Heart |
| Damas de Mai | Spell Shield Type-8 → Monster Reborn · Trap Jammer → Change of Heart · Shift → Fissure · Forced Back → Follow Wind |

### 7/11/2026: versiones y repuestos

- Se sacaron las versiones de las cartas de la página porque no importan.
- Cada carta de un mazo muestra cuántas copias hay en total, cuántas usa ese mazo, cuántas usan los otros y cuántas sobran para elegir la que esté en mejor estado.

### 28-29/11/2026: correcciones al armar los mazos

- **Ring of Defense** figuraba como trampa y es Magia de Juego Rápido. **Tribute to the Doomed** (Dragones de Joey) figuraba como trampa y es Magia Normal. El error vino de que el tipo de cada carta se cargó a mano y lo que no estaba en la lista de magias quedaba como trampa por defecto. Dice Re-Roll sí es trampa.
- **Dragones de Kaiba**: una copia de Vorse Raider tiene el ATK mal impreso (2300 en vez de 1900). Vorse Raider ×2 → Gene-Warped Warwolf + Mad Dog of Darkness.
- **Guerreros de Joey**: Gearfried the Swordmaster solo se invoca con Release Restraint, que faltaba. Covering Fire → Release Restraint y Ojama Trio → segundo Gearfried the Iron Knight.
- **Máquinas de Crowler**: apareció un Ancient Gear Golem extra que no estaba en el export (ver `data/ajustes.json`). Barrel Dragon → segundo Ancient Gear Golem, para no subir la cantidad de monstruos de dos tributos. Dekoichi no se encontró físicamente: Dekoichi → Mechanicalchaser.
- Se armaron los ocho mazos.

### 6/12/2026: guía de juego en español y tipos corregidos

- Se corrigió el tipo (`t`) de cinco cartas en `data/mazos.json` tras verificar todas las cartas de los ocho mazos contra la API de YGOPRODeck: **X-Head Cannon** (`normal`), **King's Knight** (`effect`), **Jack's Knight** (`normal`), **Gearfried the Iron Knight** (`effect`) y **Solemn Wishes** (`trap`, es Trampa Continua).
- Se agregó la **Guía de juego** (`data/cartas.json` + `data/guias.json`) con explicaciones en español, estadísticas oficiales, alertas de erratas/cartas fake, flujo visual del truco principal, asistente por situación/mano y comparador de enfrentamientos para usar en la mesa.
- Se descargaron los 240 dibujos centrales recortados (`assets/art/` vía `scripts/descargar_artes.py`) para mostrar el arte local sin CORS y habilitar el cambio de arte alterno persistente (en `localStorage`) para las 22 cartas con variantes.
- Se agregó la sección **Cómo jugar** (`#reglas`) con fases del turno, tipos de invocación, velocidades de Magias/Trampas, dirigir vs. no dirigir, proteger ataques, cadenas, reglas de la casa y la regla clásica de la era GX (el primero sí roba carta en Turno 1 pero no ataca).

### 7/12/2026: actualización de la colección e incorporaciones del lote de un amigo

Se cargó el export nuevo de YGO Pro (`data/coleccion/2026-12-07.json`, +40 copias en 39 cartas; 2335 copias en total, 1039 cartas distintas), que incluye el lote de cartas de un amigo y absorbe las 5 incorporaciones a los mazos (por lo que en `data/ajustes.json` vuelve a quedar solo el delta de `Ancient Gear Golem`).

Cambios aplicados (sale / queda afuera → entra):

| Mazo | Quedó afuera | Entró | Motivo |
|---|---|---|---|
| Magos de Yugi | `1× Reinforcements` | `1× Card Destruction` | Destraba manos y carga LUZ/OSCURIDAD para BLS, Chaos Sorcerer y Pot of Avarice. |
| Guerreros de Joey | `1× Cyber Gymnast` | `1× Blade Knight` | Guerrero Nivel 4 buscable con ROTA, 2000 ATK con mano chica y niega Flips estando solo. |
| HEROs de Jaden | `1× Kuriboh` | `1× Elemental HERO Clayman` | Muro de 2000 DEF buscable con E - Emergency Call; cuenta como HERO para R - Righteous Justice, Hero Barrier y Elemental Recharge. |
| HEROs de Jaden | `1× Destiny HERO - Dreadmaster` *(2.ª copia)* | `1× Elemental HERO Bubbleman` *(2.ª copia)* | Evita manos trabadas con doble Dreadmaster (sin Clock Tower Prison) y mejora Bubble Shuffle y Mariner. Se conservó Neo-Spacian Dark Panther por su utilidad situacional sin tributo. |
| Máquinas de Crowler | `1× Ancient Gear` | `1× Gyroid` *(2.ª copia)* | Con 1 sola copia, el efecto de Ancient Gear nunca se activaba; el 2.º Gyroid asegura muro y tributo. |

## Pendientes

1. **Polymerization**: hay una sola y la usan Magos de Yugi, HEROs de Jaden y Dragones de Joey. Comprar 2 copias resuelve todo; hasta entonces, si se enfrentan dos de esos mazos, uno juega sin ella y la reemplaza por un Kuriboh. Cuando lleguen, sacar el campo `"b"` de esas cartas en `data/mazos.json`.
2. **Cyber Dragon ×3 + Power Bond**: hay 3 Cyber End Dragon y 2 Cyber Twin Dragon sin poder usarse. Es la compra que más valor suma después de Polymerization.

## Compras sugeridas por mazo

| Mazo | Cartas | Para qué |
|---|---|---|
| Dragones de Kaiba | Flute of Summoning Dragon, Trade-In, XZ-Tank Cannon, Shrink | Flute hace funcionar a Lord of D. |
| Magos de Yugi | Black Luster Ritual, Black Magic Ritual, Gamma The Magnet Warrior, Dark Magic Curtain | Hay 6 Black Luster Soldier y 5 Magician of Black Chaos sin ritual; Gamma completa a Valkyrion. |
| Guerreros de Joey | Command Knight, Goblin Attack Force, Fusion Sword Murasame Blade, Mirror Force | Más presión y defensa. |
| HEROs de Jaden | Polymerization, Elemental HERO Avian, Elemental HERO Wildheart, Winged Kuriboh | Avian y Wildheart habilitan Wild Wingman (hay 3). |
| Máquinas de Crowler | Cyber Dragon, Power Bond, Limiter Removal, Cyberdark Keel | Habilita Cyber Twin/End y Cyberdark Dragon. |
| Damas de Mai | Cyber Harpie Lady, Amazoness Chain Master, Harpie's Feather Duster, Reinforcement of the Army | Más Harpías y consistencia. |
| Exodia el Prohibido | Pot of Greed, Upstart Goblin, Swords of Revealing Light, Big Shield Gardna | Le falta robo. |
| Dragones de Joey | Polymerization, Baby Dragon, Meteor Dragon, Inferno Fire Blast | Baby Dragon + Time Wizard = Thousand Dragon (ya está); Meteor Dragon habilita 9 Meteor Black Dragon. |

## Arquetipos revisados que no se arman

- **Cyber Dragon**: sin Cyber Dragon.
- **Dioses Egipcios** (Obelisk, Slifer, Ra): en las cartas físicas piden 3 tributos y no tienen las protecciones del anime. Rinden poco.
- **Gate Guardian**: 9 copias pero solo Sanga of the Thunder; faltan Kazejin y Suijin.
- **Gladiator Beast**: solo llegaron magias, ningún monstruo.
- **Dark World**: Goldd, Sillva, Brron, Broww, Scarr, Zure, Gateway y Dark World Lightning de a una copia. Con 2 Trade-In y Dark World Dealings sería el mazo más fuerte de la era GX.
- **Monarcas**: Mobius ×2, Raiza, Thestalos, Ultimate Offering y Soul Exchange. Con Treeborn Frog o Zaborg sería un mazo.
- **Gravekeeper**: seis distintos de a uno, falta Necrovalley.

## Notas sobre los datos

- Los nombres de las cartas son los nombres en inglés tal como vienen en el export. Tienen que coincidir exactamente con `data/mazos.json`.
- El tipo de cada carta (`t`) en `data/mazos.json` se cargó a mano. Antes de agregar una carta, verificar el tipo en YGOPRODeck o Yugipedia.
- `data/ajustes.json` corrige el export cuando la colección física no coincide (por ahora, el Ancient Gear Golem extra) y guarda notas (Vorse Raider mal impreso, Dekoichi perdido y las cartas que quedaron afuera tras los reemplazos).
- La pestaña "Análisis y préstamos" de la página tiene su texto escrito dentro de `assets/app.js` (función `renderAna`).

## Ideas para seguir mejorando

- **Registro de partidas**: anotar quién ganó cada partida y calcular el porcentaje de victorias de cada mazo para ajustar los niveles de poder con datos reales.
- **Tabla de criterios**: puntuar cada mazo en los seis criterios y mostrarla en la página.
- **Imágenes de cartas**: en GitHub Pages las imágenes externas sí cargan (en el artifact no se podía). YGOPRODeck pide no enlazar sus imágenes directo, así que conviene descargarlas una vez y guardarlas en el repo.
- **Tipos automáticos**: tomar el tipo de carta de la API de YGOPRODeck en vez de cargarlo a mano, para evitar errores como el de Ring of Defense.
- **Validación automática**: una GitHub Action que corra `scripts/validar.py` en cada push.
