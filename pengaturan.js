/* ============================================================
   pengaturan.js  –  Logika halaman Pengaturan Ulangan
   Data disimpan ke Firebase Realtime Database di dalam node "ulangan":
   - "KELAS|MAPEL": { t: "TOKEN", u: "URL", aktif: "1"|"0" }
   - "_mapelPerKelas": { "10": [...], "11": [...], "12": [...] }
   ============================================================ */

var kelas        = ['10', '11', '12'];
var defaultMapel = ['Sejarah', 'Bahasa Indonesia', 'PPKn', 'Seni Budaya', 'Percobaan'];

/* Data lokal (sinkron dengan Firebase) */
var data          = {};
var mapelPerKelas = {};
var kelasAktif    = kelas[0];

function $(id) { return document.getElementById(id); }

function ambil(k, m, f) {
  return (data[k + '|' + m] && data[k + '|' + m][f]) || '';
}

function buatId(k, m) {
  return k + '-' + m.replace(/[^a-zA-Z0-9]/g, '_');
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

var adaPerubahan   = false;
var perubahanLokal = {};
var perubahanMapel = false;
var isOnline       = typeof navigator !== 'undefined' ? navigator.onLine !== false : true;
var toastTimer     = null;

/** Tampilkan notifikasi toast di bagian bawah layar */
function tampilkanToast(pesan) {
  var toast = $('toast-peringatan');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast-peringatan';
    toast.className = 'toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.innerHTML =
      '<span class="toast-icon" aria-hidden="true">&#9888;</span>' +
      '<span id="toast-pesan"></span>';
    document.body.appendChild(toast);
  }

  $('toast-pesan').textContent = pesan;
  toast.classList.add('show');

  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () {
    toast.classList.remove('show');
  }, 3500);
}

function setStatus(tipe, teks) {
  var badge = $('status-badge');
  var txt   = $('status-text');
  if (!badge || !txt) return;
  badge.className = 'status-badge status-' + tipe;
  txt.textContent = teks;
}

function setKoneksi(online) {
  isOnline = online;
  var alertBox = $('offline-alert');

  if (!online) {
    if (alertBox) alertBox.hidden = false;
    setStatus('offline', 'Offline');
  } else {
    if (alertBox) alertBox.hidden = true;
    if (adaPerubahan) {
      setStatus('unsaved', 'Belum disimpan');
    } else {
      setStatus('saved', 'Tersimpan');
    }
  }
}

function updateTombolSimpan() {
  var btn = $('btn-simpan');
  if (!btn) return;
  btn.disabled = !adaPerubahan;
  btn.textContent = 'Simpan Perubahan';
}

function tandaiBerubah(key) {
  adaPerubahan = true;
  if (key) perubahanLokal[key] = true;
  updateTombolSimpan();
  if (isOnline) setStatus('unsaved', 'Belum disimpan');
}

/** Inisialisasi daftar mapel per kelas dari Firebase atau fallback default */
function inisialisasiMapel(serverMapel, serverUlangan) {
  var hasil = {};
  kelas.forEach(function (k) {
    if (serverMapel && Array.isArray(serverMapel[k])) {
      hasil[k] = serverMapel[k].slice();
    } else {
      hasil[k] = defaultMapel.slice();
      Object.keys(serverUlangan || {}).forEach(function (key) {
        var parts = key.split('|');
        if (parts[0] === k && parts[1] && hasil[k].indexOf(parts[1]) === -1) {
          hasil[k].push(parts[1]);
        }
      });
    }
  });
  return hasil;
}

