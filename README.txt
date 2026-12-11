ORGANIZADOR PERSONAL — VERSIÓN 2.0
=================================

Qué incluye
-----------
- Biblioteca de judo: fichas, clasificación jerárquica y nombres japoneses romanizados con traducción al español, texto, fotos y vídeos.
- Gimnasio: fuerza con registro simplificado o por series; cardio e isométricos por tiempo; distancia y tiempo opcional; historial de sesiones.
- Videojuegos: biblioteca, portada y notas en blanco o con plantillas.
- Notas personales: título opcional y texto libre.
- Copia de seguridad versión 2: exportación e importación de datos y archivos multimedia; compatible con copias v1.
- Interfaz adaptable a móvil y ordenador.
- Caché para uso sin conexión después de la primera carga.

Privacidad y almacenamiento
---------------------------
Los datos se guardan en IndexedDB, dentro del navegador y en el dispositivo donde se utiliza la app. No hay cuentas ni sincronización en la nube. Haz copias de seguridad periódicas desde «Datos y ajustes».

IMPORTANTE: los datos del navegador no son una copia de seguridad. Borrar los datos del sitio, el perfil del navegador o desinstalar el navegador puede eliminarlos. Exporta una copia JSON y guárdala fuera del móvil.

Cómo probar en un ordenador
---------------------------
1. Descomprime esta carpeta.
2. Abre una terminal en la carpeta «organizador-personal».
3. Ejecuta:  python -m http.server 8000
4. Abre:     http://localhost:8000

Para que funcione el modo instalable (PWA) en un móvil, la app debe servirse desde HTTPS (o localhost). Abrir index.html directamente como archivo no activa el modo PWA y puede impedir el almacenamiento según el navegador.

Cómo instalar en Android
------------------------
1. Publica el contenido de esta carpeta en un alojamiento estático HTTPS. Por ejemplo, crea un repositorio en GitHub, sube TODOS los archivos de esta carpeta y activa GitHub Pages en Settings > Pages > Deploy from a branch > main > / (root).
2. Abre la dirección HTTPS que GitHub Pages te proporcione en Chrome en Android.
3. Espera a que cargue la aplicación y abre el menú de Chrome (⋮).
4. Pulsa «Instalar aplicación» o «Añadir a pantalla de inicio».
5. Abre la app desde el icono instalado. Tras la primera carga, el service worker guarda los archivos necesarios para usarla sin conexión.

Copia de seguridad
------------------
Desde «Datos y ajustes» pulsa «Exportar copia». Se descargará un archivo organizador-personal-AAAA-MM-DD.json. Para restaurarlo, abre la aplicación en el dispositivo nuevo, entra en «Datos y ajustes» > «Importar copia» y selecciona ese JSON.

Notas
-----
- Los registros de fuerza se guardan en kg y repeticiones; los ejercicios temporizados guardan segundos y los de distancia guardan kilómetros.
- El contador de veces realizado aumenta cuando se pulsa «Finalizar y guardar sesión».
- Los archivos multimedia se guardan dentro del almacenamiento del navegador. Los vídeos ocupan bastante espacio.
- No se ha generado un APK nativo en este entorno; el paquete entregado es una PWA instalable desde HTTPS.
