# AeRForU-AI

![Versión](https://img.shields.io/badge/versi%C3%B3n-1.1.0-blue)
![Navegadores](https://img.shields.io/badge/navegadores-Chromium-orange)

Extensión de navegador para [Acepta el Reto](https://aceptaelreto.com). Te dice qué problemas has hecho, lo difícil que es cada uno y cuál te conviene hacer ahora.

Funciona en Google Chrome, Edge, Brave, Opera y el resto de navegadores basados en Chromium. Más información en [la web de AeRForU-AI](https://aerforu-web.netlify.app/aerforu-ai/).

> Parte de [**AeRForU**](https://github.com/Jaimepas77/AeRForU), la extensión original de Jaime Pastrana García, y se publica con su permiso.

![Listado de problemas con los resueltos en verde, el nivel de cada uno y los botones para filtrar](images/listado.webp)

## Lo que añade a la original

### ¿Qué hago ahora?

Un botón en la portada te propone cuatro problemas sin resolver y te dice por qué: uno que dejaste a medias, dos de temas que casi no has tocado y uno un poco más difícil de lo que sueles hacer.

![Panel con cuatro problemas propuestos y el motivo de cada uno](images/que-hago-ahora.webp)

### Filtros en los listados

Elige qué problemas quieres ver por estado (no hechos, intentados o hechos) y por nivel. Cada botón dice cuántos hay, y los filtros se mantienen al cambiar de volumen.

![Listado filtrado por problemas no hechos de nivel medio](images/filtros.webp)

### Problemas hechos, al instante

Guarda en tu navegador un resumen de tus envíos y después solo pide los nuevos. Un volumen pasa de unas 150 peticiones a una sola.

### Niveles que se mantienen al día

Los niveles se calculan con los datos públicos de Acepta el Reto y se renuevan cada semana, sin que tengas que actualizar la extensión. Incluyen los problemas nuevos; un asterisco avisa de que el nivel aún es provisional. Puedes verlos todos en la [lista de dificultad de los problemas](https://aerforu-web.netlify.app/dificultad-problemas-acepta-el-reto/) o leer [cómo se calculan](tools/levels/README.md).

## Todo lo que incluye

| Dónde | Qué añade |
|---|---|
| Portada | «¿Qué hago ahora?» y un botón de problema aleatorio |
| Listados | Hechos en verde, intentados en rojo con su veredicto, nivel y filtros |
| Enunciado | Nivel, categorías y problemas similares |
| Estadísticas | Nivel del problema y tu posición actual en la clasificación |
| Perfil | Nivel y fecha de cada problema resuelto, y enlace a [AeR Stats](https://aer.lluiscab.net/) |
| Panel de la extensión | Colores, ajustes y descarga del código de todos tus envíos aceptados |

## ¿Cuál instalo?

| | [AeRForU](https://github.com/Jaimepas77/AeRForU) | AeRForU-AI |
|---|---|---|
| Autor | Jaime Pastrana García | JuanP-G, a partir de la de Jaime |
| Cómo está hecha | A mano | Con ayuda de IA; al usarla no interviene ninguna |
| Niveles | Lista fija, hasta el problema 826 | También los problemas nuevos, renovados cada semana |
| Problemas hechos e intentados | Se consultan uno a uno | Al instante |
| Filtros en los listados | No | Sí |
| «¿Qué hago ahora?» | No | Sí |

Instala **solo una**: con las dos activas, las columnas y los colores salen repetidos.

## Instalación

Todavía no está en la Chrome Web Store, así que se instala a mano:

1. [Descarga el ZIP](https://github.com/JuanP-G/AeRForU-AI/archive/refs/heads/main.zip) y descomprímelo en una carpeta que no vayas a borrar.
2. Abre `chrome://extensions` (en Edge, `edge://extensions`).
3. Activa el **modo de desarrollador**, arriba a la derecha.
4. Pulsa **Cargar descomprimida** y elige la carpeta.

**Para actualizar:** la extensión avisa cuando hay una versión nueva. Pulsa «Actualizar» y, la primera vez, elige la carpeta donde la descomprimiste. Si después eliges «Permitir en todas las visitas», bastará con pulsar el botón. En Brave, que no deja hacerlo así, descarga el ZIP, sustituye los archivos de la carpeta y recarga la extensión. Si tienes la 1.1.1 o una anterior, hazlo a mano esta vez.

## Privacidad

- El resumen de tus envíos se guarda solo en tu navegador, y la extensión no guarda tus contraseñas.
- Consulta tres sitios: Acepta el Reto, GitHub (niveles y versión nueva) y AeR Stats, al que pide tu posición con tu nick.
- El código de tus envíos se descarga directamente a tu ordenador.

## Problemas conocidos

- **La primera visita tarda un poco más**, porque lee todo tu historial.
- **La descarga de envíos falla** si no has iniciado sesión con «Recordarme» marcado o si la sesión ha caducado.
- **La posición en la clasificación puede tardar** en problemas que ha resuelto mucha gente.

## Contribuir

Los errores y las ideas, en [Issues](https://github.com/JuanP-G/AeRForU-AI/issues). Si quieres proponer un cambio, haz un fork, crea una rama y abre un pull request. Antes, pasa las pruebas:

```bash
npm install
npm test
```
