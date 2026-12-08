// Perhitungan jadwal salat (astronomi sederhana, metode mengikuti pola Kemenag RI).
// Subuh -20 derajat, Isya -18 derajat, Ashar bayangan 1x tinggi benda, Maghrib saat matahari terbenam,
// ditambah ihtiyat (pengaman) beberapa menit. Hasil berupa perkiraan, bandingkan dengan jadwal resmi setempat.

(function (global) {
  var R = Math.PI / 180;
  function sin(d) { return Math.sin(d * R); }
  function cos(d) { return Math.cos(d * R); }
  function tan(d) { return Math.tan(d * R); }
  function asin(x) { return Math.asin(x) / R; }
  function acos(x) { return Math.acos(x) / R; }
  function atan2(y, x) { return Math.atan2(y, x) / R; }
  function acot(x) { return Math.atan(1 / x) / R; }
  function fix(a, b) { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; }

  function julian(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    var A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }

  function posisiMatahari(jd) {
    var D = jd - 2451545.0;
    var g = fix(357.529 + 0.98560028 * D, 360);
    var q = fix(280.459 + 0.98564736 * D, 360);
    var L = fix(q + 1.915 * sin(g) + 0.020 * sin(2 * g), 360);
    var e = 23.439 - 0.00000036 * D;
    var RA = fix(atan2(cos(e) * sin(L), cos(L)) / 15, 24);
    return { dekl: asin(sin(e) * sin(L)), eqt: q / 15 - RA };
  }

  var DEFAULT = { subuh: 20, isya: 18, ashar: 1, ihtiyat: { subuh: 3, dzuhur: 3, ashar: 3, maghrib: 3, isya: 2 }, terbitIhtiyat: -2 };

  // tz = selisih zona waktu dari UTC dalam jam (mis. 7 untuk WIB)
  function hitungJadwal(lat, lon, y, m, d, tz, opsi) {
    var o = opsi || DEFAULT;
    var jd = julian(y, m, d) - lon / (15 * 24);
    var tengah = 12 + tz - lon / 15 - posisiMatahari(jd + 0.5).eqt;

    function sudutWaktu(sudut, perkiraan, timur) {
      var p = posisiMatahari(jd + perkiraan / 24);
      var siang = 12 + tz - lon / 15 - p.eqt;
      var c = (-sin(sudut) - sin(p.dekl) * sin(lat)) / (cos(p.dekl) * cos(lat));
      var t = acos(Math.max(-1, Math.min(1, c))) / 15;
      return timur ? siang - t : siang + t;
    }
    function ashar(perkiraan) {
      var p = posisiMatahari(jd + perkiraan / 24);
      var siang = 12 + tz - lon / 15 - p.eqt;
      var sudut = -acot(o.ashar + tan(Math.abs(lat - p.dekl)));
      var c = (-sin(sudut) - sin(p.dekl) * sin(lat)) / (cos(p.dekl) * cos(lat));
      return siang + acos(Math.max(-1, Math.min(1, c))) / 15;
    }
    var menit = function (n) { return n / 60; };
    var subuh = sudutWaktu(o.subuh, 5, true);
    var terbit = sudutWaktu(0.833, 6, true);
    var maghrib = sudutWaktu(0.833, 18, false);
    var isya = sudutWaktu(o.isya, 19, false);
    return {
      subuh: subuh + menit(o.ihtiyat.subuh),
      terbit: terbit + menit(o.terbitIhtiyat),
      dzuhur: tengah + menit(o.ihtiyat.dzuhur),
      ashar: ashar(15) + menit(o.ihtiyat.ashar),
      maghrib: maghrib + menit(o.ihtiyat.maghrib),
      isya: isya + menit(o.ihtiyat.isya)
    };
  }

  function formatJam(jam) {
    var total = Math.round(fix(jam, 24) * 60);
    var h = Math.floor(total / 60) % 24, mnt = total % 60;
    return (h < 10 ? "0" : "") + h + ":" + (mnt < 10 ? "0" : "") + mnt;
  }

  var api = { hitungJadwal: hitungJadwal, formatJam: formatJam, DEFAULT: DEFAULT };
  global.KiblatKuJadwal = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
