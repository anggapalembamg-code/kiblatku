// ===== Kompas Kiblat KiblatKu =====
// Koordinat Ka'bah
const KAABAH = { lat: 21.4225, lon: 39.8262 };

const jarum = document.getElementById("jarum");
const mataAngin = document.getElementById("mata-angin");
const teksDerajat = document.getElementById("derajat");
const status = document.getElementById("status");
const tombol = document.getElementById("btn-lokasi");

let bearing = 295;       // arah kiblat dari utara SEJATI (contoh awal: Jakarta)
let heading = 0;         // arah hadap ponsel dari sensor (utara MAGNETIK)
let deklinasi = 0;       // selisih utara magnetik dan utara sejati (derajat, timur positif)
let sensorAktif = false; // true setelah sensor kompas benar-benar mengirim data

// Sudut kiblat dari titik (lat, lon) ke Ka'bah, diukur dari utara sejati searah jarum jam
function hitungKiblat(lat, lon) {
  const rad = (d) => (d * Math.PI) / 180;
  const deg = (r) => (r * 180) / Math.PI;
  const p1 = rad(lat);
  const p2 = rad(KAABAH.lat);
  const dL = rad(KAABAH.lon - lon);
  const y = Math.sin(dL) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dL);
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

function gambar() {
  // Koreksi deklinasi: sensor menunjuk utara magnetik, kiblat dihitung dari utara sejati.
  // Arah hadap sejati = arah sensor + deklinasi. Tanpa sensor (mis. laptop), tidak ada koreksi.
  const hadapSejati = sensorAktif ? heading + deklinasi : 0;
  const sudutJarum = (bearing - hadapSejati + 720) % 360;
  jarum.setAttribute("transform", "rotate(" + sudutJarum + " 110 110)");
  mataAngin.setAttribute("transform", "rotate(" + -hadapSejati + " 110 110)");
  teksDerajat.textContent = Math.round(bearing) + "\u00B0";
}

function bacaSensor(e) {
  let nilai = null;
  if (typeof e.webkitCompassHeading === "number") {
    nilai = e.webkitCompassHeading;          // iPhone
  } else if (e.absolute && typeof e.alpha === "number") {
    nilai = (360 - e.alpha) % 360;           // Android
  }
  if (nilai !== null) {
    heading = nilai;
    sensorAktif = true;
    gambar();
  }
}

async function aktifkanSensor() {
  try {
    if (typeof DeviceOrientationEvent !== "undefined" &&
        typeof DeviceOrientationEvent.requestPermission === "function") {
      const izin = await DeviceOrientationEvent.requestPermission();
      if (izin !== "granted") return false;
    }
    window.addEventListener("deviceorientationabsolute", bacaSensor, true);
    window.addEventListener("deviceorientation", bacaSensor, true);
    return true;
  } catch (err) {
    return false;
  }
}

function teksDeklinasi(d) {
  const arah = d >= 0 ? "timur" : "barat";
  return Math.abs(d).toFixed(1).replace(".", ",") + "\u00B0 " + arah;
}

tombol.addEventListener("click", async () => {
  if (!("geolocation" in navigator)) {
    status.textContent = "Browser tidak mendukung lokasi.";
    return;
  }
  status.textContent = "Mencari lokasi Anda...";
  await aktifkanSensor();

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      bearing = hitungKiblat(lat, lon);
      deklinasi = hitungDeklinasi(lat, lon, tahunDesimal());
      gambar();
      status.textContent =
        "Kiblat: " + Math.round(bearing) + "\u00B0 dari utara sejati. " +
        "Deklinasi magnetik di lokasi Anda: " + teksDeklinasi(deklinasi) +
        " (WMM2025), dipakai untuk mengoreksi sensor. Akurasi sensor bergantung perangkat.";
    },
    () => {
      status.textContent =
        "Lokasi tidak bisa dibaca. Izinkan akses lokasi, dan buka lewat Live Server atau HTTPS.";
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
});

gambar();
