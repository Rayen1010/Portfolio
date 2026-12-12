// Theme switch. Without JavaScript the site follows the system theme.
const root = document.documentElement;
const button = document.querySelector(".theme");
const systemDark = matchMedia("(prefers-color-scheme: dark)");
const isDark = () => (root.dataset.theme ? root.dataset.theme === "dark" : systemDark.matches);
const label = () => button.setAttribute("aria-label", `Switch to ${isDark() ? "light" : "dark"} theme`);

if (button) {
  button.hidden = false;
  label();
  systemDark.addEventListener("change", label);
  button.addEventListener("click", () => {
    root.dataset.theme = isDark() ? "light" : "dark";
    try { localStorage.setItem("theme", root.dataset.theme); } catch { /* storage unavailable */ }
    label();
  });
}
