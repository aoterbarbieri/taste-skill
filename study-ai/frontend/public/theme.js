// Aplica el tema guardado (o el del sistema) antes de pintar, para evitar parpadeos.
try {
  var t = localStorage.getItem("studyai-theme");
  if (t === "dark" || (!t && matchMedia("(prefers-color-scheme: dark)").matches)) document.documentElement.classList.add("dark");
} catch (e) { /* sin almacenamiento local */ }
