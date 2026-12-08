// Menu hamburger untuk layar kecil
const burger = document.getElementById("burger");
const menu = document.getElementById("menu");

if (burger && menu) {
  burger.addEventListener("click", function () {
    const buka = menu.classList.toggle("buka");
    burger.setAttribute("aria-expanded", buka ? "true" : "false");
    burger.setAttribute("aria-label", buka ? "Tutup menu" : "Buka menu");
  });
  // Tutup menu setelah salah satu tautan diklik
  menu.addEventListener("click", function (e) {
    if (e.target.tagName === "A") {
      menu.classList.remove("buka");
      burger.setAttribute("aria-expanded", "false");
    }
  });
}
