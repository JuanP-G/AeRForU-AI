# 🚀 AeRForU-AI (Acepta el Reto For You)

![Version](https://img.shields.io/badge/version-1.1.0-blue)
![Platform](https://img.shields.io/badge/platform-Chromium-orange)

**AeRForU-AI** es una extensión de navegador diseñada para potenciar tu entrenamiento en [aceptaelreto.com](https://aceptaelreto.com).

Transforma la plataforma añadiendo estadísticas, niveles de dificultad y herramientas de productividad que no están disponibles de forma nativa. Compatible con navegadores basados en Chromium (**Google Chrome, Edge, Brave, Opera**, etc.).

> Está basada en [**AeRForU**](https://github.com/Jaimepas77/AeRForU), la extensión original de Jaime Pastrana García, que sigue su propio camino.

### ¿Cuál instalo?

| | [AeRForU](https://github.com/Jaimepas77/AeRForU) | AeRForU-AI |
|---|---|---|
| Autor | Jaime Pastrana García | JuanP-G, a partir de la de Jaime |
| Niveles de dificultad | Lista fija | Recalculados cada semana |
| Problemas hechos e intentados | Se consultan uno a uno | Al instante, con tu historial guardado |
| Filtros y «¿Qué hago ahora?» | No | Sí |

Instala **solo una**: con las dos activas, las columnas y los colores salen repetidos. Cada una avisa de sus propias versiones nuevas.

---

## ✨ Funcionalidades Principales

Mejoramos tu experiencia de usuario (UX) con las siguientes herramientas:

### 🧠 Entrenamiento Inteligente
* **📊 Dificultad Visible:** Visualiza el nivel de dificultad directamente en la [lista de problemas](https://aceptaelreto.com/problems/volumes.php/?vol=71) y en tu perfil. ¡Se acabó entrar uno por uno! Los niveles se recalculan cada semana con los datos de la propia web ([cómo se calculan](tools/levels/README.md)); un asterisco indica que aún es provisional.
* **🏷️ Categorías y Etiquetas:** Desplegable con las categorías (grafos, DP, ad-hoc) en la página del enunciado.
* **💡 Problemas Similares:** Sugerencias automáticas de problemas parecidos para reforzar tu aprendizaje.

### ⚡ Productividad y Gestión
* **✅ Rastreo de Progreso:** Marcado visual claro de problemas **Resueltos (AC)** e **Intentados** en los listados, al instante: tu historial se guarda en el navegador y solo se piden los envíos nuevos.
* **🔎 Filtros en los Listados:** Muestra solo los problemas que te interesan, combinando estado (no hechos, intentados o hechos) y nivel de dificultad.
* **💾 Backup de Código:** Descarga en un clic todo el código de tus envíos con resultado *Accepted*.
* **🧭 ¿Qué hago ahora?:** Un botón en la portada te propone cuatro problemas según lo que ya has resuelto (uno que dejaste a medias, dos de temas que casi no has tocado y uno un poco más difícil) y te dice por qué.
* **🎲 Modo Exploración:** Botón para saltar a problemas aleatorios desde la página de inicio.
* **🔗 Enlaces Rápidos:** Acceso directo a las estadísticas de [*AER Stats*](https://aer.lluiscab.net/).

## 📸 Capturas de Pantalla

https://youtu.be/G-cCFW14NPo
| Listado de problemas | Enunciado |
|:---:|:---:|
| ![Lista](/images/example_list.png) | ![Enunciado](/images/example_statement.png) |
---

## 🔒 Privacidad y Seguridad
Esta extensión es de **código abierto** y funciona completamente en local.
* No enviamos tus datos a servidores externos.
* Tu código fuente se descarga directamente a tu ordenador.
* No almacenamos tus contraseñas.

---

## ⚙️ Instalación Manual

Actualmente, la extensión no se encuentra en la Chrome Web Store, por lo que la instalación se realiza en "Modo Desarrollador". Es seguro y rápido:

1.  **Descarga:** Baja el código fuente (botón `Code` > `Download ZIP`) y descomprímelo en una carpeta.
2.  **Abre Extensiones:** En tu navegador, ve a `chrome://extensions` (o `edge://extensions`).
3.  **Activa Developer Mode:** En la esquina superior derecha, activa el interruptor "Modo de desarrollador".
4.  **Carga la Extensión:** Pulsa el botón **"Cargar descomprimida"** (Load Unpacked) y selecciona la carpeta que descomprimiste en el paso 1.

> **Nota para actualizar:** Para obtener nuevas versiones, simplemente descarga el nuevo ZIP y reemplaza los archivos en la carpeta de instalación. Luego pulsa el botón de "recargar" en la pestaña de extensiones.

---

## 🐛 Errores Conocidos y FAQ

* **Lentitud en la carga:** La extensión funciona más rápido si tu **Nombre de perfil** coincide exactamente con tu **Nick** en la plataforma.
* **Fallo al descargar envíos:** Asegúrate de tener la sesión iniciada y marcada la opción "Recordarme". Si la cookie de sesión caduca, la descarga fallará.

## 🤝 Contribuir
¿Tienes una idea para mejorar AeRForU-AI?
1.  Haz un Fork del repositorio.
2.  Crea una rama con tu funcionalidad (`git checkout -b feature/AmazingFeature`).
3.  Abre un Pull Request.

Si encuentras un bug, por favor repórtalo en la sección de [Issues](https://github.com/JuanP-G/AeRForU-AI/issues).

---
