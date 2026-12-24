# 🍱 Bento Startpage

Startpage personal estilo **Bento Grid**: reloj, temporizador (Pomodoro), notas rápidas con autoguardado, enlaces favoritos y búsqueda multi-motor. 100% estática — sin backend ni dependencias.

![HTML](https://img.shields.io/badge/HTML5-E34F26?style=flat&logo=html5&logoColor=white)
![CSS](https://img.shields.io/badge/CSS3-1572B6?style=flat&logo=css3&logoColor=white)
![JS](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat&logo=javascript&logoColor=black)

## ✨ Funcionalidades

- ⏰ **Reloj + fecha** con barra de progreso del día
- ⏱️ **Temporizador** con presets, tiempo personalizado, anillo de progreso, alarma sonora y persistencia (no se desincroniza con la pestaña en segundo plano ni al recargar)
- 📝 **Notas rápidas** con autoguardado y deshacer
- 🔗 **Enlaces favoritos** editables (añadir, eliminar, reordenar)
- 🔍 **Búsqueda** con selector de motor personalizable
- 💾 Todo se guarda en `localStorage` (sin cuentas ni servidores)

## 🚀 Uso local

Abre `index.html` directamente en el navegador, o sirve la carpeta:

```bash
python3 -m http.server 8080
# → http://localhost:8080
```

## 🌐 Publicar en GitHub Pages

Este repositorio ya incluye el workflow listo en `.github/workflows/deploy.yml`.

1. Sube el repo a GitHub.
2. Ve a **Settings → Pages** y en *Build and deployment* selecciona **Source: GitHub Actions**.
3. Haz push a la rama `main` (o ejecuta el workflow manualmente desde **Actions → Deploy GitHub Pages → Run workflow**).
4. Tu sitio quedará en `https://<tu-usuario>.github.io/<repo>/`.

### Alternativa manual (rama `gh-pages`)

```bash
git checkout --orphan gh-pages
git add index.html styles.css script.js
git commit -m "Deploy"
git push origin gh-pages
```

Luego en **Settings → Pages** elige *Source: Deploy from a branch* → rama `gh-pages` / `/ (root)`.

## 📁 Estructura

```
├── index.html      # Estructura (Bento grid)
├── styles.css      # Estilos y tema oscuro
├── script.js       # Lógica de los widgets
└── .github/workflows/deploy.yml  # Despliegue automático a GitHub Pages
```

> 💡 Al ser una página estática sin rutas absolutas, funciona tanto desde la raíz como desde una subcarpeta (`/repo/`).
