# Addons de Path of Exile 2

[English](README.md) | [Português](README.pt-BR.md) | **Español**

Los addons de Path of Exile 2 que instala [NextParty](https://nextpartyapp.com). Este repositorio es la fuente: lo que se ejecuta es lo que genera la CI de aquí, a partir del commit publicado. Cualquiera puede leer el código, revisar lo que cada addon le pide a la app y ejecutarlo todo en su propia máquina.

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.

Cada addon entrega:

- **la interfaz**: su página, con la configuración, las listas y el historial. Quien lo aloja la abre como quiera; en NextParty, en "Abrir addon", en una ventana aparte;
- **los paneles del overlay**: lo que muestra sobre el juego, dentro de la ventana transparente del motor del overlay ([Next-Party/overlay](https://github.com/Next-Party/overlay)). El marco, el arrastre, el tamaño y la opacidad son del motor; el addon solo dibuja el contenido;
- **la página de fondo**: sin pantalla, abierta y oculta mientras el addon está instalado. Es donde están los atajos y el intercambio con la sala de voz.

Ninguna página habla directamente con la app: todo pasa por el host (`shared/host`), con el protocolo del kit de [Next-Party/overlay](https://github.com/Next-Party/overlay), y cada permiso tiene que estar en el `manifest.json` del addon.


## Los addons y lo que cada uno puede leer

| Addon | Páginas | Permisos | Qué lee y adónde va |
| --- | --- | --- | --- |
| [`poe2-cambio`](addons/poe2-cambio/manifest.json): cambio de divisas | interfaz, fondo, panel "Câmbio" | `shortcuts`, `overlay` | El resumen del cambio, de este mismo sitio (`data/cx`). El atajo solo abre y cierra el panel. Nada sale del PC. |
| [`poe2-item`](addons/poe2-item/manifest.json): consulta del objeto | interfaz, fondo, panel "Item" | `clipboard.onShortcut`, `shortcuts`, `overlay` | Lee el portapapeles solo cuando pulsas el atajo, después de copiar el objeto en el juego con Ctrl+C. El objeto se queda en el PC; la lista de mods peligrosos y las últimas consultas también. La búsqueda de equipo se abre en el navegador, en el sitio oficial. |
| [`poe2-build`](addons/poe2-build/manifest.json): build de la party | interfaz, fondo, paneles "Party" y "Fase da build" | `overlay`, `game.files` | El código de Path of Building que pegas se queda en el PC. El `logs/Client.txt` de la carpeta del juego, solo para saber el nivel del personaje. Solo el resumen (clase, nivel, gemas, objetos y números) va a quien está en la misma sala de voz, y solo mientras estés en ella. |
| [`poe2-campanha`](addons/poe2-campanha/manifest.json): campaña | interfaz, fondo, panel "Campanha" | `shortcuts`, `overlay`, `game.files` | Las áreas del juego, de este mismo sitio (`data/zones.json`), y el `logs/Client.txt` de la carpeta del juego, solo para saber en qué zona entraste. El paso actual y tus notas se quedan en el PC. |
| [`poe2-filtro`](addons/poe2-filtro/manifest.json): filtro de la party | interfaz, fondo | ninguno | Tu .filter y tus reglas se quedan en el PC. Solo los destacados (nombres de base, color, sonido) van a quien está en la misma sala de voz. El archivo se descarga; nada se escribe en la carpeta del juego. |
| [`poe2-regex`](addons/poe2-regex/manifest.json): regex de búsqueda | interfaz, fondo, panel "Regex" | `shortcuts`, `overlay` | Nada del juego. Los regex guardados se quedan en el PC; el panel copia uno para que lo pegues en la búsqueda del juego con Ctrl+V. |
| [`poe2-craft`](addons/poe2-craft/manifest.json): simulador de craft | interfaz | ninguno | Los mods y las bases, de este mismo sitio (`data/crafting.json`). Nada sale del PC. |
| [`poe2-instill`](addons/poe2-instill/manifest.json): Instill | interfaz | ninguno | Las recetas, de este mismo sitio (`data/instill.json`). Las emociones que escribes se quedan en el PC. |
| [`poe2-servicos`](addons/poe2-servicos/manifest.json): servicios | interfaz, fondo, panel "Serviços" | `shortcuts`, `overlay` | Tus anuncios y el nombre del personaje se quedan en el PC. Solo los anuncios van a quien está en la misma sala de voz, y solo mientras estés en ella. El whisper se copia para que lo pegues en el chat del juego. |

Qué significa cada permiso (la lista es cerrada, y la app niega lo que no está en el manifiesto):

| Permiso | Qué hace |
| --- | --- |
| `clipboard.onShortcut` | Lee el portapapeles solo cuando pulsas el atajo del addon. |
| `shortcuts` | Recibe los atajos del addon: la app lee la tecla y avisa al addon. Nunca envía teclas. |
| `overlay` | Pone los paneles del addon en la ventana transparente sobre el juego. |
| `game.files` | Lee, en la carpeta del juego, solo los archivos que declara el manifiesto (la campaña: `logs/Client.txt`). Es lectura de archivo: el juego no se abre ni se toca. |


## Lo que ningún addon hace

Siguiendo la política de herramientas de terceros de Grinding Gear Games:

- no lee la memoria del juego; de sus archivos, solo la campaña lee el `Client.txt`, el registro que guarda el juego;
- no inyecta código en el juego;
- no envía teclas ni clics al juego: el Ctrl+C lo pulsas tú;
- no lee la pantalla del juego;
- no dispara nada por su cuenta en el juego, por reloj, por archivo o por pantalla;
- no usa direcciones del sitio de GGG que no están en su documentación para desarrolladores (la búsqueda de trade se abre en tu navegador, como lo harías a mano);
- no pide ni guarda contraseña, cookie o sesión del sitio de GGG.

Los addons son gratis y quedan fuera de cualquier plan de pago: GGG no permite que su contenido genere ingresos. GGG no aprueba herramientas una por una; lee su política antes de usarlas. El uso es bajo tu propia responsabilidad.


## De dónde vienen los datos

- **Cambio**: la API pública de la Currency Exchange de GGG (`web.poecdn.com/api/currency-exchange/poe2/<hora>`), sin token. No permite llamadas directas desde el navegador y cada hora pesa unos 700 KB, así que el servicio de aquí (`server/cx-sync.ts`) guarda 8 días de horas y escribe un resumen por liga en `data/cx`. El valor de cada objeto es el promedio de lo que se intercambió de verdad (el volumen de un lado sobre el del otro), en Exalted Orb, en las últimas 6 horas; los pares sin Exalted entran por el valor del Divine Orb y del Chaos Orb.
- **Nombres de los objetos y áreas de la campaña**: [RePoE](https://github.com/repoe-fork/repoe-fork), que publica los datos del juego en JSON (`npm run data` genera `public/data/items.json` y `zones.json`). Los nombres oficiales de las zonas y jefes en portugués y español salen del cliente del juego (`npm run names`, con el juego cerrado; guarda `scripts/game-names.json`).
- **Mods y bases del craft**: también de RePoE (`public/data/crafting.json`). Los mods de waystone también (`public/data/waystones.json`), cada uno con el trozo de texto más corto que solo él tiene, para el regex de búsqueda. El juego no publica el peso de los mods, así que el simulador da la misma probabilidad a todo mod que cabe.
- **Mapa de la zona**: los dibujos de [Exile-UI](https://github.com/Lailloken/Exile-UI) (licencia MIT, ver [NOTICE.md](NOTICE.md)), copiados a `public/layouts` con `npm run layouts`.

## El sitio
La raíz del sitio (poe2.nextpartyapp.com) es el catálogo de los addons, y `/<id>/` es la guía de cada uno, con una prueba del addon funcionando en el navegador, dentro del motor del overlay de verdad (overlay.nextpartyapp.com): la guía hace de NextParty (`shared/catalog/demo-host.ts`) y responde con ejemplos. El HTML sale listo en el build, del `jogo.json`, los manifiestos y el `GUIA.md` de cada addon (`shared/catalog/render.ts`). En la prueba, las páginas del addon abren con `?demo=1`: guardan en el `sessionStorage` de la pestaña (no en el `localStorage`) y los botones hacen de teclas y del ítem copiado.


## Ejecutar en tu máquina

Necesita Node 24.

```sh
npm install
npm run data     # nombres de los objetos y áreas
npm run cx       # descarga las horas del cambio (la primera vez tarda unos minutos) y escribe public/data/cx
npm run dev      # el sitio en http://localhost:5181; la lista de las páginas de cada addon en /dev.html
npm run check    # lint, tipos, tests, manifiestos, permisos, colores y build
```

`npm run dev` levanta un host de ejemplo (`shared/dev-host.ts`). Abre la página de fondo de un addon en una pestaña y el panel o la interfaz en otra: se comunican como lo harían a través del host. La lista tiene botones que envían un objeto de ejemplo como si lo hubieras copiado en el juego y pulsado el atajo, y el código de una build de ejemplo de Path of Building. Para ver la party, abre las páginas también con `?user=u-bruno` (otra persona en la sala de voz). En un panel, `?preview=1` muestra el ejemplo de la vista previa; `?lang=en` y `?lang=es` cambian el idioma.

En el build (`npm run build`, en `dist/`), cada addon se convierte en una carpeta con las páginas y el `manifest.json`, y los datos quedan en `dist/data`. En el servidor, `node server/cx-sync.ts --watch` con `CX_OUT` apuntando a la carpeta `data` servida reescribe el cambio cada hora (`CX_STATE` guarda las horas). `VITE_HOST_ORIGINS` (orígenes separados por comas) en el build fija quién puede alojar las páginas.

El kit viene de Next-Party/overlay, copiado en `vendor/overlay-kit` y fijado a un commit. El tema `poe2` está en `vendor/overlay-kit/temas/poe2` y todavía tiene que entrar en Next-Party/overlay.


## Cómo está organizado el repositorio

- `addons/<id>/`: un addon por carpeta, con `manifest.json`, las páginas (`interface.html`, un `.html` por panel y `background.html`) y el código en `src/`;
- `shared/`: lo que usa más de un addon: el host (`shared/host`, el mismo del repositorio de EVE), los textos en tres idiomas (`shared/i18n`), los componentes (`shared/ui`, `shared/components`), las bibliotecas de PoE2 (`shared/lib/poe2-*`: el lector del objeto copiado, el cambio y los datos) y los nombres de los tonos de la interfaz (`shared/theme`), sacados del tema del overlay;
- `server/`: el servicio del cambio;
- `scripts/`: las comprobaciones de la CI y el `poe2-data.ts`;
- `vendor/overlay-kit/`: el kit de los addons (manifiesto, protocolo, el SDK de las páginas) y el tema `poe2`.

Los colores se escriben solo en el tema del overlay (`vendor/overlay-kit/temas/poe2`); `shared/theme/poe2.css` solo les da nombre a los tonos a partir de él, y el resto usa las variables.


## Los addons nuevos entran por PR

1. Crea `addons/<id>/` con el `manifest.json`, las páginas y el código. Usa solo `shared/` y el propio addon: un addon no importa a otro.
   Junto, la guía del sitio: el `index.html` (copia el de otro addon) y el `GUIA.md` (para qué sirve, cómo usarlo, preguntas frecuentes). Los atajos y "lo que accede" salen del manifiesto (`access`).
2. Declara en el manifiesto solo los permisos que usa el código.
3. La CI comprueba: lint, tipos, tests, el manifiesto, que cada función del host usada tiene el permiso declarado (`scripts/check-permissions.ts`), que no hay colores fuera del tema y que el build pasa.
4. El equipo lo revisa. Después del merge, el addon aparece solo en la lista de NextParty.

¿Encontraste un problema? Escribe a social@nextpartyapp.com.


## Licencia

Nuestro código está bajo la [licencia MIT](LICENSE). No cubre nombres, imágenes ni datos de Path of Exile 2, que son de Grinding Gear Games. Path of Exile es una marca de Grinding Gear Games.