/* ── Deteksi Token Kembar Lintas Kelas & Mapel ──────────────────────────── */
function isLinkGoogleFormEdit(rawUrl) {
  var str = (rawUrl || '').trim();
  if (!str) return false;
  try {
    var parsed = new URL(str);
    var host = parsed.hostname.toLowerCase();
    var path = parsed.pathname.toLowerCase();
    return host === 'docs.google.com' && path.indexOf('/forms/') !== -1 && /\/edit(\/|$)/.test(path);
  } catch (e) {
    return /docs\.google\.com\/forms\/.*\/edit(\/|\?|#|$)/i.test(str);
  }
}

function perbaruiPeringatanLink(el) {
  if (!el || el.dataset.f !== 'u') return;
  var id    = buatId(el.dataset.k, el.dataset.m);
  var errEl = $('err-u-' + id);
  var val   = el.value.trim();

  if (isLinkGoogleFormEdit(val)) {
    el.setAttribute('aria-invalid', 'true');
    if (errEl) {
      errEl.textContent = 'Peringatan: Link mode Editor (/edit) terdeteksi. Gunakan link dari tombol Kirim (/viewform atau forms.gle).';
    }
  } else {
    el.setAttribute('aria-invalid', val && !/^https:\/\//i.test(val) ? 'true' : 'false');
    if (errEl) errEl.textContent = '';
  }
}

function cekTokenKembar() {
  var petaToken = {};
  var adaKembar = false;

  kelas.forEach(function (k) {
    (mapelPerKelas[k] || []).forEach(function (m) {
      var tok = ambil(k, m, 't').trim().toUpperCase();
      if (!tok) return;
      petaToken[tok] = petaToken[tok] || [];
      petaToken[tok].push({ k: k, m: m, label: 'Kelas ' + k + ' (' + m + ')' });
    });
  });

  kelas.forEach(function (k) {
    (mapelPerKelas[k] || []).forEach(function (m) {
      var id    = buatId(k, m);
      var input = $('t-' + id);
      var errEl = $('err-t-' + id);
      if (!input || !errEl) return;

      var tok = ambil(k, m, 't').trim().toUpperCase();
      if (tok && petaToken[tok] && petaToken[tok].length > 1) {
        adaKembar = true;
        var lawan = petaToken[tok]
          .filter(function (x) { return !(x.k === k && x.m === m); })
          .map(function (x) { return x.label; });

        input.setAttribute('aria-invalid', 'true');
        errEl.textContent = 'Token kembar dengan ' + lawan.join(', ');
      } else {
        input.setAttribute('aria-invalid', 'false');
        errEl.textContent = '';
      }
    });
  });

  return adaKembar;
}

/* ── Deteksi Sinyal & Status Koneksi Internet ───────────────────────────── */
db.ref('.info/connected').on('value', function (snap) {
  setKoneksi(snap.val() === true);
});

window.addEventListener('online', function () { setKoneksi(true); });
window.addEventListener('offline', function () { setKoneksi(false); });

/** Simpan seluruh data ulangan dan daftar mapel ke dalam node "ulangan" */
function simpan() {
  if (!isOnline) {
    tampilkanToast('Koneksi internet terputus (Offline). Periksa sinyal sebelum menyimpan.');
    return;
  }

  if (cekTokenKembar()) {
    tampilkanToast('Masih ada token yang kembar. Ubah token bertanda merah sebelum menyimpan.');
    return;
  }

  var btn = $('btn-simpan');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Menyimpan...';
  }
  setStatus('saving', 'Menyimpan...');

  var payload = {};
  Object.keys(data).forEach(function (k) {
    payload[k] = data[k];
  });
  payload._mapelPerKelas = mapelPerKelas;

  db.ref('ulangan').set(payload).then(function () {
    adaPerubahan   = false;
    perubahanLokal = {};
    perubahanMapel = false;
    setStatus('saved', 'Tersimpan');
    updateTombolSimpan();
  }).catch(function (err) {
    console.error('Gagal simpan ke Firebase:', err);
    setStatus('error', 'Gagal menyimpan');
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Coba Simpan Lagi';
    }
  });
}

