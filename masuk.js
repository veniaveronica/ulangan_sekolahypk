/* ============================================================
   masuk.js  –  Logika halaman Masuk Ulangan
   Membaca data dari Firebase Realtime Database secara real-time.
   Data diisi guru melalui Pengaturan Ulangan.html
   ============================================================ */

/* Cache data ulangan dari Firebase (diupdate real-time) */
var daftarUlangan = [];

function $(id) { return document.getElementById(id); }

/**
 * Ubah data mentah Firebase menjadi array objek ulangan
 * format key: "KELAS|MAPEL"
 * format output: { n: nama, t: token, u: url, aktif: boolean }
 */
function parseDaftar(raw) {
  var u = [];
  raw = raw || {};
  Object.keys(raw).forEach(function (key) {
    var d = raw[key];
    if (d && d.t) {
      var parts = key.split('|');
      var k = parts[0] || '';
      var m = parts.slice(1).join('|') || key;
      u.push({
        n:     k ? (m + ' (Kelas ' + k + ')') : m,
        t:     d.t,
        u:     d.u || '',
        aktif: d.aktif === '1'
      });
    }
  });
  return u;
}

/* ── Dengarkan perubahan data di Firebase secara real-time ─────────────── */
db.ref('ulangan').on('value', function (snapshot) {
  daftarUlangan = parseDaftar(snapshot.val());

  /* Update peringatan jika data kosong */
  var noticeBox = $('notice-box');
  if (!daftarUlangan.length) {
    noticeBox.innerHTML =
      '<p class="notice">&#9888; Belum ada ujian dikonfigurasi. ' +
      'Minta guru membuka <strong>Pengaturan Ulangan.html</strong> ' +
      'dan mengisi token serta link Google Form.</p>';
  } else {
    noticeBox.innerHTML = '';
  }
}, function (error) {
  /* Jika gagal konek ke Firebase */
  $('notice-box').innerHTML =
    '<p class="notice">&#9888; Gagal terhubung ke database. ' +
    'Periksa koneksi internet kamu.</p>';
  console.error('Firebase error:', error);
});

/* ── Auto-clear input token jika diam selama 60 detik ──────────────────── */
var idleTokenTimer = null;
var IDLE_CLEAR_MS  = 60000;

function resetIdleTokenTimer() {
  clearTimeout(idleTokenTimer);
  if (!$('token').value) return;
  idleTokenTimer = setTimeout(function () {
    $('token').value    = '';
    $('err').textContent = '';
  }, IDLE_CLEAR_MS);
}

$('token').addEventListener('input', resetIdleTokenTimer);

/* ── Handler form submit siswa ─────────────────────────────────────────── */
$('f').addEventListener('submit', function (e) {
  e.preventDefault();
  clearTimeout(idleTokenTimer);

  var v = $('token').value.trim().toUpperCase();

  /* Cari token di daftar yang sudah di-cache dari Firebase */
  var u = daftarUlangan.filter(function (x) {
    return x.t.toUpperCase() === v;
  })[0];

  if (!u) {
    $('err').textContent = 'Token salah. Periksa lagi atau tanya gurumu.';
    $('token').value     = '';
    return;
  }
  if (!u.aktif) {
    $('err').textContent = 'Ujian ' + u.n + ' belum dibuka atau sudah ditutup.';
    $('token').value     = '';
    return;
  }
  if (!u.u) {
    $('err').textContent = 'Link Google Form untuk ' + u.n + ' belum diisi guru.';
    $('token').value     = '';
    return;
  }

  $('err').textContent  = '';
  $('nama').textContent = u.n;
  $('tautan').href      = u.u;
  $('tautan').target    = '_self';
  $('login').hidden     = true;
  $('siap').hidden      = false;
});

/* ── Handler buka formulir di tab/jendela yang sama ────────────────────── */
$('tautan').addEventListener('click', function (e) {
  var href = this.getAttribute('href');
  if (href && href !== '#' && !href.startsWith('javascript:')) {
    e.preventDefault();
    window.location.href = href;
  }
});

/* ── Handler tombol ganti token ─────────────────────────────────────────── */
$('ganti').addEventListener('click', function () {
  $('token').value  = '';
  $('siap').hidden  = true;
  $('login').hidden = false;
  $('token').focus();
});