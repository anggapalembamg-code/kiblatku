// Deklinasi magnetik memakai World Magnetic Model 2025 (WMM2025, berlaku 2025-2030)
// Model: NOAA NCEI & British Geological Survey (domain publik).
// Koefisien disalin dari paket "magvar" (MIT), diverifikasi dengan nilai uji resmi WMM2025.
// Hasil: derajat, positif = utara magnetik bergeser ke timur dari utara sejati.

(function (global) {
  var EPOCH = 2025.0;
  var A_REF = 6371.2;                 // radius acuan (km)
  var A_WGS = 6378.137;               // setengah sumbu panjang WGS84 (km)
  var F_WGS = 1 / 298.257223563;
  var E2 = F_WGS * (2 - F_WGS);

  // Baris n = 0..12, tiap baris berisi m = 0..n
  var G = [[0],[-29351.8,-1410.8],[-2556.6,2951.1,1649.3],[1361.0,-2404.1,1243.8,453.6],
    [895.0,799.5,55.7,-281.1,12.1],[-233.2,368.9,187.2,-138.7,-142.0,20.9],
    [64.4,63.8,76.9,-115.7,-40.9,14.9,-60.7],[79.5,-77.0,-8.8,59.3,15.8,2.5,-11.1,14.2],
    [23.2,10.8,-17.5,2.0,-21.7,16.9,15.0,-16.8,0.9],[4.6,7.8,3.0,-0.2,-2.5,-13.1,2.4,8.6,-8.7,-12.9],
    [-1.3,-6.4,0.2,2.0,-1.0,-0.6,-0.9,1.5,0.9,-2.7,-3.9],
    [2.9,-1.5,-2.5,2.4,-0.6,-0.1,-0.6,-0.1,1.1,-1.0,-0.2,2.6],
    [-2.0,-0.2,0.3,1.2,-1.3,0.6,0.6,0.5,-0.1,-0.4,-0.2,-1.3,-0.7]];
  var H = [[0],[0,4545.4],[0,-3133.6,-815.1],[0,-56.6,237.5,-549.5],[0,278.6,-133.9,212.0,-375.6],
    [0,45.4,220.2,-122.9,43.0,106.1],[0,-18.4,16.8,48.8,-59.8,10.9,72.7],
    [0,-48.9,-14.4,-1.0,23.4,-7.4,-25.1,-2.3],[0,7.1,-12.6,11.4,-9.7,12.7,0.7,-5.2,3.9],
    [0,-24.8,12.2,8.3,-3.3,-5.2,7.2,-0.6,0.8,10.0],[0,3.3,0.0,2.4,5.3,-9.1,0.4,-4.2,-3.8,0.9,-9.1],
    [0,0,2.9,-0.6,0.2,0.5,-0.3,-1.2,-1.7,-2.9,-1.8,-2.3],
    [0,-1.3,0.7,1.0,-1.4,0.0,0.6,-0.1,0.8,0.1,-1.0,0.1,0.2]];
  var GT = [[0],[12.0,9.7],[-11.6,-5.2,-8.0],[-1.3,-4.2,0.4,-15.6],[-1.6,-2.4,-6.0,5.6,-7.0],
    [0.6,1.4,0.0,0.6,2.2,0.9],[-0.2,-0.4,0.9,1.2,-0.9,0.3,0.9],[0,-0.1,-0.1,0.5,-0.1,-0.8,-0.8,0.8],
    [-0.1,0.2,0.0,0.5,-0.1,0.3,0.2,0,0.2],[0,-0.1,0.1,0.3,-0.3,0,0.3,-0.1,0.1,-0.1],
    [0.1,0.0,0.1,0.1,0,-0.3,0,-0.1,-0.1,0,0],[0,0,0,0,0,-0.1,0,0,-0.1,-0.1,-0.1,-0.1],
    [0,0,0,0,0,0,0.1,0,0,0,-0.1,0,-0.1]];
  var HT = [[0],[0,-21.5],[0,-27.7,-12.1],[0,4.0,-0.3,-4.1],[0,-1.1,4.1,1.6,-4.4],
    [0,-0.5,2.2,0.4,1.7,1.9],[0,0.3,-1.6,-0.4,0.9,0.7,0.9],[0,0.6,0.5,-0.8,0.0,-1.0,0.6,-0.2],
    [0,-0.2,0.5,-0.4,0.4,-0.5,-0.6,0.3,0.2],[0,-0.3,0.3,-0.3,0.3,0.2,-0.1,-0.2,0.4,0.1],
    [0,0,0,-0.2,0.1,-0.1,0.1,0.0,-0.1,0.2,0],[0,0,0.1,0,0.1,0,0,0.1,0,0,0,0],
    [0,0,0,-0.1,0.1,0,0,0,0,0,0,0,-0.1]];

  function rad(d) { return d * Math.PI / 180; }
  function deg(r) { return r * 180 / Math.PI; }
  function koef(tabel, n, m) { return tabel[n][m] || 0; }

  // lat, lon: derajat (WGS84). tahun: tahun desimal, mis. 2026.93. alt: km di atas permukaan laut.
  function hitungDeklinasi(lat, lon, tahun, alt) {
    alt = alt || 0;
    var phi = rad(lat), lam = rad(lon), dt = tahun - EPOCH;

    // Koordinat geodetik -> geosentrik
    var sp = Math.sin(phi), cp = Math.cos(phi);
    var Rc = A_WGS / Math.sqrt(1 - E2 * sp * sp);
    var p = (Rc + alt) * cp;
    var z = (Rc * (1 - E2) + alt) * sp;
    var r = Math.sqrt(p * p + z * z);
    var phiG = Math.asin(z / r);

    var theta = Math.PI / 2 - phiG;           // kolatitud geosentrik
    var c = Math.cos(theta);
    var s = Math.max(Math.sin(theta), 1e-10); // hindari pembagian nol di kutub

    // Fungsi Legendre Schmidt semi-normalisasi dan turunannya terhadap theta
    var N = 12, S = [], dS = [], n, m;
    for (n = 0; n <= N; n++) { S.push(new Array(N + 1).fill(0)); dS.push(new Array(N + 1).fill(0)); }
    S[0][0] = 1;
    for (n = 1; n <= N; n++) {
      for (m = 0; m <= n; m++) {
        if (n === m) {
          var k = n === 1 ? 1 : Math.sqrt((2 * n - 1) / (2 * n));
          S[n][n] = k * s * S[n - 1][n - 1];
          dS[n][n] = k * (c * S[n - 1][n - 1] + s * dS[n - 1][n - 1]);
        } else if (m === n - 1) {
          var q = Math.sqrt(2 * n - 1);
          S[n][m] = q * c * S[n - 1][m];
          dS[n][m] = q * (c * dS[n - 1][m] - s * S[n - 1][m]);
        } else {
          var w = Math.sqrt(n * n - m * m);
          var u = Math.sqrt((n - 1 + m) * (n - 1 - m));
          S[n][m] = ((2 * n - 1) * c * S[n - 1][m] - u * S[n - 2][m]) / w;
          dS[n][m] = ((2 * n - 1) * (c * dS[n - 1][m] - s * S[n - 1][m]) - u * dS[n - 2][m]) / w;
        }
      }
    }

    // Medan magnet pada koordinat bola
    var Br = 0, Bt = 0, Bp = 0;
    for (n = 1; n <= N; n++) {
      var ar = Math.pow(A_REF / r, n + 2);
      for (m = 0; m <= n; m++) {
        var g = koef(G, n, m) + dt * koef(GT, n, m);
        var h = koef(H, n, m) + dt * koef(HT, n, m);
        var cm = Math.cos(m * lam), sm = Math.sin(m * lam);
        var gh = g * cm + h * sm;
        Br += ar * (n + 1) * gh * S[n][m];
        Bt -= ar * gh * dS[n][m];
        Bp += ar * m * (g * sm - h * cm) * S[n][m];
      }
    }
    Bp = Bp / s;

    // Putar ke kerangka geodetik
    var psi = phi - phiG;
    var X = -Bt * Math.cos(psi) - Br * Math.sin(psi); // utara
    var Y = Bp;                                        // timur
    return deg(Math.atan2(Y, X));
  }

  function tahunDesimal(tanggal) {
    var d = tanggal || new Date();
    var awal = Date.UTC(d.getUTCFullYear(), 0, 1);
    var akhir = Date.UTC(d.getUTCFullYear() + 1, 0, 1);
    return d.getUTCFullYear() + (d.getTime() - awal) / (akhir - awal);
  }

  global.hitungDeklinasi = hitungDeklinasi;
  global.tahunDesimal = tahunDesimal;
  if (typeof module !== "undefined") module.exports = { hitungDeklinasi: hitungDeklinasi, tahunDesimal: tahunDesimal };
})(typeof window !== "undefined" ? window : globalThis);