/* ── Bangun HTML tabel per kelas ────────────────────────────────────────── */
function bangunHTML() {
  var html = '';
  kelas.forEach(function (k) {
    var daftarMapel = mapelPerKelas[k] || [];
    html +=
      '<section class="kelas" role="tabpanel" id="p-' + k +
      '" aria-labelledby="label-kelas-aktif"' +
      (k !== kelasAktif ? ' hidden' : '') + '>' +
      '<div class="tw"><table>' +
      '<thead><tr>' +
        '<th scope="col">Mata pelajaran</th>' +
        '<th scope="col">Token</th>' +
        '<th scope="col">Link Google Form</th>' +
        '<th scope="col">Aktif</th>' +
      '</tr></thead><tbody>';

    if (!daftarMapel.length) {
      html +=
        '<tr class="empty-row"><td colspan="4">' +
        'Belum ada mata pelajaran di Kelas ' + k + '. Klik <strong>Kelola Mapel</strong> untuk menambahkan.' +
        '</td></tr>';
    } else {
      daftarMapel.forEach(function (m) {
        var id      = buatId(k, m);
        var mEsc    = escapeHtml(m);
        var isAktif = ambil(k, m, 'aktif') === '1';

        html +=
          '<tr>' +
          '<th scope="row">' + mEsc + '</th>' +
          '<td>' +
            '<input id="t-' + id + '" aria-label="Token ' + mEsc + ' kelas ' + k +
            '" data-k="' + k + '" data-m="' + mEsc + '" data-f="t"' +
            ' type="text" autocomplete="off" placeholder="Token ujian">' +
            '<span class="field-err" id="err-t-' + id + '" role="alert"></span>' +
          '</td>' +
          '<td>' +
            '<input id="u-' + id + '" aria-label="Link Google Form ' + mEsc + ' kelas ' + k +
            '" data-k="' + k + '" data-m="' + mEsc + '" data-f="u"' +
            ' type="url" autocomplete="off" placeholder="https://forms.gle/...">' +
            '<span class="field-err" id="err-u-' + id + '" role="alert"></span>' +
          '</td>' +
          '<td style="text-align:center">' +
            '<label class="switch" aria-label="Aktifkan ' + mEsc + ' kelas ' + k + '">' +
              '<input id="a-' + id + '" type="checkbox"' +
                ' data-k="' + k + '" data-m="' + mEsc + '" data-f="aktif"' +
                (isAktif ? ' checked' : '') + '>' +
              '<span class="slider"></span>' +
            '</label>' +
          '</td>' +
          '</tr>';
      });
    }

    html += '</tbody></table></div></section>';
  });
  $('grid').innerHTML = html;
}

/** Isi nilai input & pasang event listener */
function isiNilaiInput() {
  document.querySelectorAll('#grid input[type=text], #grid input[type=url]').forEach(function (el) {
    el.value = ambil(el.dataset.k, el.dataset.m, el.dataset.f);
    if (el.dataset.f === 'u') perbaruiPeringatanLink(el);

    el.addEventListener('input', function () {
      var k   = el.dataset.k;
      var m   = el.dataset.m;
      var key = k + '|' + m;
      var id  = buatId(k, m);

      data[key] = data[key] || {};
      data[key][el.dataset.f] = el.value.trim();

      if (el.dataset.f === 'u') {
        perbaruiPeringatanLink(el);
      } else if (el.dataset.f === 't') {
        cekTokenKembar();
      }

      if (data[key]['aktif'] === '1' && (!data[key]['t'] || !data[key]['u'])) {
        data[key]['aktif'] = '0';
        var cb = $('a-' + id);
        if (cb) cb.checked = false;
        tampilkanToast(m + ' (Kelas ' + k + ') dinonaktifkan otomatis karena token atau link kosong.');
      } else if (data[key]['aktif'] === '1' && isLinkGoogleFormEdit(data[key]['u'])) {
        data[key]['aktif'] = '0';
        var cbEdit = $('a-' + id);
        if (cbEdit) cbEdit.checked = false;
        tampilkanToast(m + ' (Kelas ' + k + ') dinonaktifkan otomatis karena link masih mode Editor (/edit).');
      }

      tandaiBerubah(key);
    });
  });

  document.querySelectorAll('#grid input[type=checkbox]').forEach(function (cb) {
    cb.addEventListener('change', function () {
      var k   = cb.dataset.k;
      var m   = cb.dataset.m;
      var key = k + '|' + m;
      var id  = buatId(k, m);

      if (cb.checked) {
        var tok = ambil(k, m, 't').trim();
        var url = ambil(k, m, 'u').trim();
        if (!tok || !url) {
          cb.checked = false;
          tampilkanToast('Isi token dan link Google Form dulu untuk mengaktifkan ' + m + ' (Kelas ' + k + ').');
          var targetFokus = !tok ? $('t-' + id) : $('u-' + id);
          if (targetFokus) targetFokus.focus();
          return;
        }
        if (isLinkGoogleFormEdit(url)) {
          cb.checked = false;
          tampilkanToast('Tidak bisa mengaktifkan ' + m + ' (Kelas ' + k + ') karena link masih mode Editor (/edit).');
          var inputUrl = $('u-' + id);
          if (inputUrl) inputUrl.focus();
          return;
        }
      }

      data[key] = data[key] || {};
      data[key]['aktif'] = cb.checked ? '1' : '0';
      tandaiBerubah(key);
    });
  });
}

