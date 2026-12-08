// Logika kalibrasi terpandu (tanpa DOM, supaya bisa diuji).
// Tahap 1: pengguna menggerakkan ponsel membentuk angka 8 -> diukur dari banyaknya perubahan kemiringan.
// Tahap 2: ponsel ditahan datar -> diukur kestabilan arah (simpangan baku melingkar, derajat).
// Catatan: halaman web tidak bisa memicu kalibrasi sistem. Gerakan angka 8 membantu sistem ponsel
// memperbaiki sensornya sendiri; halaman ini hanya mengukur seberapa stabil arah yang terbaca.

(function (global) {
  function simpanganBaku(daftar) {
    if (daftar.length < 2) return Infinity;
    var sx = 0, sy = 0, i, r;
    for (i = 0; i < daftar.length; i++) {
      r = daftar[i] * Math.PI / 180;
      sx += Math.cos(r);
      sy += Math.sin(r);
    }
    var R = Math.sqrt(sx * sx + sy * sy) / daftar.length;
    return Math.sqrt(-2 * Math.log(Math.max(R, 1e-12))) * 180 / Math.PI;
  }

  function nilaiKualitas(simpangan) {
    if (simpangan <= 0.8) return { kode: "baik", teks: "Baik" };
    if (simpangan <= 2.0) return { kode: "cukup", teks: "Cukup" };
    return { kode: "kurang", teks: "Kurang" };
  }

  function Kalibrasi(opsi) {
    opsi = opsi || {};
    this.targetGerak = opsi.targetGerak || 800;     // total perubahan kemiringan (derajat)
    this.jendelaMs = opsi.jendelaMs || 2000;        // jendela pengukuran kestabilan
    this.batasStabil = opsi.batasStabil || 2.0;     // simpangan baku maksimum (derajat)
    this.tahanMs = opsi.tahanMs || 2000;            // lama harus stabil sebelum dinyatakan selesai
    this.batasWaktuMs = opsi.batasWaktuMs || 25000; // batas waktu tahap 2
    this.reset();
  }

  Kalibrasi.prototype.reset = function () {
    this.tahap = 0;          // 0 belum mulai, 1 gerak angka 8, 2 tahan datar, 3 selesai
    this.gerak = 0;
    this.prev = null;
    this.sampel = [];
    this.mulaiStabil = null;
    this.mulaiTahap2 = null;
    this.simpangan = null;
    this.datar = true;
    this.hasil = null;
  };

  Kalibrasi.prototype.mulai = function () { this.reset(); this.tahap = 1; };

  // d = { t: milidetik, heading: derajat, beta: derajat, gamma: derajat }
  Kalibrasi.prototype.proses = function (d) {
    this.tAkhir = d.t;
    if (this.tahap === 1) {
      if (this.prev) {
        var db = Math.abs(d.beta - this.prev.beta);
        var dg = Math.abs(d.gamma - this.prev.gamma);
        if (db < 90 && dg < 90) this.gerak += db + dg;
      }
      this.prev = d;
      if (this.gerak >= this.targetGerak) {
        this.tahap = 2;
        this.sampel = [];
        this.mulaiStabil = null;
        this.mulaiTahap2 = d.t;
      }
    } else if (this.tahap === 2) {
      this.datar = Math.abs(d.beta) < 25 && Math.abs(d.gamma) < 25;
      if (!this.datar) { this.sampel = []; this.mulaiStabil = null; }
      else {
        this.sampel.push(d);
        while (this.sampel.length && d.t - this.sampel[0].t > this.jendelaMs) this.sampel.shift();
        var rentang = d.t - this.sampel[0].t;
        if (rentang >= this.jendelaMs * 0.75 && this.sampel.length >= 10) {
          this.simpangan = simpanganBaku(this.sampel.map(function (s) { return s.heading; }));
          if (this.simpangan <= this.batasStabil) {
            if (this.mulaiStabil === null) this.mulaiStabil = d.t;
            if (d.t - this.mulaiStabil >= this.tahanMs) {
              this.tahap = 3;
              this.hasil = nilaiKualitas(this.simpangan);
              return;
            }
          } else {
            this.mulaiStabil = null;
          }
        }
      }
      if (this.tahap === 2 && d.t - this.mulaiTahap2 > this.batasWaktuMs) {
        this.tahap = 3;
        this.hasil = nilaiKualitas(this.simpangan === null ? Infinity : this.simpangan);
      }
    }
  };

  // Kemajuan 0..1 untuk bilah progres
  Kalibrasi.prototype.progres = function () {
    if (this.tahap === 0) return 0;
    if (this.tahap === 1) return Math.min(1, this.gerak / this.targetGerak) * 0.6;
    if (this.tahap === 2) {
      var tahan = this.mulaiStabil === null ? 0 : (this.tAkhir - this.mulaiStabil) / this.tahanMs;
      return 0.6 + 0.4 * Math.min(1, Math.max(0, tahan));
    }
    return 1;
  };

  var api = { Kalibrasi: Kalibrasi, simpanganBaku: simpanganBaku, nilaiKualitas: nilaiKualitas };
  global.KiblatKuKalibrasi = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
