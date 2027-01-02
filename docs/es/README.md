<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../assets/mark-reverse.svg" />
  <img src="../../src/mark.svg" width="112" height="112" alt="Tucán de TapBeak" />
</picture>

# TapBeak

[English](../../README.md) · **Español**

**Tap. Speak. Tap.**<br>
Dictado sin internet para Windows 11 x64.

Coloca el cursor en un campo de texto, pulsa **Ctrl + Mayús + Espacio** y habla. Repite el atajo para insertar la frase donde está el cursor.

**[Descargar el instalador estable y su SHA-256](https://github.com/karatekah/TapBeak/releases/latest)** · [Notas de la versión](RELEASES.md) · [MIT](../../LICENSE)

[Inicio rápido](#inicio-rápido) · [Primer dictado](#primer-dictado) · [Importar](#importar-audio-o-vídeo) · [Reuniones](#reuniones) · [Historial](#historial-local) · [Ajustes](#ajustes) · [Actualizaciones](#actualizaciones-automáticas) · [GPU](#aceleración-por-gpu) · [Diccionario](#diccionario-personal) · [Modos de escritura](#texto) · [Pruebas](#pruebas) · [Informar de un error](https://github.com/karatekah/TapBeak/issues)

</div>

---

## Inicio rápido

### Instalar en Windows 11 x64

La v1.1.2 ofrece siete modelos de voz locales. La v1.1.0 separa las voces de una reunión grabada o en directo. La importación de audio y vídeo está disponible desde la v1.0.7. La guía inicial está disponible desde la v1.0.1, el diccionario desde la v1.0.2, el historial desde la v1.0.3, los modos de escritura desde la v1.0.4, la aceleración por GPU desde la v1.0.5 y las actualizaciones automáticas desde la v1.0.6.

1. Descarga el instalador de Windows y su archivo `.exe.sha256` desde [GitHub Releases](https://github.com/karatekah/TapBeak/releases/latest). Si compilaste la aplicación, encontrarás ambos archivos en `dist/`.
2. Desde la carpeta de descargas, compara el SHA-256 del instalador con el publicado antes de abrirlo. El ejecutable no tiene certificado Authenticode. A partir de la v1.0.6, TapBeak usa una firma independiente para las actualizaciones automáticas.
3. Ejecuta el instalador con tu cuenta de Windows. Al terminar, deja marcada la opción **Configurar TapBeak**. También puedes abrirlo desde Inicio.
4. Sigue la guía del [primer dictado](#primer-dictado). Whisper Base está incluido. El dictado funciona sin internet, Node.js ni Ollama.

```powershell
Get-FileHash .\TapBeak-*-win-x64.exe -Algorithm SHA256
Get-Content .\TapBeak-*-win-x64.exe.sha256
```

Para actualizar manualmente, sal primero desde la bandeja. Para desinstalar, usa **Configuración de Windows → Aplicaciones → Aplicaciones instaladas**. Tus preferencias y los modelos adicionales pueden permanecer en el equipo.

**¿Ya usabas SpeechToText?** Cierra la versión anterior antes de iniciar TapBeak. Si aún no guardaste ajustes en TapBeak, la aplicación reutiliza tu perfil de SpeechToText para conservar el micrófono, el atajo y las preferencias. Si tenías Tiny o Small en otra carpeta, puedes volver a descargarlos en **Ajustes → Reconocimiento** o elegir Base.

### Ejecutar desde el código fuente

Necesitas **Windows 11 x64**, **Node.js 24** con npm, Git y un micrófono. Ejecuta estos comandos en PowerShell.

```powershell
git clone https://github.com/karatekah/TapBeak.git
cd TapBeak
npm ci
npm run setup
npm start
```

La primera instalación requiere internet para descargar Electron, la versión para CPU de [whisper.cpp](https://github.com/ggml-org/whisper.cpp/releases/tag/b5907), el [módulo Vulkan de ggml](https://github.com/ggml-org/llama.cpp/releases/tag/b12359) y el [modelo Base multilingüe](https://huggingface.co/ggerganov/whisper.cpp/tree/5359861c739e955e79d9a303bcbc70fb988958b1) de unos 141 MiB. Para Parakeet instala [transcribe.cpp 0.6.0](https://github.com/handy-computer/transcribe.cpp/releases/tag/v0.6.0) con CPU y Vulkan. Para las reuniones también descarga y verifica los modelos pyannote segmentation 3.0 y WeSpeaker VoxCeleb ResNet34 (unos 31 MiB en total una vez instalados). Después puedes ejecutar **`npm start`** sin conexión desde la carpeta del proyecto.

## Primer dictado

Los perfiles nuevos empiezan con una guía de dos pasos. Al actualizar, TapBeak conserva el idioma, el atajo y el micrófono. Puedes cambiarlos en **Ajustes**.

1. Confirma el idioma sugerido a partir de Windows o elige otro. Si Whisper no admite el idioma del sistema, se propone **Automático**. Comprueba el micrófono y el atajo y pulsa **Continuar**. **Omitir** abre el editor con los valores iniciales.
2. Pulsa **Grabar** o usa el atajo. Observa el nivel del micrófono, di una frase y pulsa **Detener** o repite el atajo. La prueba solo escribe en TapBeak, incluso si cambias de ventana. **Atrás** permite ajustar la entrada y **Omitir prueba** conserva la configuración sin grabar.

<p align="center">
  <img src="../assets/welcome-es.png" width="360" alt="Idioma, atajo y micrófono del primer dictado" />
  <img src="../assets/practice-es.png" width="360" alt="Prueba de voz con el medidor de nivel del micrófono" />
</p>

### Dictar en otra aplicación

1. Deja TapBeak abierto o minimizado. Coloca el cursor en un campo de texto compatible de otra aplicación.
2. Pulsa **Ctrl + Mayús + Espacio** o tu atajo personalizado. Empieza a hablar cuando aparezca el contador flotante.
3. Repite el atajo y mantén activo el mismo campo. La frase nueva sustituye la selección o se inserta en el cursor.
4. Revisa los dictados en TapBeak. Cada uno comienza en una línea nueva y conserva los cambios anteriores.

<p align="center">
  <img src="../assets/recording-es.png" width="304" alt="Contador flotante de la grabación y botón Cancelar" />
</p>

Para cancelar, pulsa **Cancelar** en el indicador o **Esc** en TapBeak. Para dictar solo en el editor, inicia con **Grabar** o usa el atajo con la ventana de TapBeak activa.

<p align="center">
  <img src="../assets/dictation-es.png" width="460" alt="Editor de TapBeak con Dictado directo seleccionado y una frase lista para copiar" />
</p>

Si cambias de campo, cierras la ventana de destino o Windows bloquea la escritura, TapBeak conserva el texto. Antes de editarlo, pulsa **Copiar último dictado** para recuperar solo la frase nueva. **Copiar** siempre copia todo el editor. Revisa el destino antes de pegar porque algunas aplicaciones ignoran la entrada automática.

Los controles aparecen en español si el sistema está en español. En otros idiomas aparecen en inglés. Para cambiar el idioma del dictado, pulsa el nombre del modelo y el idioma debajo del editor.

## Importar audio o vídeo

1. Pulsa **Importar** junto al modo de escritura y elige un archivo local. En los vídeos, TapBeak transcribe la primera pista de audio.
2. Sigue el progreso y lee el texto a medida que aparece. **Cancelar** o **Esc** detiene la transcripción y conserva el borrador anterior.
3. Al terminar, corrige el texto y las marcas de tiempo. **Añadir al borrador** coloca el resultado al final del editor. **Descartar** o **Esc** cierra la revisión y elimina el resultado. Copia el borrador antes de salir para conservarlo.

<p align="center">
  <img src="../assets/import-es.png" width="460" alt="Revisión de tres segmentos con sus tiempos y los botones Descartar y Añadir al borrador" />
</p>

La transcripción se hace en el equipo con el modelo, el idioma, el diccionario y la preferencia de GPU que tengas configurados. Durante la importación y la revisión se pausa el atajo de dictado. TapBeak omite el asistente y el historial, deja intacto el portapapeles y evita escribir en otras aplicaciones.

**Formatos y tiempos.** Prueba con WAV, MP3, M4A, FLAC, MP4, MOV, MKV o WebM. La compatibilidad depende de los códecs de Windows. Si el archivo está en la nube o en una unidad de red, copia primero el archivo a una carpeta local. Cada marca `[hh:mm:ss]` indica el inicio aproximado de un segmento en el audio decodificado. En vídeos editados, Windows puede omitir un silencio inicial y adelantar las marcas respecto al vídeo.

## Reuniones

Elige **Reunión** para saber quién interviene en cada momento. **Importar** sigue disponible para obtener texto con marcas de tiempo sin separar voces.

1. Deja **Máx. de hablantes** en **Automático** o fija un límite de 1 a 6. Elige **1** si solo habla una persona.
2. Pulsa **Importar archivo** para abrir un audio o vídeo local. Si vas a grabar en directo, pide permiso a los participantes, pulsa **Grabar** y espera a que aparezca el contador antes de hablar. TapBeak usa el micrófono seleccionado. Para una llamada remota, importa una grabación que incluya a ambas partes.
3. Pulsa **Detener** para terminar la grabación y procesar el audio pendiente. **Cancelar** o **Esc** descarta la sesión.

<p align="center">
  <img src="../assets/meeting-es.png" width="460" alt="Nueva reunión con límite de hablantes y opciones para importar un archivo o grabar" />
</p>

**Revisa quién habla.** Escribe un nombre arriba para aplicarlo a todas las intervenciones de esa persona. Si solo una frase pertenece a otra, cámbiala con el selector junto a la hora. Elige **+ Nuevo hablante** si TapBeak agrupó dos voces distintas. Corrige el texto directamente o vacía una intervención para omitirla.

<p align="center">
  <img src="../assets/review-es.png" width="460" alt="Revisión con intervenciones editables asignadas a Ana y Luis" />
</p>

**Añadir al borrador** coloca las líneas revisadas después del texto anterior. **Descartar** deja intacto el borrador. Cópialo antes de salir. TapBeak procesa el audio, las referencias de voz y los nombres en memoria durante esta reunión. Omite el asistente, el historial y la escritura automática.

Las etiquetas como **Hablante 1** solo sirven para esta sesión. Tú asignas los nombres. Revisa los tiempos aproximados y los cambios de hablante, sobre todo si hay voces simultáneas, parecidas o ruido de fondo. Si se acumula demasiado audio pendiente, TapBeak detiene la grabación y termina de procesar lo que recibió.

## Historial local

El historial está **desactivado por defecto**, también al actualizar. Abre **Historial** (el reloj junto a Ajustes) y activa **Guardar dictados nuevos**. El editor mostrará **Historial activo**. Solo se guardarán los dictados que hagas a partir de ese momento.

<p align="center">
  <img src="../assets/history-es.png" width="460" alt="Historial local con buscador, tres dictados guardados y un botón Añadir por frase" />
</p>

- **Recuperar una frase.** Busca por cualquier parte del texto. **Añadir** coloca la frase al final del borrador en TapBeak sin escribir en otras aplicaciones ni duplicar la entrada.
- **Dejar de guardar.** Desactiva el interruptor. Aún podrás buscar o borrar las entradas anteriores.
- **Borrar.** Pulsa la papelera y confirma para eliminar una frase. **Borrar todo** también elimina las entradas que quedan fuera de la búsqueda. El borrador abierto se conserva. Si quieres eliminar el historial al desinstalar, bórralo antes.

TapBeak conserva los últimos 100 dictados como texto cifrado en `history.bin`, dentro del perfil local de Windows. Guarda el resultado final tras las correcciones opcionales y las reglas del diccionario. Excluye el audio, las copias separadas del original, las ediciones manuales y las instrucciones y respuestas del asistente. Si falla el guardado, el editor te avisa y conserva el texto.

## Ajustes

Usa **Tab** para recorrer los controles. En la barra de pestañas puedes usar **←**, **→**, **Inicio** o **Fin**. Los temas de contraste de Windows muestran casillas nativas y subrayan la pestaña activa.

Abre **Ajustes** entre grabaciones. Desactiva **Escritura automática** para que el dictado con el atajo quede solo en el editor. En este formulario, **Guardar** aplica los cambios de inmediato. **Cancelar** o **Esc** los descarta. Las preferencias quedan en tu perfil local de Windows.

En **Atajo de dictado** elige otra combinación o desactiva el atajo. La flecha de restablecimiento recupera **Ctrl + Mayús + Espacio**. Si Windows rechaza el nuevo atajo, se mantienen tus ajustes anteriores.

**Micrófono** usa la entrada predeterminada de Windows hasta que elijas una específica. Si la desconectas, vuelve a conectarla o elige otra antes de grabar. Abrir Ajustes muestra la lista de entradas sin grabar audio.

Activa **Seguir en segundo plano** para conservar el texto y el atajo al cerrar la ventana. Haz clic en el icono de la bandeja de Windows para volver a abrirla. Para salir, haz clic derecho en el icono y elige **Salir**. De forma predeterminada, cerrar la ventana cierra la aplicación.

<p align="center">
  <img src="../assets/settings-es.png" width="460" alt="Ajustes de atajo, micrófono, escritura automática y segundo plano" />
</p>

### Actualizaciones automáticas

Si usas la v1.0.5 o una versión anterior, instala manualmente la última versión estable. A partir de la v1.0.6, abre **Ajustes → Actualizaciones** y activa **Actualizaciones automáticas**. El cambio se guarda al instante, aunque luego pulses **Cancelar** en Ajustes. Las copias extraídas y las que se ejecutan desde el código fuente solo ofrecen la descarga manual.

<p align="center">
  <img src="../assets/updates-es.png" width="460" alt="Versión instalada, interruptor de actualizaciones automáticas y descarga manual" />
</p>

- **Búsqueda.** La opción está desactivada por defecto. Al activarla, al iniciar TapBeak y cada 24 horas, la aplicación consulta la última versión estable en GitHub. **Buscar ahora** repite la consulta. Las solicitudes de actualización no incluyen audio, texto, historial ni preferencias.
- **Descarga.** Si hay una versión superior, TapBeak verifica la firma Ed25519 del archivo SHA-256 que identifica el instalador de Windows x64. Comprueba el instalador al descargarlo y de nuevo antes de ejecutarlo. Una firma inválida o una descarga incompleta impiden la instalación. Puedes seguir dictando sin red y reintentar más tarde.
- **Instalación.** Copia los cambios del editor que quieras conservar. Cuando el paquete esté listo, termina el dictado y sal de TapBeak. Si usas la bandeja, haz clic derecho en el icono y elige **Salir**. La actualización se aplica al cerrar la aplicación por completo. Vuelve a abrirla desde Inicio.
- **Desactivar.** Apaga el interruptor para cancelar la descarga o retirar una actualización pendiente. **Descarga manual** abre GitHub Releases en tu navegador.

### Reconocimiento

Abre **Ajustes → Reconocimiento** o pulsa el modelo y el idioma debajo del editor. Whisper admite los 99 idiomas del selector y Parakeet admite 25, incluido el español. Selecciona **Automático** para detectar el idioma de cada grabación. Para frases cortas, conviene elegir un idioma concreto. La aplicación transcribe en el idioma original.

<p align="center">
  <img src="../assets/recognition-es.png" width="460" alt="Buscador de modelos con Whisper Base en uso y seis descargas disponibles" />
</p>

Desde la v1.1.1 puedes buscar por nombre y filtrar por idioma, modelos instalados o compatibilidad con reuniones. Elige un modelo instalado y pulsa **Guardar**. El próximo dictado usará los nuevos ajustes.

| Modelo | Descarga | Cuándo elegirlo |
| --- | ---: | --- |
| Tiny | 74 MiB | Para transcribir más rápido en equipos modestos |
| Base (predeterminado) | 141 MiB | Para equilibrar velocidad y precisión |
| Small | 465 MiB | Para priorizar la precisión si dispones de más CPU y memoria |
| Whisper Large-v3 Turbo (Q5_0) | 547 MiB | Para dictados detallados con una descarga menor que Large-v3 |
| Whisper Large-v3 (Q5_0) | 1,01 GiB | Para grabaciones donde importa más la precisión que la rapidez |
| Parakeet Ultra (Q8_0) | 706 MiB | Dictado de frases completas en 25 idiomas |
| Parakeet TDT 0.6B v3 (Q8_0) | 705 MiB | Dictados y reuniones con procesamiento local por CPU o GPU |

El filtro **Compatibles** muestra los modelos que admiten el idioma seleccionado. Los siete funcionan con dictados, archivos y reuniones. Con palabras sueltas como «hola», ambos Parakeet confundieron el idioma en nuestra prueba. Para ese uso, prueba Whisper con **Español** seleccionado.

**Descargar** requiere internet. La aplicación comprueba el tamaño y la suma SHA-256 antes de habilitar el modelo en `.local/`. Puedes seguir dictando con el modelo actual mientras se descarga otro. **Detener** descarta el archivo parcial.

Para liberar espacio, pulsa **Eliminar** y confirma. Para eliminar el modelo actual, guarda otro primero. Al cerrar Ajustes con **Cancelar** descartas los cambios de preferencias. Las descargas y eliminaciones se aplican de inmediato.

#### Aceleración por GPU

TapBeak empieza en **CPU**, también al actualizar. Para probar tu tarjeta gráfica, abre **Ajustes → Reconocimiento**, activa **Aceleración por GPU** y pulsa **Guardar**. Se aplica a Whisper y Parakeet en dictados, archivos, reuniones e instrucciones de voz del asistente. La separación de hablantes usa la CPU. Ollama elige su propio procesador.

1. Graba una frase y pulsa el nombre del modelo debajo del editor para volver a **Reconocimiento**. Bajo el interruptor verás el procesador y el tiempo del último dictado de la sesión. La medición incluye el arranque del motor y cualquier reintento. Excluye la grabación, la redacción con IA y la inserción.
2. Compara **CPU** y **GPU** en tu equipo. El controlador gráfico debe admitir Vulkan. La primera ejecución puede tardar más mientras el controlador prepara la GPU. Según el equipo y la duración de la frase, la GPU puede usar más memoria o tardar más que la CPU.
3. **CPU de respaldo** indica que la CPU terminó el dictado. Si el proceso de GPU falla o agota su tiempo, TapBeak reintenta una vez con el mismo audio en memoria, modelo e idioma. Si falta un dispositivo compatible o falla el controlador, la aplicación sigue en CPU durante la sesión. Sal desde la bandeja y vuelve a abrir TapBeak para probar de nuevo, o desactiva el interruptor para seguir en CPU.

Desde el proyecto ya preparado, ejecuta `npm run benchmark:gpu` para comparar ambos procesadores con las mismas muestras corta y larga. La prueba usa una voz de Windows en español o inglés, mantiene el micrófono apagado y conserva el audio en memoria. Tras un calentamiento alterna el orden durante tres rondas, mide el tiempo y el pico de RAM del proceso y avisa si las transcripciones difieren. Si Vulkan no está disponible, detiene la comparación para evitar atribuir a la GPU los resultados de la CPU. Con `npm run benchmark:gpu -- -Model small` puedes probar otro modelo Whisper instalado.

**Medición local con Whisper Base.** Estas son las medianas de tres rondas en Windows 11 x64 con un Ryzen 7 4700U, su Radeon integrada y la voz sintética Microsoft Sabina. La RAM es el pico del conjunto de trabajo de Whisper. No incluye la memoria gráfica dedicada. La carga del equipo varió durante la prueba. El intervalo recoge el tiempo mínimo y máximo de cada serie.

| Audio | Procesador | Mediana | Intervalo | RAM del proceso |
| ---: | --- | ---: | ---: | ---: |
| 5,3 s | CPU | 6,20 s | 3,19–14,82 s | 299,6 MiB |
| 5,3 s | GPU | 4,26 s | 3,40–8,06 s | 462,2 MiB |
| 46,9 s | CPU | 66,29 s | 26,51–120,54 s | 358,9 MiB |
| 46,9 s | GPU | 20,42 s | 18,33–20,42 s | 486,8 MiB |

### Diccionario personal

En **Ajustes → Diccionario**, escribe la frase que TapBeak suele reconocer y cómo quieres que aparezca. Por ejemplo, cambia «tasa de café» por «taza de café» y «tap beak» por «TapBeak». La primera regla deja intacta la expresión «tasa de interés».

<p align="center">
  <img src="../assets/dictionary-es.png" width="460" alt="Reglas del diccionario para TapBeak, taza de café y GitHub" />
</p>

Edita los campos directamente, pulsa **Añadir regla** para crear otra o usa la papelera para eliminarla. **Guardar** aplica los cambios a partir del próximo dictado. **Cancelar** los descarta. Puedes guardar hasta 200 reglas en tu perfil local, con 100 caracteres por campo.

El diccionario funciona sin conexión y sin Ollama. Busca palabras y frases completas sin distinguir mayúsculas. Si dos reglas empiezan en el mismo punto, usa la frase más larga. Aplica cada sustitución una sola vez, después de la corrección opcional con IA y antes de escribir en otra aplicación. **Ver original** permite recuperar la transcripción original dentro de TapBeak. Las reglas no modifican el borrador anterior ni las instrucciones del asistente.

### Texto

**Dictado directo** es el modo inicial. Usa el modelo de voz elegido y tu diccionario personal sin llamar a Ollama. El selector que aparece encima de **Grabar** cambia el modo de los próximos dictados y conserva el borrador actual.

1. Inicia [Ollama para Windows](https://ollama.com/download/windows) con un modelo de chat local. Para descargar un modelo pequeño, ejecuta `ollama pull qwen2.5:0.5b` en PowerShell con conexión a internet.
2. Elige **Mensaje breve**, **Correo** o **Formal** encima de **Grabar**. Si aún no has configurado un modelo, TapBeak abre **Ajustes → Texto**. Elige un modelo local, deja **Mejorar texto** activado y pulsa **Guardar**. **Buscar modelos** actualiza la lista.
3. Prueba primero con **Grabar**. Los modelos pequeños pueden ignorar indicaciones, omitir un plazo o cambiar quién realiza una acción. Revisa el sentido, los nombres y las cifras. Si el resultado ocupa varias líneas, TapBeak lo deja en el editor para que lo copies. Así se evita que un salto de línea envíe un mensaje en otra aplicación.

<p align="center">
  <img src="../assets/text-es.png" width="360" alt="Ajustes de texto con un modelo local de Ollama y el modo Correo seleccionado" />
  <img src="../assets/mode-es.png" width="360" alt="Edición del nombre y las instrucciones del modo Correo" />
</p>

#### Modos de escritura

Elige **Gestionar modos…** encima de **Grabar** o abre **Ajustes → Texto**. Pulsa **Nuevo**, ponle un nombre al estilo y describe el resultado que buscas. Por ejemplo, para un modo «Informe de equipo» puedes escribir «Resume el avance en una frase y el siguiente paso en otra. Conserva los nombres de los proyectos».

- Para modificar un modo, pulsa **Editar**. Para borrarlo, pulsa **Eliminar** y confirma. Al terminar de editar, pulsa **Listo** y luego **Guardar** en Ajustes. **Cancelar** en Ajustes descarta los cambios pendientes.
- Tu perfil local de Windows admite hasta 20 modos con nombre, incluidos los tres estilos iniciales que puedes editar. Cada nombre admite 40 caracteres y cada instrucción, 500.
- **Corrección** corrige la gramática y la puntuación y elimina muletillas. Conserva las instrucciones personalizadas que usabas antes de actualizar. Pulsa **Editar** para cambiarlas o borrarlas.
- Entre grabaciones puedes volver a **Dictado directo**. Tus modos y el modelo quedan disponibles.

Si Ollama falla, tarda más de 15 segundos o devuelve una respuesta inválida, TapBeak aplica el diccionario a la transcripción original. Si un modo o una regla cambia la última frase, pulsa **Ver original**. **Restaurar** sustituye solo esa frase en TapBeak. El texto que ya recibió otra aplicación queda intacto. Si editaste el borrador, usa **Copiar original**. Incluso con el historial apagado, el original se conserva en memoria hasta el siguiente dictado con texto o hasta que cierres la aplicación por completo.

<p align="center">
  <img src="../assets/original-es.png" width="460" alt="Dictado original con los botones Copiar original y Restaurar" />
</p>

TapBeak se conecta a Ollama en `127.0.0.1:11434`, solicita la ejecución local con `:local` y comprueba el modelo antes de enviarle la frase nueva y las instrucciones elegidas. Si eliges español o inglés como idioma de dictado, TapBeak incluye ejemplos fijos en ese idioma. El audio, los borradores anteriores, el historial y los demás modos quedan fuera de la solicitud.

### Asistente de IA

Abre **Asistente** y pulsa **Hablar** para grabar una instrucción. Activa **Ctrl + Mayús + Intro** en **Ajustes → Texto** para iniciar y detener la grabación con un atajo independiente del dictado.

Elige un modelo local de Ollama en **Ajustes → Texto**. Puedes dejar **Mejorar texto** desactivado. Selecciona un fragmento en TapBeak, usa el borrador completo o elige **Texto nuevo**. Di «Resume en tres líneas», «Traduce al inglés» o «Redacta una invitación para el viernes». Revisa la instrucción y pulsa **Generar**. Solo la instrucción y el material elegido llegan al modelo local.

<p align="center">
  <img src="../assets/assistant-es.png" width="420" alt="Instrucción de traducción para todo el borrador" />
  <img src="../assets/result-es.png" width="420" alt="Traducción editable con los botones Descartar y Aplicar" />
</p>

Edita el resultado antes de pulsar **Aplicar** para reemplazar la selección o el borrador completo. **Texto nuevo** omite el texto del editor y **Añadir** incorpora el resultado al final. **Descartar** o **Esc** conserva el borrador, incluso durante la generación. El asistente nunca escribe en otras aplicaciones.

La instrucción admite hasta 2000 caracteres y el texto de origen hasta 12 000. Si el modelo falla o supera un minuto, puedes revisar la instrucción y volver a intentarlo. La calidad y la capacidad de contexto dependen del modelo. Revisa nombres, fechas y cifras antes de aplicar.

## Procesamiento local

Electron captura el audio en memoria. [El transcriptor](../../src/transcriber.js) envía audio mono de 16 kHz directamente al motor local. Puedes usarlo sin cuenta, clave de API ni tarjeta gráfica dedicada.

TapBeak nunca guarda audio. Solo el [historial local](#historial-local) permite conservar dictados entre sesiones. **Copia los cambios del borrador que necesites antes de salir.**

TapBeak comprueba qué ventana y qué control tienen el foco del teclado. En los cuadros de texto estándar de Windows escribe directamente. En otros editores coloca la frase nueva en el portapapeles, pulsa **Ctrl + V** una vez y restaura el contenido anterior salvo que hayas copiado algo más. Nunca pulsa Intro.

Algunos editores integrados solo muestran a Windows el panel que recibe el teclado. TapBeak puede pegar en ese panel, pero no distingue los chats ni los campos internos. Mantén el cursor en el mismo chat hasta que veas la frase. Evita dictar en campos sensibles. TapBeak bloquea los campos que Windows identifica como contraseña o de solo lectura.

TapBeak pide a Windows que excluya la frase temporal del historial del portapapeles y de la sincronización en la nube. Otros gestores del portapapeles podrían verla. Si no puede conservar el portapapeles, solo intenta escribir mediante el teclado Unicode cuando reconoce un campo editable.

- **¿Falta el modelo o está dañado?** Vuelve a descargarlo en **Ajustes → Reconocimiento**. Si falta el motor, reinstala la aplicación o, si trabajas desde el código fuente, ejecuta `npm run setup` de nuevo.
- **¿No funciona el micrófono?** Revisa la entrada seleccionada y permite que las aplicaciones de escritorio usen el micrófono en los ajustes de privacidad de Windows.
- **¿Atajo no disponible?** Usa **Grabar** y **Detener**. Elige otro atajo o libera la combinación en la otra aplicación y pulsa **Guardar** en Ajustes para volver a intentarlo.

## Compilar el instalador de Windows

Tras la preparación, ejecuta `npm run dist` en Windows x64. La primera compilación descarga NSIS y verifica su suma de comprobación. El instalador y el archivo SHA-256 se generan en `dist/`. Ejecuta `npm run test:installer` para comprobar una extracción aislada sin registrar la aplicación en Windows. La prueba abre la aplicación con un perfil temporal, un micrófono simulado y un puerto local de depuración. Mide el arranque, comprueba las preferencias, cancela tres grabaciones y verifica las instrucciones de reparación cuando falta el motor. Para probar la transcripción, la recuperación sin el módulo Vulkan, los modos guardados y el historial durante cuatro arranques, configura la variable de entorno SPEECH_TEST_WAV con la ruta de una muestra de voz de prueba de unos cinco segundos.

`SPEECH_TEST_WAV` también prueba la importación del audio. Para comprobar los tiempos entre bloques, configura además `SPEECH_TEST_VIDEO` con la ruta local de un vídeo de unos 40 segundos con voz hacia el final. La prueba simula la selección del archivo en la copia aislada y usa el motor real para transcribirlo.

Con las voces de escritorio Microsoft David y Zira instaladas, `npm test` compara el resultado con diez intervenciones de referencia. Para probar también el instalador con una reunión, ejecuta estos comandos en PowerShell después de compilar. El script genera un WAV y un JSON con los tiempos y hablantes esperados.

```powershell
powershell.exe -NoProfile -File scripts/meeting-sample.ps1 -OutputPath .local/test-meeting.wav
$env:SPEECH_TEST_MEETING = (Resolve-Path .local/test-meeting.wav).ProviderPath
npm run test:installer
```

La prueba del instalador también usa una clave temporal y un instalador de prueba que cambia solo la versión de la copia aislada. Rechaza una firma inválida, interrumpe una descarga, intenta salir en plena grabación y comprueba los ajustes tras reiniciar sin red.

### Firma de una versión

Después de las pruebas, usa la cuenta original de Windows que firma las versiones. Ejecuta `npm run release:sign` y luego `npm run release:prepare`. El segundo comando verifica la firma, la suma del instalador y los enlaces de la documentación. Escribe las notas bilingües en `dist/`. Ambos comandos trabajan en local.

Para una versión estable, adjunta los tres archivos con sus nombres originales a la etiqueta `vX.Y.Z` correspondiente en GitHub Releases. Incluye el instalador, `.exe.sha256` y la firma binaria `.exe.sha256.sig`. La firma cubre la línea exacta de la suma, incluidos el nombre y el salto de línea LF final. Conserva una copia de seguridad del perfil de firma. Windows protege la clave privada mediante DPAPI para el usuario actual, fuera del repositorio. La aplicación confía en la clave pública de `src/update-key.js`. Si esa clave cambia, las instalaciones existentes necesitarán una actualización manual.

## Pruebas

En Windows, `npm start` compila el componente de entrada con el compilador de .NET Framework incluido en Windows 11. Ejecuta `npm run test:windows` con el escritorio desbloqueado. Mantén activa la ventana de prueba mientras comprueba el reemplazo de texto, la entrada Unicode, los cambios de foco y el portapapeles.

Ejecuta `npm test` después de la instalación. Las pruebas cubren la verificación de modelos, descargas interrumpidas, idiomas, preferencias, atajos, micrófonos, grabación, silencio, importación por segmentos, marcas de tiempo, cancelación, cambios de destino y recuperación manual. Si Windows tiene las voces correspondientes, también prueban el dictado en español y la detección automática del inglés con voz sintética y el motor local real.

Ejecuta `npm run test:desktop` para probar la guía en dos idiomas, la preferencia de GPU, el micrófono, los ajustes, la bandeja, la cancelación, el diccionario, el historial y el asistente. También comprueba la creación y edición de dos modos, su aplicación al mismo dictado, la recuperación del original, el fallo de Ollama y la vuelta al dictado directo. Usa un perfil independiente, micrófonos simulados y un proveedor de prueba.

Para comprobarlo manualmente, dicta dos veces en el Bloc de notas. La segunda vez debe añadirse solo la nueva frase. Inicia otro dictado y cambia de ventana durante la transcripción. Ninguna de las dos ventanas debe recibir la frase. Recupérala desde TapBeak.

## Licencia

El código de TapBeak se distribuye bajo la [licencia MIT](../../LICENSE). El instalador incluye una copia en `TapBeak-LICENSE.txt`. Electron, Chromium, whisper.cpp y el modelo de Whisper conservan sus propios avisos de licencia. Consulta `speakers-LICENSE.txt` y `onnxruntime-NOTICES.txt` en la carpeta de instalación para los componentes de las reuniones, incluidos sherpa-onnx, ONNX Runtime y los dos modelos de voz.

Los pesos opcionales de [Parakeet Ultra de Moondream](https://huggingface.co/moondream/parakeet-ultra) y [Parakeet TDT 0.6B v3 de NVIDIA](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3) tienen licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). TapBeak descarga las conversiones a GGUF Q8_0 de [Ultra](https://huggingface.co/handy-computer/parakeet-ultra-gguf) y [v3](https://huggingface.co/handy-computer/parakeet-tdt-0.6b-v3). Consulta las licencias del motor en `resources/app/.local/transcribe/licenses/`.