function renderUlangTabel() {
  bangunHTML();
  isiNilaiInput();
  cekTokenKembar();
}

/* ── Modal Kelola Mapel per Kelas ───────────────────────────────────────── */
var kelasModal = null;

function buatModalJikaBelumAda() {
  if ($('modal-mapel')) return;
  var backdrop = document.createElement('div');
  backdrop.id = 'modal-mapel';
  backdrop.className = 'modal-backdrop';
  backdrop.hidden = true;
  backdrop.innerHTML =
    '<div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="modal-judul">' +
      '<div class="modal-header">' +
        '<h3 id="modal-judul">Kelola Mapel</h3>' +
        '<button type="button" class="modal-close" id="modal-tutup" aria-label="Tutup">&times;</button>' +
      '</div>' +
      '<form id="form-tambah-mapel" class="modal-add">' +
        '<input id="input-mapel-baru" type="text" placeholder="Nama mapel baru..." autocomplete="off" required>' +
        '<button type="submit" class="btn">Tambah</button>' +
      '</form>' +
      '<ul class="mapel-list" id="daftar-mapel-modal"></ul>' +
    '</div>';
  document.body.appendChild(backdrop);

  $('modal-tutup').addEventListener('click', tutupModalMapel);
  backdrop.addEventListener('click', function (e) {
    if (e.target === backdrop) tutupModalMapel();
  });

  $('form-tambah-mapel').addEventListener('submit', function (e) {
    e.preventDefault();
    var input = $('input-mapel-baru');
    var nama  = input.value.trim();
    if (!nama || !kelasModal) return;

    if (/[.#$\[\]\/|]/.test(nama)) {
      tampilkanToast('Nama mapel tidak boleh mengandung karakter . # $ [ ] / atau |');
      return;
    }

    var daftar = mapelPerKelas[kelasModal] || [];
    var sudahAda = daftar.some(function (m) {
      return m.toLowerCase() === nama.toLowerCase();
    });
    if (sudahAda) {
      tampilkanToast('Mapel "' + nama + '" sudah ada di Kelas ' + kelasModal + '.');
      return;
    }

    daftar.push(nama);
    mapelPerKelas[kelasModal] = daftar;
    perubahanMapel = true;
    input.value = '';
    tandaiBerubah();
    renderDaftarModal();
    renderUlangTabel();
  });
}

function renderDaftarModal() {
  var ul = $('daftar-mapel-modal');
  var daftar = mapelPerKelas[kelasModal] || [];

  if (!daftar.length) {
    ul.innerHTML = '<li class="mapel-empty">Belum ada mata pelajaran.</li>';
    return;
  }

  ul.innerHTML = daftar.map(function (m) {
    var mEsc = escapeHtml(m);
    return (
      '<li class="mapel-item">' +
        '<span>' + mEsc + '</span>' +
        '<button type="button" class="btn-hapus-mapel" data-hapus="' + mEsc + '">Hapus</button>' +
      '</li>'
    );
  }).join('');

  ul.querySelectorAll('.btn-hapus-mapel').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var target = btn.dataset.hapus;
      var ok = confirm('Hapus mapel "' + target + '" dari Kelas ' + kelasModal + '? Token dan link ujiannya juga akan dihapus.');
      if (!ok) return;

      mapelPerKelas[kelasModal] = (mapelPerKelas[kelasModal] || []).filter(function (m) {
        return m !== target;
      });
      delete data[kelasModal + '|' + target];
      perubahanMapel = true;
      tandaiBerubah();
      renderDaftarModal();
      renderUlangTabel();
    });
  });
}

function bukaModalMapel(k) {
  buatModalJikaBelumAda();
  kelasModal = k;
  $('modal-judul').textContent = 'Kelola Mapel Kelas ' + k;
  renderDaftarModal();
  $('modal-mapel').hidden = false;
  $('input-mapel-baru').focus();
}

function tutupModalMapel() {
  var modal = $('modal-mapel');
  if (modal) modal.hidden = true;
  kelasModal = null;
}

