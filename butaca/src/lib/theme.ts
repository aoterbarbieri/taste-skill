// Se ejecuta antes del primer pintado para aplicar el tema guardado sin parpadeo
export const THEME_KEY = "butaca-theme";
export const themeScript = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t;}catch(e){}})();`;
