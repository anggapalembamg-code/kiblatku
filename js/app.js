// KiblatKu (tampilan aplikasi): kompas, jadwal salat, AR, kalibrasi, premium, pengaturan.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var KAABAH = { lat: 21.4225, lon: 39.8262 };
  var KOTA = [
    { n: "Jakarta", lat: -6.2088, lon: 106.8456, tz: 7 }, { n: "Bandung", lat: -6.9175, lon: 107.6191, tz: 7 },
    { n: "Semarang", lat: -6.9667, lon: 110.4167, tz: 7 }, { n: "Jepara", lat: -6.5896, lon: 110.6684, tz: 7 },
    { n: "Yogyakarta", lat: -7.7956, lon: 110.3695, tz: 7 }, { n: "Surabaya", lat: -7.2575, lon: 112.7521, tz: 7 },
    { n: "Medan", lat: 3.5952, lon: 98.6722, tz: 7 }, { n: "Palembang", lat: -2.9761, lon: 104.7754, tz: 7 },
    { n: "Denpasar", lat: -8.6705, lon: 115.2126, tz: 8 }, { n: "Makassar", lat: -5.1477, lon: 119.4327, tz: 8 },
    { n: "Jayapura", lat: -2.5337, lon: 140.7181, tz: 9 }
  ];
  var LAYAR = ["kompas", "jadwal", "ar", "premium", "pengaturan", "kalibrasi"];

  // ---------- penyimpanan (aman jika diblokir) ----------
  function simpan(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function muat(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }

  // ---------- keadaan ----------
  var lokasi = null;            // { lat, lon, nama, tz }
  var bearing = 294, dek = 0.8; // arah kiblat (utara sejati) dan deklinasi di lokasi
  var sensor = { top: null, cam: null, beta: null, gamma: null, aktif: false };
  var layarAktif = "kompas", sensorTerpasang = false, streamKamera = null, timerJadwal = null;

  // ---------- perhitungan ----------
  function hitungKiblat(lat, lon) {
    var r = Math.PI / 180, p1 = lat * r, p2 = KAABAH.lat * r, dL = (KAABAH.lon - lon) * r;
    var y = Math.sin(dL) * Math.cos(p2);
    var x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dL);
    return (Math.atan2(y, x) / r + 360) % 360;
  }
  // Arah belakang perangkat (kamera) dari sudut orientasi W3C, cocok saat ponsel dipegang tegak
  function headingKamera(a, b, g) {
    var r = Math.PI / 180; a *= r; b *= r; g *= r;
    var x = -Math.cos(a) * Math.sin(g) - Math.sin(a) * Math.sin(b) * Math.cos(g);
    var y = -Math.sin(a) * Math.sin(g) + Math.cos(a) * Math.sin(b) * Math.cos(g);
    return (Math.atan2(x, y) / r + 360) % 360;
  }
  function selisih(a) { a = ((a % 360) + 540) % 360 - 180; return a; } // ke rentang -180..180
  function fmtDek(d) { return Math.abs(d).toFixed(1).replace(".", ",") + "\u00B0 " + (d >= 0 ? "T" : "B"); }
  function tzPerangkat() { return -new Date().getTimezoneOffset() / 60; }

  // ---------- lokasi ----------
  function setLokasi(l, simpanGps) {
    lokasi = l;
    bearing = hitungKiblat(l.lat, l.lon);
    dek = hitungDeklinasi(l.lat, l.lon, tahunDesimal());
    if (simpanGps) simpan("kiblatku-gps", l);
    $("nama-lokasi").textContent = l.nama;
    $("chip-dek").textContent = "Deklinasi " + fmtDek(dek);
    gambarKompas();
    if (layarAktif === "jadwal") gambarJadwal();
  }
  function lokasiGPS(diam) {
    if (!("geolocation" in navigator)) { $("status-kompas").textContent = "Browser tidak mendukung lokasi."; return; }
    if (!diam) $("status-kompas").textContent = "Mencari lokasi Anda...";
    navigator.geolocation.getCurrentPosition(function (pos) {
      setLokasi({ lat: pos.coords.latitude, lon: pos.coords.longitude, nama: "Lokasi Anda", tz: tzPerangkat() }, true);
      $("status-kompas").textContent = "Kiblat " + Math.round(bearing) + "\u00B0 dari utara sejati. Deklinasi " + fmtDek(dek) +
        " (WMM2025) dipakai untuk mengoreksi sensor.";
    }, function () {
      if (!diam) $("status-kompas").textContent = "Lokasi tidak terbaca. Izinkan akses lokasi, atau pilih kota di Pengaturan.";
    }, { enableHighAccuracy: true, timeout: 10000 });
  }

  // ---------- sensor ----------
  function saatSensor(e) {
    if (typeof e.beta === "number") sensor.beta = e.beta;
    if (typeof e.gamma === "number") sensor.gamma = e.gamma;
    var top = null, cam = null;
    if (typeof e.webkitCompassHeading === "number") { top = cam = e.webkitCompassHeading; }
    else if (e.absolute && typeof e.alpha === "number") { top = (360 - e.alpha) % 360; cam = headingKamera(e.alpha, e.beta || 0, e.gamma || 0); }
    if (top === null) return;
    sensor.top = top; sensor.cam = cam;
    if (!sensor.aktif) { sensor.aktif = true; $("chip-sensor").textContent = "Sensor: aktif"; }
    gambarKompas();
    if (layarAktif === "ar") gambarAR();
    if (layarAktif === "kalibrasi") prosesKal();
  }
  async function aktifkanSensor() {
    try {
      if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
        var izin = await DeviceOrientationEvent.requestPermission();
        if (izin !== "granted") return false;
      }
      if (!sensorTerpasang) {
        window.addEventListener("deviceorientationabsolute", saatSensor, true);
        window.addEventListener("deviceorientation", saatSensor, true);
        sensorTerpasang = true;
      }
      return true;
    } catch (err) { return false; }
  }

  // ---------- kompas ----------
  var sudahTepat = false;
  function gambarKompas() {
    var hadap = sensor.aktif ? sensor.top + dek : 0;
    var sudut = (bearing - hadap + 720) % 360;
    $("jarum").setAttribute("transform", "rotate(" + sudut + " 110 110)");
    $("kabah-grup").setAttribute("transform", "rotate(" + sudut + " 110 110)");
    $("kabah").setAttribute("transform", "translate(110,17) rotate(" + (-sudut) + ")"); // ikon Ka'bah tetap tegak
    $("mata-angin").setAttribute("transform", "rotate(" + (-hadap) + " 110 110)");
    $("huruf-u").setAttribute("transform", "rotate(" + hadap + " 110 44)");              // huruf U tetap tegak
    $("derajat").textContent = Math.round(bearing) + "\u00B0";

    var teks = $("arah-teks"), tepat = false;
    if (!sensor.aktif) { teks.textContent = "Aktifkan sensor agar arah kiblat ditunjukkan."; teks.className = "arah"; }
    else {
      var d = selisih(bearing - hadap);
      tepat = Math.abs(d) < 3;
      teks.textContent = tepat ? "Menghadap kiblat" : (d < 0 ? "Putar ke kiri " : "Putar ke kanan ") + Math.round(Math.abs(d)) + "\u00B0";
      teks.className = "arah" + (tepat ? " tepat" : "");
    }
    $("cincin").setAttribute("stroke", tepat ? "#2E9E6B" : "#0F5C4D");
    $("penanda").setAttribute("fill", tepat ? "#2E9E6B" : "#0F5C4D");
    if (tepat && !sudahTepat && navigator.vibrate) navigator.vibrate(60);
    sudahTepat = tepat;
  }
  $("btn-mulai").addEventListener("click", async function () {
    var ok = await aktifkanSensor();
    $("chip-sensor").textContent = ok ? "Sensor: menunggu data" : "Sensor: ditolak";
    var s = muat("kiblatku-set");
    if (s && s.kota) { $("status-kompas").textContent = "Memakai kota pilihan Anda (" + s.kota + ")."; } else { lokasiGPS(false); }
  });

  // ---------- jadwal ----------
  function gambarJadwal() {
    var l = lokasi || { lat: KOTA[0].lat, lon: KOTA[0].lon, nama: "Jakarta (contoh)", tz: 7 };
    var sekarang = Date.now(), lokal = new Date(sekarang + l.tz * 3600000);
    var y = lokal.getUTCFullYear(), m = lokal.getUTCMonth() + 1, d = lokal.getUTCDate();
    var jamSkrg = lokal.getUTCHours() + lokal.getUTCMinutes() / 60 + lokal.getUTCSeconds() / 3600;
    var J = KiblatKuJadwal.hitungJadwal(l.lat, l.lon, y, m, d, l.tz);
    var baris = [["Subuh", J.subuh], ["Terbit", J.terbit], ["Dzuhur", J.dzuhur], ["Ashar", J.ashar], ["Maghrib", J.maghrib], ["Isya", J.isya]];
    var sholat = baris.filter(function (b) { return b[0] !== "Terbit"; });
    var nx = null, sisa;
    for (var i = 0; i < sholat.length; i++) { if (sholat[i][1] > jamSkrg) { nx = sholat[i]; sisa = nx[1] - jamSkrg; break; } }
    if (!nx) {
      var besok = new Date(Date.UTC(y, m - 1, d + 1));
      var JB = KiblatKuJadwal.hitungJadwal(l.lat, l.lon, besok.getUTCFullYear(), besok.getUTCMonth() + 1, besok.getUTCDate(), l.tz);
      nx = ["Subuh", JB.subuh]; sisa = 24 - jamSkrg + JB.subuh;
    }
    var mnt = Math.max(0, Math.round(sisa * 60));
    $("nx-nama").textContent = nx[0] + " " + KiblatKuJadwal.formatJam(nx[1]);
    $("nx-sisa").textContent = "dalam " + (mnt >= 60 ? Math.floor(mnt / 60) + " jam " : "") + (mnt % 60) + " menit";
    $("tgl-jadwal").textContent = l.nama;
    $("daftar-jadwal").innerHTML = baris.map(function (b) {
      return '<li' + (b[0] === nx[0] ? ' class="on"' : '') + '><span>' + b[0] + '</span><b>' + KiblatKuJadwal.formatJam(b[1]) + '</b></li>';
    }).join("");
    $("cat-jadwal").textContent = "Perkiraan hitungan (Subuh 20\u00B0, Isya 18\u00B0, ihtiyat beberapa menit). Dibandingkan dengan jadwal Kemenag Jakarta selisihnya sekitar 1 menit; kota lain belum dibandingkan. Pengingat otomatis belum tersedia di versi web.";
  }

  // ---------- AR ----------
  var arJalan = false;
  function gambarAR() {
    if (!arJalan) return;
    var tegak = sensor.beta !== null && sensor.beta > 50 && sensor.beta < 130;
    if (!sensor.aktif) { $("ar-teks").textContent = "Sensor belum aktif"; $("ar-ket").textContent = "Izinkan sensor, lalu gerakkan ponsel sedikit."; return; }
    if (!tegak) { $("ar-teks").textContent = "Pegang ponsel tegak"; $("ar-ket").textContent = "Arahkan bagian belakang ponsel ke depan, bukan ke bawah."; return; }
    var delta = selisih(bearing - (sensor.cam + dek));
    $("panah-ar").style.transform = "translate(-50%,-50%) rotate(" + Math.max(-90, Math.min(90, delta)) + "deg)";
    if (Math.abs(delta) < 4) { $("ar-teks").textContent = "Menghadap kiblat"; $("ar-ket").textContent = "Arah sudah tepat."; }
    else { $("ar-teks").textContent = (delta < 0 ? "Putar ke kiri " : "Putar ke kanan ") + Math.round(Math.abs(delta)) + "\u00B0"; $("ar-ket").textContent = "Putar perlahan sampai panah lurus ke depan."; }
  }
  function hentikanKamera() {
    if (streamKamera) { streamKamera.getTracks().forEach(function (t) { t.stop(); }); streamKamera = null; }
    $("video-ar").srcObject = null;
  }
  function pesanKamera(nama) {
    if (nama === "NotAllowedError" || nama === "SecurityError") return "Izin kamera ditolak. Ketuk ikon gembok di kolom alamat, izinkan Kamera, lalu coba lagi. Cek juga izin Kamera untuk browser di pengaturan ponsel.";
    if (nama === "NotFoundError") return "Kamera tidak ditemukan di perangkat ini.";
    if (nama === "NotReadableError") return "Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu lalu coba lagi.";
    return "Kamera tidak bisa dibuka di browser ini. Coba Chrome.";
  }
  async function bukaKamera() {
    $("ar-diag").hidden = true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      $("ar-diag").hidden = false; $("ar-diag").textContent = "Browser ini tidak mendukung kamera web. Panah arah tetap berfungsi tanpa kamera."; return;
    }
    var s = null;
    try { s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false }); }
    catch (e1) {
      if (e1 && (e1.name === "NotAllowedError" || e1.name === "SecurityError")) { tampilGalatKamera(e1); return; }
      try { s = await navigator.mediaDevices.getUserMedia({ video: true, audio: false }); } catch (e2) { tampilGalatKamera(e2); return; }
    }
    streamKamera = s; $("video-ar").srcObject = s;
    try { await $("video-ar").play(); } catch (e3) {}
  }
  function tampilGalatKamera(err) {
    $("ar-diag").hidden = false;
    $("ar-diag").textContent = pesanKamera(err && err.name) + " (kode: " + (err && err.name ? err.name : "tidak diketahui") + "). Panah arah tetap berfungsi tanpa kamera.";
  }
  $("btn-ar").addEventListener("click", async function () {
    if (arJalan) { arJalan = false; hentikanKamera(); $("btn-ar").textContent = "Mulai AR"; $("ar-teks").textContent = "Arahkan kamera"; $("ar-ket").textContent = "Tekan tombol untuk memulai. Kamera bersifat opsional."; $("ar-diag").hidden = true; return; }
    arJalan = true; $("btn-ar").textContent = "Hentikan";
    await aktifkanSensor();
    gambarAR();
    await bukaKamera();
    gambarAR();
  });

  // ---------- kalibrasi ----------
  var kal = new KiblatKuKalibrasi.Kalibrasi(), kalAktif = false;
  function prosesKal() {
    if (!kalAktif || sensor.beta === null) return;
    kal.proses({ t: performance.now(), heading: sensor.top, beta: sensor.beta, gamma: sensor.gamma || 0 });
    tampilKal();
    if (kal.tahap === 3) kalAktif = false;
  }
  function tampilKal() {
    ["l1", "l2", "l3"].forEach(function (id, i) {
      var li = $(id);
      if (kal.tahap === i + 1) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
      li.classList.toggle("selesai", kal.tahap > i + 1 || kal.tahap === 3);
    });
    $("bar").value = Math.round(kal.progres() * 100);
    var p = $("pesan-kal");
    if (kal.tahap === 1) p.textContent = "Gerakkan ponsel membentuk angka 8 di udara, perlahan, sekitar tiga kali.";
    else if (kal.tahap === 2) {
      p.textContent = !kal.datar ? "Letakkan ponsel datar, layar menghadap atas." :
        (kal.simpangan === null || !isFinite(kal.simpangan) ? "Tahan datar dan diam..." : "Tahan datar. Kestabilan arah: \u00B1" + kal.simpangan.toFixed(1).replace(".", ",") + "\u00B0");
    } else if (kal.tahap === 3) {
      var k = kal.hasil.kode, h = $("hasil-kal");
      h.hidden = false; h.className = "hasil " + k;
      h.textContent = "Kualitas sensor: " + kal.hasil.teks + ". " + ({ baik: "Kompas siap dipakai.", cukup: "Jauhkan dari logam lalu ulangi untuk hasil lebih baik.", kurang: "Jauhkan dari logam dan magnet, lalu ulangi." })[k];
      p.textContent = "Selesai."; $("btn-kal").textContent = "Ulangi kalibrasi";
    }
  }
  $("btn-kal").addEventListener("click", async function () {
    var ok = await aktifkanSensor();
    if (!ok) { $("pesan-kal").textContent = "Izin sensor ditolak. Izinkan akses sensor gerak dan arah."; return; }
    $("hasil-kal").hidden = true; kal.mulai(); kalAktif = true; $("btn-kal").textContent = "Mulai ulang"; tampilKal();
    setTimeout(function () {
      if (kalAktif && sensor.beta === null) { kalAktif = false; kal.reset(); $("bar").value = 0; $("btn-kal").textContent = "Coba lagi";
        $("pesan-kal").textContent = "Sensor tidak terbaca. Buka dari ponsel lewat HTTPS dan izinkan sensor."; }
    }, 3000);
  });
  var gt = $("gerak-titik");
  if (gt && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) gt.parentNode.removeChild(gt);

  // ---------- premium ----------
  $("btn-coba").addEventListener("click", function () {
    $("ket-premium").textContent = "Pembayaran belum tersedia pada prototipe ini. Tombol ini hanya contoh alurnya.";
  });

  // ---------- pengaturan ----------
  var sel = $("pilih-kota");
  KOTA.forEach(function (k) { var o = document.createElement("option"); o.value = k.n; o.textContent = k.n; sel.appendChild(o); });
  sel.addEventListener("change", function () {
    if (sel.value === "gps") { simpan("kiblatku-set", { kota: null }); var g = muat("kiblatku-gps"); if (g) setLokasi(g, false); else lokasiGPS(true); }
    else { var k = KOTA.filter(function (x) { return x.n === sel.value; })[0]; simpan("kiblatku-set", { kota: k.n }); setLokasi({ lat: k.lat, lon: k.lon, nama: k.n, tz: k.tz }, false); }
  });
  function statusOffline() {
    var el = $("st-offline");
    if (!("serviceWorker" in navigator)) { el.textContent = "Tidak didukung"; return; }
    navigator.serviceWorker.getRegistration().then(function (r) { el.textContent = r && r.active ? "Aktif" : "Belum aktif"; }).catch(function () { el.textContent = "Belum aktif"; });
  }

  // ---------- navigasi ----------
  function tampilkan(nama) {
    if (LAYAR.indexOf(nama) < 0) nama = "kompas";
    if (layarAktif === "kalibrasi" && nama !== "kalibrasi") kalAktif = false;
    if (layarAktif === "ar" && nama !== "ar") { arJalan = false; hentikanKamera(); $("btn-ar").textContent = "Mulai AR"; }
    layarAktif = nama;
    LAYAR.forEach(function (n) { $("layar-" + n).hidden = n !== nama; });
    var tab = nama === "kalibrasi" ? "kompas" : nama;
    document.querySelectorAll(".tabbar a").forEach(function (a) {
      if (a.getAttribute("data-tab") === tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    clearInterval(timerJadwal);
    if (nama === "jadwal") { gambarJadwal(); timerJadwal = setInterval(gambarJadwal, 30000); }
    if (nama === "pengaturan") statusOffline();
  }
  window.addEventListener("hashchange", function () { tampilkan(location.hash.replace("#", "")); });

  // ---------- mulai ----------
  if (/netlify\.app$/.test(location.hostname)) document.documentElement.classList.add("ada-badge");
  var s = muat("kiblatku-set"), g = muat("kiblatku-gps");
  if (s && s.kota) {
    var k = KOTA.filter(function (x) { return x.n === s.kota; })[0];
    if (k) { sel.value = k.n; setLokasi({ lat: k.lat, lon: k.lon, nama: k.n, tz: k.tz }, false); }
  } else if (g) {
    g.nama = "Lokasi terakhir"; setLokasi(g, false);
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: "geolocation" }).then(function (p) { if (p.state === "granted") lokasiGPS(true); }).catch(function () {});
    }
  } else { setLokasi({ lat: KOTA[0].lat, lon: KOTA[0].lon, nama: "Jakarta (contoh)", tz: 7 }, false); }
  if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission !== "function") aktifkanSensor();
  tampilkan(location.hash.replace("#", ""));
})();