/* ── Bangun navigasi panah kelas (< Kelas 10 >) + tombol Kelola Mapel ─── */
function bangunTab() {
  var prevIcon = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>';
  var nextIcon = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>';

  $('tabs').innerHTML =
    '<div class="kelas-nav">' +
      '<button type="button" class="nav-arrow" id="btn-prev-kelas" aria-label="Kelas sebelumnya">' + prevIcon + '</button>' +
      '<span class="kelas-label" id="label-kelas-aktif">Kelas ' + kelasAktif + '</span>' +
      '<button type="button" class="nav-arrow" id="btn-next-kelas" aria-label="Kelas berikutnya">' + nextIcon + '</button>' +
    '</div>' +
    '<button type="button" class="btn-kelola" id="btn-kelola-aktif">Kelola Mapel</button>';

  function perbaruiTampilanKelas() {
    var idx = kelas.indexOf(kelasAktif);
    document.body.dataset.kelas = kelasAktif;
    $('label-kelas-aktif').textContent = 'Kelas ' + kelasAktif;
    $('btn-prev-kelas').disabled = (idx <= 0);
    $('btn-next-kelas').disabled = (idx >= kelas.length - 1);

    kelas.forEach(function (k) {
      var panel = $('p-' + k);
      if (panel) panel.hidden = (k !== kelasAktif);
    });
  }

  $('btn-prev-kelas').addEventListener('click', function () {
    var idx = kelas.indexOf(kelasAktif);
    if (idx > 0) {
      kelasAktif = kelas[idx - 1];
      perbaruiTampilanKelas();
    }
  });

  $('btn-next-kelas').addEventListener('click', function () {
    var idx = kelas.indexOf(kelasAktif);
    if (idx < kelas.length - 1) {
      kelasAktif = kelas[idx + 1];
      perbaruiTampilanKelas();
    }
  });

  $('btn-kelola-aktif').addEventListener('click', function () {
    bukaModalMapel(kelasAktif);
  });

  perbaruiTampilanKelas();
}

/* ── Handler tombol simpan manual di bawah ─────────────────────────────── */
$('btn-simpan').addEventListener('click', function () {
  simpan();
});

/* Peringatkan jika keluar tab saat ada perubahan belum disimpan */
window.addEventListener('beforeunload', function (e) {
  if (adaPerubahan) {
    e.preventDefault();
    e.returnValue = '';
  }
});

var uiSudahDibangun = false;

/* ── Sinkronisasi data real-time dari Firebase (tetap di node "ulangan") ── */
db.ref('ulangan').on('value', function (snapshot) {
  var raw         = snapshot.val() || {};
  var mapelServer = raw._mapelPerKelas || null;
  var dataServer  = {};

  Object.keys(raw).forEach(function (k) {
    if (k !== '_mapelPerKelas') dataServer[k] = raw[k];
  });

  if (!uiSudahDibangun) {
    data          = dataServer;
    mapelPerKelas = inisialisasiMapel(mapelServer, dataServer);
    bangunTab();
    renderUlangTabel();
    uiSudahDibangun = true;
    updateTombolSimpan();
    if (isOnline) setStatus('saved', 'Tersimpan');
    return;
  }

  Object.keys(dataServer).forEach(function (k) {
    if (!perubahanLokal[k]) data[k] = dataServer[k];
  });
  Object.keys(data).forEach(function (k) {
    if (!dataServer[k] && !perubahanLokal[k]) delete data[k];
  });

  if (!perubahanMapel && mapelServer) {
    mapelPerKelas = inisialisasiMapel(mapelServer, data);
    renderUlangTabel();
  } else {
    document.querySelectorAll('#grid input[type=text], #grid input[type=url]').forEach(function (el) {
      var key = el.dataset.k + '|' + el.dataset.m;
      if (el !== document.activeElement && !perubahanLokal[key]) {
        el.value = ambil(el.dataset.k, el.dataset.m, el.dataset.f);
        if (el.dataset.f === 'u') perbaruiPeringatanLink(el);
      }
    });
    document.querySelectorAll('#grid input[type=checkbox]').forEach(function (cb) {
      var key = cb.dataset.k + '|' + cb.dataset.m;
      if (!perubahanLokal[key]) {
        cb.checked = ambil(cb.dataset.k, cb.dataset.m, 'aktif') === '1';
      }
    });
    cekTokenKembar();
  }

  updateTombolSimpan();
  if (isOnline && !adaPerubahan) setStatus('saved', 'Tersimpan');
}, function (error) {
  console.error('Gagal dengarkan Firebase:', error);
  if (!uiSudahDibangun) {
    mapelPerKelas = inisialisasiMapel(null, {});
    bangunTab();
    renderUlangTabel();
    uiSudahDibangun = true;
  }
  setKoneksi(false);
});