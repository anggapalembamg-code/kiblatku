// Tampilan kalibrasi terpandu. Logika ada di kalibrasi-logika.js
(function () {
  var logika = new KiblatKuKalibrasi.Kalibrasi();
  var el = function (id) { return document.getElementById(id); };
  var btn = el("btn-mulai"), bar = el("bar"), pesan = el("pesan"), hasilEl = el("hasil");
  var langkah = [el("l1"), el("l2"), el("l3")];
  var last = { heading: null, beta: null, gamma: null };
  var adaData = false, timerSensor = null;

  // Hormati pengguna yang mengurangi animasi
  var titik = document.getElementById("gerak-titik");
  if (titik && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    titik.parentNode.removeChild(titik);
  }

  function ambilHeading(e) {
    if (typeof e.webkitCompassHeading === "number") return e.webkitCompassHeading; // iPhone
    if (e.absolute && typeof e.alpha === "number") return (360 - e.alpha) % 360;    // Android
    return null;
  }

  function saatSensor(e) {
    if (typeof e.beta === "number") last.beta = e.beta;
    if (typeof e.gamma === "number") last.gamma = e.gamma;
    var h = ambilHeading(e);
    if (h !== null) last.heading = h;
    if (last.heading === null || last.beta === null) return;
    adaData = true;
    logika.proses({ t: performance.now(), heading: last.heading, beta: last.beta, gamma: last.gamma });
    tampil();
    if (logika.tahap === 3) berhenti();
  }

  function tampil() {
    var i;
    for (i = 0; i < 3; i++) {
      if (logika.tahap === i + 1) langkah[i].setAttribute("aria-current", "step");
      else langkah[i].removeAttribute("aria-current");
      langkah[i].classList.toggle("selesai", logika.tahap > i + 1 || logika.tahap === 3);
    }
    bar.value = Math.round(logika.progres() * 100);

    if (logika.tahap === 1) {
      pesan.textContent = "Gerakkan ponsel membentuk angka 8 di udara, perlahan, sekitar tiga kali.";
    } else if (logika.tahap === 2) {
      if (!logika.datar) {
        pesan.textContent = "Letakkan ponsel datar dengan layar menghadap ke atas.";
      } else if (logika.simpangan === null || !isFinite(logika.simpangan)) {
        pesan.textContent = "Tahan datar dan diam...";
      } else {
        pesan.textContent = "Tahan datar dan diam. Kestabilan arah: \u00B1" + logika.simpangan.toFixed(1).replace(".", ",") + "\u00B0";
      }
    } else if (logika.tahap === 3) {
      var k = logika.hasil.kode;
      hasilEl.hidden = false;
      hasilEl.className = "hasil-kal " + k;
      var teks = {
        baik: "Sensor stabil. Kompas siap dipakai.",
        cukup: "Cukup stabil. Untuk hasil lebih baik, jauhkan dari logam lalu ulangi.",
        kurang: "Arah belum stabil. Jauhkan dari logam, magnet, dan casing magnetik, lalu ulangi."
      }[k];
      hasilEl.textContent = "Kualitas sensor: " + logika.hasil.teks + ". " + teks;
      pesan.textContent = "Selesai.";
      btn.textContent = "Ulangi kalibrasi";
      btn.disabled = false;
    }
  }

  function berhenti() {
    window.removeEventListener("deviceorientationabsolute", saatSensor, true);
    window.removeEventListener("deviceorientation", saatSensor, true);
    clearTimeout(timerSensor);
  }

  btn.addEventListener("click", async function () {
    berhenti();
    last = { heading: null, beta: null, gamma: null };
    adaData = false;
    hasilEl.hidden = true;
    try {
      if (typeof DeviceOrientationEvent !== "undefined" &&
          typeof DeviceOrientationEvent.requestPermission === "function") {
        var izin = await DeviceOrientationEvent.requestPermission();
        if (izin !== "granted") {
          pesan.textContent = "Izin sensor ditolak. Izinkan akses sensor gerak dan arah di pengaturan browser.";
          return;
        }
      }
    } catch (err) {
      pesan.textContent = "Izin sensor tidak bisa diminta. Buka lewat alamat HTTPS.";
      return;
    }
    logika.mulai();
    btn.textContent = "Mulai ulang";
    tampil();
    window.addEventListener("deviceorientationabsolute", saatSensor, true);
    window.addEventListener("deviceorientation", saatSensor, true);
    timerSensor = setTimeout(function () {
      if (!adaData) {
        berhenti();
        logika.reset();
        bar.value = 0;
        btn.textContent = "Coba lagi";
        pesan.textContent = "Sensor kompas tidak terbaca. Buka halaman ini dari ponsel lewat alamat HTTPS dan izinkan akses sensor.";
      }
    }, 3000);
  });
})();
