# 🍱 Bento Startpage

Panel personal de productividad con diseño **Bento Grid**. Reúne en una sola vista un reloj, herramientas para organizar tareas y notas, búsqueda web y utilidades para el día a día. Funciona directamente en el navegador, sin cuentas, servidor ni dependencias externas.

## ✨ Qué incluye

### Reloj y tiempo

- **Reloj y fecha:** muestra la hora con segundos y la fecha en español. Puedes alternar entre formato de 12 y 24 horas, elegir la hora local o GMT y activar una campanada cada hora.
- **Temporizador:** incluye duraciones rápidas de 1, 5, 10, 15, 25, 45 y 60 minutos, además de una duración personalizada. Permite iniciar, pausar y reiniciar; el anillo indica el tiempo restante y suena una alarma al terminar. El estado se conserva si recargas o dejas la pestaña en segundo plano.
- **Progreso del día:** visualiza cuánto ha transcurrido del día y cuánto queda. Puedes configurar el horario de sueño y decidir si se excluye del tiempo restante.
- **Progreso del año:** muestra el avance del año y el de cada mes, agrupado por trimestre.

### Organización personal

- **Notas rápidas:** escribe texto con autoguardado, copia las notas o bórralas. Al borrarlas puedes deshacer la acción desde el aviso.
- **Lista de tareas:** añade tareas, márcalas como completadas, filtra todas, pendientes o completadas y elimina las tareas finalizadas. El contador muestra cuántas están completas.

### Búsqueda y utilidades

- **Búsqueda web:** busca en Google, YouTube, GitHub, Wikipedia o Stack Overflow. Puedes elegir un buscador, añadir buscadores propios mediante una URL con `%s` como marcador de la consulta y volver a ejecutar búsquedas recientes.
- **Herramientas de texto:** convierte el texto a mayúsculas, minúsculas, formato de título, `snake_case` o texto plano; también permite codificarlo en Base64 y limpiar espacios. El resultado se puede copiar.
- **Notas de audio:** graba audio con el micrófono del dispositivo y permite reproducir las grabaciones durante la sesión actual o borrar la lista. El navegador solicitará permiso para usar el micrófono.
- **Calculadora:** resuelve operaciones básicas con paréntesis y potencias.

## 💾 Datos y privacidad

Las preferencias, notas de texto, tareas, buscadores y búsquedas recientes se guardan en el almacenamiento local del navegador (`localStorage`); no se envían a un servidor. Las grabaciones de audio se mantienen disponibles solo durante la sesión actual del navegador; al recargar, se conserva la información de la lista, pero no el archivo de audio grabado.

## 🚀 Uso local

Abre `index.html` directamente en un navegador. También puedes iniciar un servidor local desde la carpeta del proyecto:

```bash
python3 -m http.server 8080
```

Después visita `http://localhost:8080`.

## 📁 Archivos principales

```
├── index.html   # Contenido y estructura del panel
├── styles.css   # Diseño adaptable y estilos visuales
└── script.js    # Reloj, temporizador y lógica de las herramientas
```
