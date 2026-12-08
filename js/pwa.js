// Jika dibuka sebagai aplikasi terpasang, langsung ke tampilan aplikasi
(function () {
  var mandiri = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
  var file = location.pathname.split("/").pop();
  if (mandiri && (file === "" || file === "index.html")) { location.replace("app.html"); }
})();

// Mendaftarkan service worker dan menyiapkan tombol "Pasang Aplikasi"
if ("serviceWorker" in navigator) {
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("sw.js").catch(function () {
      // Gagal didaftarkan (mis. dibuka lewat file://). Web tetap berjalan normal.
    });
  });
}

let promptPasang = null;
const tombolPasang = document.getElementById("btn-pasang");

window.addEventListener("beforeinstallprompt", function (e) {
  e.preventDefault();
  promptPasang = e;
  if (tombolPasang) tombolPasang.hidden = false;
});

if (tombolPasang) {
  tombolPasang.addEventListener("click", async function () {
    if (!promptPasang) return;
    promptPasang.prompt();
    await promptPasang.userChoice;
    promptPasang = null;
    tombolPasang.hidden = true;
  });
}

window.addEventListener("appinstalled", function () {
  if (tombolPasang) tombolPasang.hidden = true;
});
