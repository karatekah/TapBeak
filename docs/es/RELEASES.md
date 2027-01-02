# TapBeak 1.1.2 para Windows

[English](../RELEASES.md)

## Siete modelos de voz locales

Abre **Ajustes → Reconocimiento**. Elige el idioma, busca un modelo y pulsa **Descargar**. Cuando termine la verificación, selecciona el modelo y pulsa **Guardar**. Se usará para dictados, archivos de audio y vídeo, reuniones e instrucciones de voz.

- La v1.1.2 incorpora Parakeet Ultra y Parakeet TDT 0.6B v3. Admiten 25 idiomas, incluido el español. Ambos funcionan en el equipo con CPU o Vulkan.
- Los dos Whisper Large-v3 de la v1.1.1 siguen disponibles junto con Tiny, Base y Small. Base sigue incluido y al actualizar se conserva el modelo elegido.
- En la prueba en español, los cuatro modelos nuevos transcribieron una frase completa. Para palabras sueltas, prueba Whisper con el idioma seleccionado. Ambos Parakeet confundieron «hola» al escucharlo aislado.

[GitHub Releases](https://github.com/karatekah/TapBeak/releases/latest) · [Guía de modelos](README.md#reconocimiento) · [Instalación](README.md#inicio-rápido)

Sal de TapBeak antes de instalar manualmente. Verifica el instalador con su suma SHA-256. La suma tiene firma Ed25519. El ejecutable de Windows carece de certificado Authenticode.

<!-- release-history -->

## TapBeak 1.1.1 para Windows

[English](../RELEASES.md)

### Buscador de modelos de voz

Abre **Ajustes → Reconocimiento** para buscar, filtrar y administrar modelos locales. Whisper Large-v3 Turbo y Large-v3 están disponibles como descargas opcionales en Q5_0. Base sigue incluido y se conserva tu selección anterior.

[GitHub Releases](https://github.com/karatekah/TapBeak/releases/latest) · [Guía de modelos](README.md#reconocimiento)

## TapBeak 1.1.0 para Windows

[English](../RELEASES.md)

### Reuniones e identificación de hablantes

Pulsa **Reunión** para importar un archivo de audio o vídeo o iniciar una grabación con el micrófono. Pide permiso a los participantes antes de grabar. Usa la detección automática o fija un límite de uno a seis hablantes.

Revisa los turnos con sus marcas de tiempo, asigna nombres y corrige las intervenciones. **Añadir al borrador** conserva lo que ya habías escrito. **Descartar** elimina la reunión. Copia el borrador antes de salir.

El instalador incluye Whisper y ambos modelos de voz. El procesamiento se realiza en el equipo sin necesidad de una cuenta en la nube. Las referencias de voz solo duran una reunión. TapBeak deja la reunión fuera del historial de dictados y evita escribir en otras aplicaciones. Revisa las etiquetas y los tiempos cuando las voces se parezcan o se solapen.

### Dictado en otras aplicaciones

Con **Escritura automática** activada, pulsa **Ctrl + Mayús + Espacio** para empezar y otra vez para terminar. Mantén el cursor en el mismo campo. TapBeak ahora pega en editores de chat aunque otro proceso gestione el campo. Tras pulsar **Ctrl + V**, restaura el portapapeles salvo que hayas copiado algo más. La frase también queda en el borrador de TapBeak. Tú decides cuándo enviarla.

### Instalación

[GitHub Releases](https://github.com/karatekah/TapBeak/releases/latest) · [Guía de instalación](README.md#inicio-rápido) · [Guía de reuniones](README.md#reuniones)

Si activaste las actualizaciones automáticas en la v1.0.6 o posterior, termina tu trabajo y sal cuando la actualización esté lista. Para instalar manualmente, cierra TapBeak y verifica el SHA-256 antes de ejecutar el instalador para Windows 11 x64. La suma de comprobación lleva una firma Ed25519 independiente. El ejecutable carece de certificado Authenticode.

### Validación

Usamos dos voces sintéticas y diez intervenciones conocidas, con frases consecutivas de una misma persona y un cambio en el orden de los hablantes entre bloques. Comparamos las etiquetas con la referencia, editamos nombres y turnos, probamos la cancelación y volvimos a usar el micrófono.

## TapBeak 1.0.7 para Windows

[English](../RELEASES.md)

### Transcribe archivos de audio y vídeo sin conexión

Pulsa **Importar** y elige una grabación local. TapBeak muestra el progreso y añade texto con marcas de tiempo al terminar cada segmento. Corrige el resultado y pulsa **Añadir al borrador** o descártalo para conservar el borrador original. Puedes cancelar durante la transcripción.

TapBeak usa tu modelo, idioma, diccionario y preferencia de GPU. El texto importado queda fuera del historial de dictados, del portapapeles y de otras aplicaciones. En los vídeos se usa la primera pista de audio. Los formatos compatibles dependen de los códecs de Windows. Las marcas de tiempo son aproximadas.

### Instalación

[GitHub Releases](https://github.com/karatekah/TapBeak/releases/latest) · [Guía de instalación](README.md#inicio-rápido) · [Guía de importación](README.md#importar-audio-o-vídeo)

Si activaste las actualizaciones automáticas en la v1.0.6, termina tu trabajo y sal de TapBeak cuando la actualización esté lista. Para instalar manualmente, cierra TapBeak y verifica el SHA-256 antes de ejecutar el instalador para Windows 11 x64. El archivo SHA-256 tiene una firma Ed25519 independiente. El ejecutable no tiene certificado Authenticode.

### Validación

En una copia aislada del paquete transcribimos un WAV y un MP4, comprobamos los tiempos entre bloques, cancelamos una importación y volvimos a usar el micrófono. También probamos la GPU, la recuperación en CPU y el arranque sin conexión tras una actualización simulada.

## TapBeak 1.0.6 para Windows

[English](../RELEASES.md)

### Actualizaciones automáticas opcionales

Instala esta versión manualmente. Para recibir las siguientes, abre **Ajustes → Actualizaciones** y activa **Actualizaciones automáticas**. Esta opción comienza desactivada. TapBeak busca versiones estables en GitHub al activarla, al iniciar y cada 24 horas.

TapBeak comprueba la firma del archivo SHA-256 y verifica el instalador descargado. Termina tu dictado y copia los cambios del editor antes de salir. Si usas la bandeja, elige **Salir** para que se instale la actualización. Puedes desactivar la opción para cancelar la descarga o retirar el paquete pendiente.

### Instalación manual

[GitHub Releases](https://github.com/karatekah/TapBeak/releases/latest) · [Guía de instalación](README.md#inicio-rápido) · [Actualizaciones](README.md#actualizaciones-automáticas)

Cierra TapBeak y verifica el SHA-256 antes de ejecutar el instalador para Windows 11 x64. La firma Ed25519 es independiente del ejecutable, que no tiene certificado Authenticode. Whisper Base está incluido y el dictado funciona sin conexión.

### Validación

Ensayamos una actualización en una instalación aislada con una clave de prueba. TapBeak rechazó una firma inválida, eliminó una descarga interrumpida y esperó a que terminara la grabación. Después de actualizar, conservó los ajustes y transcribió sin acceso al servicio de actualizaciones.

## TapBeak 1.0.5 para Windows

[English](../RELEASES.md)

### Aceleración opcional por GPU

Abre **Ajustes → Reconocimiento** y activa **Aceleración por GPU**. Dicta una frase y vuelve a esa pestaña para ver qué procesador terminó el último dictado y cuánto tardó. La CPU sigue siendo la opción inicial. El instalador incluye el módulo Vulkan para controladores gráficos compatibles.

Si el proceso de GPU falla o se agota el tiempo, TapBeak vuelve a procesar el mismo audio en memoria con la CPU. Puedes seguir dictando sin cambiar el modelo, repetir la frase ni activar el historial.

### Instalación y actualización

[GitHub Releases](https://github.com/karatekah/TapBeak/releases/latest) · [Guía de instalación](README.md#inicio-rápido) · [Configuración y prueba de la GPU](README.md#aceleración-por-gpu)

Sal de TapBeak desde la bandeja antes de actualizar. Verifica el SHA-256 antes de abrir el instalador sin firma digital para Windows 11 x64. Incluye Whisper Base y funciona sin conexión y sin tarjeta gráfica dedicada.

### Validación

Probamos Whisper Base en un Ryzen 7 4700U con su Radeon integrada. En tres rondas, la mediana para una frase de 5,3 segundos fue de 6,20 s en CPU y 4,26 s en GPU. Para una grabación de 46,9 segundos fue de 66,29 s en CPU y 20,42 s en GPU. El rendimiento depende del equipo y la carga del sistema. En este equipo, la GPU usó más RAM.

La aplicación empaquetada transcribió con Vulkan y terminó el dictado en CPU al retirar el módulo de GPU. También verificamos que, tras simular un fallo del proceso, se reutiliza el mismo audio y la frase se inserta una sola vez.

## TapBeak 1.0.4 para Windows

[English](../RELEASES.md)

### Modos de escritura con IA

Elige **Mensaje breve**, **Correo** o **Formal** encima de **Grabar**. TapBeak usará tu modelo local de Ollama para redactar el próximo dictado. En **Gestionar modos…** puedes editar estos estilos o crear los tuyos. **Corrección** conserva las instrucciones que guardaste en versiones anteriores.

**Dictado directo** funciona sin Ollama y mantiene activo el diccionario personal. Si el modelo falla, TapBeak conserva la transcripción y aplica el diccionario. **Ver original** permite recuperar la última frase modificada incluso con el historial apagado. Los resultados con saltos de línea quedan en el editor para que los copies.

### Instalación y actualización

[GitHub Releases](https://github.com/karatekah/TapBeak/releases/latest) · [Guía de instalación](README.md#inicio-rápido) · [Modos de escritura](README.md#texto)

Cierra TapBeak desde la bandeja antes de actualizar. Comprueba el SHA-256 antes de abrir el instalador sin firma digital para Windows 11 x64. Incluye Whisper Base. Para los modos con IA necesitas un modelo local de Ollama por separado.

### Validación

Pasaron las 68 pruebas automáticas y las 14 comprobaciones de escritura en Windows. Probamos los controles en español e inglés, comparamos estilos con Qwen2.5 0.5B en Ollama y recuperamos el original tras simular una desconexión. La actualización aislada desde la v1.0.3 conservó las instrucciones anteriores y el modo nuevo siguió disponible al reiniciar.

## TapBeak 1.0.3 para Windows

[English](../RELEASES.md)

### Historial local opcional

El historial está desactivado por defecto. Para activarlo, abre **Historial** junto a Ajustes y pulsa **Guardar dictados nuevos**. TapBeak conserva el texto final de los últimos 100 dictados cifrado en el perfil local de Windows. El audio, los cambios manuales y las conversaciones con el asistente quedan fuera del historial.

Busca una frase y pulsa **Añadir** para recuperarla al final del borrador. Desactivar el historial detiene los nuevos guardados y conserva las entradas anteriores. Puedes eliminar una frase o confirmar **Borrar todo** para eliminar todas las entradas, incluso las que no coinciden con la búsqueda.

### Instalación y actualización

[GitHub Releases](https://github.com/karatekah/TapBeak/releases/latest) · [Guía de instalación](README.md#inicio-rápido) · [Uso del historial](README.md#historial-local)

Cierra TapBeak desde la bandeja antes de actualizar. El instalador para Windows 11 x64 incluye Whisper Base y conserva tus preferencias. Comprueba el SHA-256 antes de abrirlo. El instalador no tiene firma digital.

### Validación

Pasaron 62 pruebas automáticas, 14 comprobaciones de escritura en Windows y los recorridos de escritorio en español e inglés. Con un perfil aislado y una muestra de voz verificamos en cuatro arranques el dictado sin conexión, la activación del historial, la recuperación de una frase y el borrado persistente.

## TapBeak 1.0.2 para Windows

[English](../RELEASES.md)

### Diccionario personal

En **Ajustes → Diccionario**, añade hasta 200 equivalencias locales. Una regla puede escribir «TapBeak» cuando Whisper reconoce «tap beak». Las reglas respetan los límites de palabra y funcionan sin Ollama. **Ver original** recupera la transcripción sin cambios.

### Instalación y actualización

[GitHub Releases](https://github.com/karatekah/TapBeak/releases/latest) · [Guía de instalación](README.md#inicio-rápido)

Para actualizar desde v1.0.0 o v1.0.1, sal de TapBeak desde la bandeja y ejecuta el instalador. Las preferencias guardadas se conservan. Whisper Base está incluido para Windows 11 x64. El instalador se distribuye sin firma digital. Comprueba el SHA-256 antes de abrirlo.

El diccionario solo afecta a dictados nuevos. Las reglas se guardan en el perfil local. El audio y las transcripciones se mantienen en memoria. Restaurar una frase en TapBeak deja intacto el texto que ya recibió otra aplicación.

### Validación

Pasaron las 55 pruebas automáticas y las 14 comprobaciones de escritura en Windows. En español e inglés verificamos que el diccionario guarda los cambios, respeta el texto anterior y permite recuperar la frase original. La aplicación empaquetada conservó las preferencias y transcribió una muestra sin conexión.

## TapBeak 1.0.1 para Windows

[English](../RELEASES.md)

### Primer dictado

TapBeak sugiere el idioma de Windows para perfiles nuevos y permite elegir otro o activar la detección automática. Comprueba tu atajo, elige el micrófono y dicta una frase con el medidor de nivel. La prueba se queda en TapBeak. Puedes omitirla.

### Instalación y actualización

[GitHub Releases](https://github.com/karatekah/TapBeak/releases/latest) · [Guía de instalación](README.md#inicio-rápido)

Para actualizar desde v1.0.0, sal de TapBeak desde la bandeja y ejecuta el instalador. Las preferencias guardadas se conservan. Whisper Base está incluido para Windows 11 x64. El instalador se distribuye sin firma digital. Comprueba el SHA-256 antes de abrirlo.

### Validación

Pasaron las 51 pruebas automáticas. Probamos la guía en español e inglés. En una instalación aislada comprobamos el arranque, el dictado sin conexión y el aviso de recuperación cuando falta el motor.

## TapBeak 1.0.0 para Windows

[English](../RELEASES.md)

El primer instalador para Windows 11 x64 incluye Whisper Base, el motor de voz sin conexión y el componente de escritura de Windows. Se instala para la cuenta actual. Al terminar puedes elegir micrófono y atajo. El idioma inicial es español.

TapBeak es el nuevo nombre de SpeechToText. Esta primera versión estable incluye el tucán en la aplicación, el menú Inicio y la bandeja. Si ya tenías preferencias guardadas en SpeechToText, TapBeak las reutiliza mientras no haya un perfil propio configurado. El código se publica bajo la [licencia MIT](../../LICENSE).

### Primeros pasos

- Pulsa **Ctrl + Mayús + Espacio** para iniciar y detener el dictado en un campo compatible. Usa **Grabar** para mantener el texto en el editor.
- Selecciona **Base · Español** para cambiar de idioma, activar la detección automática o descargar Tiny o Small.
- En **Ajustes → Texto** puedes configurar la corrección y el asistente con un modelo de chat local de Ollama. El atajo **Ctrl + Mayús + Intro** viene desactivado. Revisa los resultados antes de aplicarlos.

### Archivos y limitaciones

Descarga [TapBeak-1.0.0-win-x64.exe](https://github.com/karatekah/TapBeak/releases/download/v1.0.0/TapBeak-1.0.0-win-x64.exe) junto con [TapBeak-1.0.0-win-x64.exe.sha256](https://github.com/karatekah/TapBeak/releases/download/v1.0.0/TapBeak-1.0.0-win-x64.exe.sha256). Compara los valores SHA-256 según la [guía de instalación](README.md#inicio-rápido). El instalador carece de firma digital. La suma comprueba la integridad del archivo y no acredita la identidad del editor.

TapBeak mantiene las grabaciones y los borradores en memoria. Copia el texto importante antes de salir. La aplicación omite los campos de contraseña y algunos controles de Windows no admiten escritura automática. Si falla la inserción, usa **Copiar último dictado**. Los modelos opcionales pueden interpretar mal las instrucciones. Revisa nombres y cifras.

### Validación

En Windows 11 x64 pasaron 50 pruebas automáticas y 14 comprobaciones de escritura en Windows. Probamos la interfaz en español e inglés, instalamos y desinstalamos la aplicación con el asistente y verificamos el acceso directo de Inicio y la entrada de desinstalación.

La aplicación instalada abrió y liberó un micrófono físico. Usamos una grabación de prueba en español para comprobar la transcripción sin internet con Whisper Base. También probamos traducción, resumen y redacción con Ollama y Qwen2.5 0.5B. En una prueba de resumen en español, el modelo repitió el texto completo.
