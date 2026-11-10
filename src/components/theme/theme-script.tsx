export const THEME_STORAGE_KEY = "papele-theme";

/**
 * Aplica o tema salvo (ou o do sistema) antes da primeira pintura, sem "piscar".
 * Roda inline no <head>; não depende de cookie, então não torna as páginas dinâmicas.
 */
const script = `(function(){try{var k=${JSON.stringify(THEME_STORAGE_KEY)};var t=localStorage.getItem(k);var m=window.matchMedia("(prefers-color-scheme: dark)");var apply=function(){var s=localStorage.getItem(k);var d=s?s==="dark":m.matches;document.documentElement.classList.toggle("dark",d);};apply();if(!t&&m.addEventListener){m.addEventListener("change",function(){if(!localStorage.getItem(k))apply();});}}catch(e){}})();`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
