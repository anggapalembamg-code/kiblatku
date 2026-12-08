// Formulir B2B (versi demo: belum terhubung ke server)
const form = document.getElementById("form-b2b");
const hasil = document.getElementById("hasil-form");

form.addEventListener("submit", function (e) {
  e.preventDefault();
  const nama = form.nama.value.trim();
  const instansi = form.instansi.value.trim();
  const email = form.email.value.trim();

  if (!nama || !instansi || !email) {
    hasil.textContent = "Mohon isi nama, instansi, dan email.";
    hasil.className = "hasil-form salah";
    return;
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    hasil.textContent = "Format email belum benar.";
    hasil.className = "hasil-form salah";
    return;
  }
  // Nanti: kirim ke server / layanan form di sini.
  hasil.textContent = "Terima kasih, " + nama + ". Ini tampilan demo, data belum dikirim ke mana pun.";
  hasil.className = "hasil-form benar";
  form.reset();
});
