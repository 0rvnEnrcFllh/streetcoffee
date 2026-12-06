# PRD: StreetCoffee Web App

| | |
|---|---|
| Versi | 1.0 (Draft MVP) |
| Tanggal | 30 November 2026 |
| Platform | Web app, mobile-first (mobile, tablet, desktop) |
| Status | Menunggu validasi keputusan di Bagian 3 |

---

## 1. Ringkasan
StreetCoffee adalah web app pemesanan minuman dan makanan untuk Gen Z usia 18–30 tahun yang aktif belanja lewat HP. Alur intinya: **temukan menu → kustom → bayar → pantau pesanan**.

**Positioning:** "Ngopi sesuai selera, jajan sesuai budget."

## 2. Masalah & Goals

### 2.1 Problem statement
**Masalah dari brief:** Gen Z kesulitan menemukan tempat ngopi dan nongkrong yang sesuai selera dan budget.

**Gap:** fitur di brief adalah toko online. Fitur itu membantu memilih **menu**, bukan menemukan **tempat**.

**Problem statement MVP:** Gen Z butuh cara cepat untuk menemukan menu yang cocok dengan selera dan budget, mengerti pilihan kustomisasinya, lalu memesan dari HP tanpa ribet.

> Ini hipotesis. Belum ada data riset di brief. Validasi lewat Bagian 15. Kalau masalah utamanya memang mencari tempat, PRD ini harus diubah (butuh direktori outlet atau multi-merchant, peta, filter suasana dan fasilitas).

### 2.2 Goals dan metrik
Semua target adalah **hipotesis awal**, dikalibrasi setelah 2–4 minggu data.

| Goal | Metrik | Cara ukur | Target |
|---|---|---|---|
| G1: Menu mudah ditemukan | Sesi katalog yang berujung add-to-cart | `add_to_cart` / `view_catalog` per sesi | ≥ 25% |
| | Median waktu dari buka katalog ke add-to-cart pertama | selisih timestamp event | ≤ 60 detik |
| G2: Kustomisasi jelas dan akurat | Pesanan dikomplain karena salah varian | tag komplain di admin / total pesanan | < 2% |
| | Pengguna paham beda Regular vs Large | usability test 5–8 orang | ≥ 80% benar |
| G3: Checkout cepat | Penyelesaian checkout | `order_paid` / `begin_checkout` | ≥ 65% |
| | Median durasi checkout, tidak termasuk waktu di aplikasi pembayaran | event timestamp | ≤ 90 detik |

## 3. Asumsi & Keputusan yang Harus Dikonfirmasi

| # | Asumsi MVP | Dampak kalau salah |
|---|---|---|
| A1 | Satu brand, **satu outlet** | Perlu pemilihan outlet, stok dan jam per outlet |
| A2 | **Pickup dan dine-in** saja, tanpa delivery | Perlu alamat, ongkir, radius, kurir, status tambahan |
| A3 | Pembayaran **QRIS** via payment gateway, plus **bayar di kasir** | Perubahan integrasi dan alur status |
| A4 | **Guest checkout**, tanpa wajib daftar | Perlu auth, OTP, halaman akun |
| A5 | Bahasa Indonesia, mata uang Rupiah | Perlu i18n |
| A6 | Pajak dan biaya layanan **bisa dikonfigurasi** | Total salah, berisiko secara hukum dan merusak kepercayaan |

**Interpretasi "1-click cart & checkout":** brief juga meminta checkout 3 langkah, jadi checkout tidak mungkin harfiah 1 klik. Definisinya:
- **1-tap add:** tombol `+` di kartu langsung memasukkan item dengan varian default.
- **1-tap ke checkout:** sticky cart bar membuka keranjang dengan tombol checkout yang selalu terlihat.
- Checkout tetap **3 langkah**. Data pemesan diisi otomatis pada order berikutnya jika pengguna setuju menyimpannya di perangkat.

## 4. Target Pengguna

Persona berikut adalah **proto-persona**, belum divalidasi.

| Persona | Kondisi | Kebutuhan | Pain point |
|---|---|---|---|
| Mahasiswa hemat (18–22) | Budget terbatas, pesan bareng teman | Harga jelas, filter cepat | Total membengkak di akhir |
| Pekerja muda (23–30) | Waktu sempit | Repeat order cepat, tahu kapan pesanan siap | Antre dan checkout panjang |
| Si picky (18–30) | Punya preferensi gula, es, atau diet | Info varian, bahan, dan tag akurat | Pesanan tidak sesuai |

### User stories dan acceptance criteria

| ID | User story | Acceptance criteria utama |
|---|---|---|
| US-01 | Sebagai pengunjung, saya ingin melihat menu terkini | Harga dan stok sesuai data admin; perubahan tampil ≤ 60 detik atau setelah refresh |
| US-02 | Saya ingin mencari dan memfilter menu | Search, kategori, dan tag bisa dikombinasikan; ada empty state dan tombol reset |
| US-03 | Saya ingin memahami ukuran, suhu, dan add-ons | Panduan terlihat di halaman detail tanpa pindah halaman; selisih harga tertulis |
| US-04 | Saya ingin mengelola keranjang | Ubah qty, edit varian, hapus, undo; total berubah instan |
| US-05 | Saya ingin checkout ringkas | 3 langkah, tanpa wajib akun, data tidak hilang saat kembali atau refresh |
| US-06 | Saya ingin memantau pesanan | Status berubah tanpa refresh manual, ada waktu pembaruan terakhir |

## 5. Scope

### 5.1 In scope (prioritas)
| Prioritas | Fitur |
|---|---|
| **P0** | Katalog, search, filter kategori dan tag, badge Habis |
| **P0** | Detail menu, kustomisasi, panduan |
| **P0** | Keranjang dengan kalkulasi real-time |
| **P0** | Checkout 3 langkah, pembayaran, konfirmasi |
| **P0** | Live order status |
| **P0** | **Admin minimal** (lihat 7.7). Tanpa ini, stok dan status pesanan tidak bisa diperbarui |
| **P1** | Homepage dengan banner (versi sederhana tetap ada di rilis pertama), filter budget, 1-tap add |
| **P2** | Pesan lagi (reorder), notifikasi browser |

Jika waktu mepet, potong P2 lalu P1. **Filter budget** masuk karena "sesuai budget" ada di problem statement tetapi tidak ada di daftar fitur brief. Ini usulan tambahan.

### 5.2 Out of scope MVP
Pencarian tempat/peta, multi-outlet, multi-merchant, delivery, loyalty/poin, voucher, review dan rating, akun dan wishlist, aplikasi native, laporan analitik di admin.

## 6. Arsitektur Informasi & Alur

| Route | Halaman |
|---|---|
| `/` | Homepage |
| `/menu` | Katalog (filter tersimpan di URL) |
| `/menu/[slug]` | Detail dan kustomisasi |
| `/cart` | Keranjang |
| `/checkout` | Checkout 3 langkah |
| `/order/[token]` | Konfirmasi dan live status |
| `/admin` | Admin (wajib login) |

```mermaid
flowchart LR
  A[Homepage] --> B[Katalog + Filter]
  B --> C[Detail + Kustom]
  B -->|1-tap add| D[Keranjang]
  C --> D
  D --> E[1. Data & Metode Ambil]
  E --> F[2. Pembayaran]
  F --> G[3. Review & Bayar]
  G --> H[Konfirmasi + Live Status]
```

## 7. Spesifikasi Fungsional

### 7.1 Homepage & Banner
| ID | Requirement |
|---|---|
| HM-01 | Header: logo, link Menu, ikon keranjang dengan jumlah item |
| HM-02 | Hero: headline besar, foto, CTA "Gas Pesan" menuju `/menu` |
| HM-03 | Banner promo bisa diganti dari admin; maksimal 3; tanpa auto-slide yang tidak bisa dihentikan |
| HM-04 | Shortcut 4 kategori |
| HM-05 | Section "Paling Dicari" berisi 4–8 menu Best Seller yang tersedia |
| HM-06 | Info jam buka, lokasi, dan status Buka/Tutup |
| HM-07 | Saat outlet tutup, menu tetap bisa dilihat tetapi checkout dinonaktifkan dengan info jam buka berikutnya |

### 7.2 Katalog Kurasi Menu
| ID | Requirement |
|---|---|
| CT-01 | Grid responsif: 2 kolom (mobile ≥ 360px), 1 kolom di bawah 360px, 3 kolom (tablet ≥ 768px), 4 kolom (desktop ≥ 1024px) |
| CT-02 | Setiap kartu menampilkan **foto aesthetic, nama, harga, kategori**. Jika ada varian berbayar, harga dasar adalah harga konfigurasi termurah |
| CT-03 | Chip kategori sticky: Semua, Kopi, Non-Kopi, Makanan Berat, Camilan |
| CT-04 | Tag filter: Best Seller, Pedas, Vegan; bisa lebih dari satu |
| CT-05 | Filter budget: Semua, ≤ Rp20k, ≤ Rp35k, ≤ Rp50k (angka disesuaikan dengan harga asli) |
| CT-06 | Logika: kategori **AND** semua tag terpilih **AND** budget **AND** kata kunci |
| CT-07 | Search berdasarkan nama dan deskripsi, tidak peka huruf besar, debounce ± 250 ms |
| CT-08 | Tampilkan jumlah hasil, tombol "Reset filter", dan pertahankan filter serta posisi scroll saat kembali dari detail |
| CT-09 | Menu habis: badge teks **"Habis"**, foto diredupkan, tombol tambah nonaktif, urutan di bawah. Detail tetap bisa dibuka |
| CT-10 | 1-tap add memakai varian default yang tersedia, lalu toast berisi ringkasan varian dan aksi "Ubah". Jika ada pilihan wajib tanpa default, buka halaman detail |
| CT-11 | Kurasi: admin mengatur urutan menu dan tag. "Best Seller" ditentukan admin dan sebaiknya berdasarkan data penjualan |
| CT-12 | Tag Vegan hanya diberikan setelah bahan diverifikasi. Add-on non-vegan (misalnya susu sapi) wajib diberi label |

### 7.3 Detail & Customization Guide
| ID | Requirement |
|---|---|
| PD-01 | Foto, nama, deskripsi, harga, kategori, tag, bahan utama, info alergen |
| PD-02 | Opsi hanya tampil jika relevan. Makanan tidak punya pilihan es atau suhu |
| PD-03 | Varian sesuai tabel di bawah; pilihan default sudah terpilih |
| PD-04 | Selisih harga tampil di tiap opsi, misalnya "Large +Rp5.000" |
| PD-05 | Pilih **Hot** menyembunyikan level es. Kombinasi tidak valid tidak bisa dipilih |
| PD-06 | Bahan atau opsi habis diberi badge **"Habis"** dan tidak bisa dipilih. Jika semua opsi di grup wajib habis, menu otomatis Habis |
| PD-07 | Stepper qty (1–20) |
| PD-08 | Tombol sticky di bawah menampilkan total live: "Masukin Keranjang · Rp33.000" |
| PD-09 | Catatan opsional maksimal 100 karakter, dengan info bahwa catatan tidak menambah harga dan tidak menjamin permintaan khusus |

**Aturan opsi**

| Grup | Pilihan | Tipe | Default |
|---|---|---|---|
| Ukuran | Regular / Large | Wajib, pilih 1 | Regular |
| Suhu | Hot / Iced | Wajib, pilih 1 | Diatur per menu |
| Gula | 0% / 25% / 50% / 100% | Wajib, pilih 1 | 100% |
| Es | Less / Normal / Extra | Wajib jika Iced | Normal |
| Topping | Sesuai menu | Opsional, maksimal 3 | Tidak ada |
| Level pedas (makanan pedas) | Sesuai menu | Wajib jika tersedia | Diatur per menu |

**Isi panduan (bagian "Bingung pilih yang mana?")**

| Topik | Konten |
|---|---|
| Ukuran | Volume dalam ml **per menu** dan perbandingan visual |
| Suhu | Suhu yang tersedia dan perbedaan rasa bila relevan |
| Gula | Arti tiap level; sebutkan jika bahan tetap manis pada 0% |
| Es | Arti Less, Normal, Extra dan pengaruhnya ke isi minuman |
| Topping | Deskripsi rasa, tekstur, harga, alergen |

Volume, takaran, dan alergen **wajib berasal dari tim dapur**. Jangan pakai angka karangan. Menu tidak boleh dipublikasikan jika data wajibnya kosong.

### 7.4 Shopping Cart
| ID | Requirement |
|---|---|
| SC-01 | Item menampilkan foto, nama, ringkasan varian, harga satuan, qty, total baris |
| SC-02 | Ubah qty, hapus langsung, undo 5 detik, edit varian |
| SC-03 | Item dengan menu dan konfigurasi identik (termasuk catatan) digabung; yang berbeda dipisah |
| SC-04 | Subtotal, add-ons, pajak/biaya, dan total berubah **instan** (≤ 100 ms di perangkat) |
| SC-05 | Keranjang tersimpan di perangkat selama 24 jam |
| SC-06 | Server memvalidasi ulang harga dan stok saat masuk checkout dan saat membuat order. Perubahan ditampilkan dan harus disetujui pengguna |
| SC-07 | Sticky cart bar: jumlah item dan estimasi total |
| SC-08 | Keranjang kosong: "Keranjang lo masih kosong. Yuk isi dulu ☕" dengan tombol ke menu |

**Aturan kalkulasi**
```
harga_unit     = harga_dasar + selisih_ukuran + total_topping + selisih_varian_lain
total_baris    = harga_unit × qty
subtotal_menu  = Σ ((harga_unit − total_topping) × qty)
subtotal_addon = Σ (total_topping × qty)
biaya_layanan  = sesuai konfigurasi (default Rp0)
pajak          = tarif_pajak × dasar_pajak
total          = subtotal_menu + subtotal_addon + biaya_layanan + pajak
```
- "Add-ons" di rincian berarti topping. Selisih ukuran dan varian masuk subtotal menu.
- Uang disimpan sebagai **integer Rupiah**. Aturan pembulatan pajak ditetapkan sekali dan dipakai di client dan server.
- Server adalah sumber kebenaran. Harga dari client tidak pernah dipercaya.
- `dasar_pajak` ditentukan lewat konfigurasi. Di Jakarta, tarif PBJT makanan dan minuman 10%, tetapi [tidak semua usaha menjadi objek pajaknya](https://news.ddtc.co.id/berita/daerah/1823677/siapa-yang-bayar-pajak-restoran-pemprov-dki-beri-penjelasan) (ada kriteria dan pengecualian). Lokasi lain bisa berbeda. **Konfirmasi dengan konsultan pajak.**

**Contoh** (harga ilustrasi, tarif pajak 10%, biaya layanan Rp0)

| Item | Hitungan | Jumlah |
|---|---|---|
| 2× Kopi Susu, Large, 1 topping | (22.000 + 5.000 + 6.000) × 2 | Rp66.000 |
| 1× Camilan | 18.000 × 1 | Rp18.000 |
| Subtotal menu | 54.000 + 18.000 | Rp72.000 |
| Add-ons | 6.000 × 2 | Rp12.000 |
| Pajak 10% | 10% × 84.000 | Rp8.400 |
| **Total** | | **Rp92.400** |

### 7.5 Checkout 3 Langkah
Progress indicator selalu terlihat. Ringkasan pesanan bisa dibuka di tiap langkah.

| Langkah | Isi | Validasi |
|---|---|---|
| 1. Data & Pengambilan | Nama, nomor WhatsApp, Pickup/Dine-in, nomor meja (jika dine-in) | Semua wajib sesuai metode; nomor HP diterima dalam format 08… atau +628… |
| 2. Pembayaran | QRIS atau bayar di kasir | Satu metode wajib dipilih |
| 3. Review & Bayar | Item, varian, data, metode, rincian biaya, tombol edit | Revalidasi harga, stok, jam buka |

| ID | Requirement |
|---|---|
| CO-01 | Keyboard sesuai input (`tel` untuk HP), mendukung autofill |
| CO-02 | Validasi saat field ditinggalkan dan saat lanjut; fokus pindah ke error pertama |
| CO-03 | Data tidak hilang saat kembali, refresh, atau pulang dari aplikasi pembayaran |
| CO-04 | Tombol bayar terkunci selama proses; request memakai **idempotency key** agar tidak ada order ganda |
| CO-05 | Status lunas **hanya** dari webhook gateway yang terverifikasi, bukan dari redirect client |
| CO-06 | QRIS menampilkan batas waktu; bisa diunduh (karena dibayar dari HP yang sama); ada tombol cek status dan buat ulang. Sebelum membuat QR baru, status lama dicek dan dibatalkan |
| CO-07 | Pembayaran sukses setelah order kedaluwarsa masuk antrean rekonsiliasi/refund |
| CO-08 | Stok direservasi atau divalidasi secara atomik agar dua pengguna tidak membeli stok terakhir. Reservasi dilepas saat order kedaluwarsa |
| CO-09 | Bayar di kasir: order belum diproses sampai kasir mengonfirmasi, dan punya batas waktu |
| CO-10 | Beri tahu tujuan pemakaian nomor HP, sediakan link kebijakan privasi, dan ikuti ketentuan UU Pelindungan Data Pribadi |

**Pesan error: jelas dan solutif**

| Kondisi | Pesan |
|---|---|
| Nama kosong | "Isi nama dulu ya, biar pesanan lo nggak ketuker." |
| Nomor salah | "Nomornya belum pas. Contoh: 081234567890." |
| Meja kosong | "Isi nomor meja. Cek angka yang ada di meja lo." |
| Metode belum dipilih | "Pilih QRIS atau bayar di kasir buat lanjut." |
| Stok habis | "Yah, [menu] baru aja habis. Hapus atau ganti menu buat lanjut." |
| Harga berubah | "Harga [menu] berubah jadi [harga]. Cek total baru sebelum lanjut." |
| Pembayaran gagal | "Pembayaran belum berhasil. Coba lagi atau ganti metode. Keranjang lo aman." |
| Pembayaran belum pasti | "Pembayaran lagi dicek. Jangan bayar ulang dulu ya." |
| Koneksi putus | "Koneksi lo putus. Cek internet, terus tap Coba Lagi." |

### 7.6 Order Confirmation & Live Status
| ID | Requirement |
|---|---|
| OS-01 | Tampilkan nomor order, item, total, status bayar, metode ambil, estimasi waktu (jika diisi outlet) |
| OS-02 | URL memakai token acak yang tidak bisa ditebak; halaman tidak diindeks; nomor HP disamarkan |
| OS-03 | Update via **Server-Sent Events**, fallback polling tiap 10 detik |
| OS-04 | Perubahan status tampil ≤ 5 detik (p95) saat koneksi realtime aktif |
| OS-05 | Tampilkan "Terakhir diperbarui"; saat koneksi putus tampilkan indikator dan sambung ulang otomatis |
| OS-06 | Order aktif bisa dibuka lagi dari banner di homepage pada perangkat yang sama; ada tombol salin link |
| OS-07 | Tombol hubungi outlet selalu tersedia |

**State machine**

| Status internal | Label pengguna | Lanjut ke |
|---|---|---|
| `PENDING_PAYMENT` | Menunggu pembayaran | `RECEIVED`, `EXPIRED`, `CANCELLED` |
| `RECEIVED` | Pesanan masuk ✅ | `PREPARING`, `CANCELLED` |
| `PREPARING` | Lagi diracik ☕ | `READY`, `CANCELLED` |
| `READY` | Siap diambil / diantar ke meja 🔥 | `COMPLETED` |
| `COMPLETED` | Selesai. Enjoy! | akhir |
| `EXPIRED` | Waktu bayar habis | akhir |
| `CANCELLED` | Pesanan dibatalkan (dengan alasan) | akhir |

Pembatalan order yang sudah dibayar wajib memicu proses refund. Status bayar (`UNPAID`, `PAID`, `REFUND_PENDING`, `REFUNDED`) disimpan terpisah dari status pesanan.

### 7.7 Admin Minimal
| ID | Requirement |
|---|---|
| AD-01 | Login dengan role staff/owner |
| AD-02 | CRUD menu, foto, harga, kategori, tag, opsi, data panduan |
| AD-03 | Toggle Habis untuk menu dan bahan/topping |
| AD-04 | Daftar order masuk dengan notifikasi suara; ubah status sesuai state machine |
| AD-05 | Konfirmasi bayar di kasir; batalkan dengan alasan; tandai refund |
| AD-06 | Atur jam buka, tutup sementara, banner, pajak dan biaya |
| AD-07 | Catat tag komplain per order (untuk metrik G2) |

## 8. Design System

### 8.1 Arah visual
Modern minimalist dan hangat, mengambil **gaya** dari gambar referensi:
- Headline kondensasi, tebal, huruf kapital
- Teks pendukung bergaya monospace
- Background krem, section gelap cokelat-plum sebagai kontras
- Kartu dan foto bersudut membulat besar, ada potongan sudut (notch) untuk badge atau tombol
- Ilustrasi doodle garis tipis (cangkir, biji kopi, donat), dibuat original
- Banyak ruang kosong, shadow minim

**Batasan:** jangan menyalin logo, nama brand, copy, foto, atau ilustrasi dari referensi, termasuk logo merek kopi lain di dalamnya. Semua aset StreetCoffee harus original atau berlisensi.

### 8.2 Warna
Nilai hex adalah **perkiraan visual** dari gambar referensi, bukan hasil dari file desain asli.

| Token | Hex | Pemakaian |
|---|---|---|
| `cream` | `#F9F6EF` | Background utama, teks di atas gelap |
| `oat` | `#E9E2D6` | Background section, kartu aktif |
| `latte` | `#BFAE8E` | Blok promo, aksen (**bukan** warna teks di atas krem) |
| `plum` | `#3A2A2E` | Teks utama, footer, section gelap |
| `forest` | `#426B55` | CTA utama, status aktif, section highlight |
| `sage` | `#96C7A9` | Headline besar di atas forest, aksen di atas plum |
| `espresso` | `#2A1F14` | Tombol sekunder gelap |
| `muted` | `#6B5A5E` | Teks sekunder |
| `danger` | `#A3321F` | Error dan badge Habis (tambahan, tidak ada di referensi) |

**Rasio kontras (dihitung dengan formula WCAG)**

| Kombinasi | Rasio | Boleh untuk |
|---|---|---|
| plum di cream | 12,55:1 | Semua teks |
| plum di oat | 10,52:1 | Semua teks |
| plum di latte | 6,23:1 | Semua teks |
| cream di forest | 5,61:1 | Semua teks, tombol |
| cream di espresso | 14,91:1 | Semua teks |
| muted di cream | 5,99:1 | Semua teks |
| muted di oat | 5,02:1 | Semua teks |
| danger di cream | 6,41:1 | Semua teks |
| sage di plum | 7,12:1 | Semua teks |
| sage di forest | 3,19:1 | **Hanya** teks besar |
| latte di cream | 2,01:1 | **Dilarang** untuk teks |

### 8.3 Tipografi
| Peran | Font usulan | Mobile / Desktop |
|---|---|---|
| Display | Anton | 36–40px / 64–80px |
| Judul section | Anton | 28px / 48px |
| Body | DM Sans | 16px / 16–18px |
| Label, harga, chip | Space Mono | 14px / 14–16px |

Body minimal 16px, teks terkecil 12px. Huruf kapital penuh hanya untuk headline dan label pendek, bukan paragraf, panduan, atau pesan error.

### 8.4 Komponen
| Komponen | Spesifikasi |
|---|---|
| Radius | Kartu 16px, section besar 32px, tombol 10px |
| Spacing | Kelipatan 4px; padding sisi mobile 16px |
| Kartu menu | Foto 4:5, kategori, nama (maks. 2 baris), harga, tombol `+` |
| Chip filter | Aktif: forest + teks cream + ikon centang; scroll horizontal |
| Badge Habis | Danger + teks cream, selalu berupa teks |
| Tombol utama | Tinggi 48px, forest |
| Bottom bar | Sticky, memperhatikan safe area |
| State wajib | Default, hover, focus, pressed, disabled, loading, empty, error |

## 9. Copywriting Gen Z

**Voice:** santai, akrab ("lo"), singkat, jujur. Slang secukupnya.
**Aturan:** harga, alergen, pembayaran, dan error harus lugas. Kejelasan menang atas gaya.

| Lokasi | Copy |
|---|---|
| Hero | **NGOPI SESUAI MOOD, JAJAN SESUAI BUDGET.** |
| Subheadline | "Pilih, racik sesuai selera, pantau sampai jadi." |
| CTA utama | "Gas Pesan" |
| Section Best Seller | "PALING DICARI" |
| Search | "Lagi pengen apa?" |
| Hasil kosong | "Belum ketemu nih. Coba kata lain atau reset filter." |
| Panduan | "Bingung pilih yang mana?" |
| Tambah | "Masukin Keranjang" |
| Toast | "Masuk keranjang! Mau tambah camilan?" |
| Checkout | "Lanjut Bayar" |
| Tombol final QRIS / kasir | "Bayar Sekarang · Rp92.400" / "Buat Pesanan" |
| Sukses | "Pesanan masuk! Santai dulu, kita proses." |
| Siap | "Udah ready! Ambil selagi fresh 🔥" |

## 10. Non-Functional Requirements

### 10.1 Responsive
- Diuji pada lebar 360, 390, 768, 1024, dan 1440px; layout tetap berfungsi di 320px
- Tidak ada scroll horizontal pada halaman
- Diuji di Chrome Android dan Safari iOS pada perangkat asli, termasuk browser dalam aplikasi (Instagram, TikTok)

### 10.2 Performance
Definisi "katalog dimuat < 2 detik": **LCP `/menu` < 2 detik pada p75**, perangkat mobile kelas menengah, jaringan 4G.

| Metrik | Budget |
|---|---|
| LCP katalog | < 2,0 s |
| INP | ≤ 200 ms |
| CLS | ≤ 0,1 |
| JavaScript awal | ≤ 170 KB gzip |
| Gambar kartu | AVIF/WebP, target ≤ 60 KB, responsive size |

Cara: render di server dengan cache, lazy-load gambar di bawah layar, dimensi gambar tetap, skeleton, subset font, CDN. Uji lab (Lighthouse, throttling) sebelum rilis; pantau data pengguna asli setelah rilis.

### 10.3 Accessibility (target WCAG 2.2 AA)
- Kontras teks normal ≥ 4,5:1; teks besar dan komponen UI ≥ 3:1
- Area sentuh minimal 44×44px (standar internal)
- Bisa dipakai dengan keyboard; focus ring terlihat
- Semua input punya label; error terhubung ke field dan dibacakan screen reader
- Perubahan total dan status diumumkan lewat live region
- Status dan "Habis" tidak hanya dibedakan lewat warna
- Zoom 200% tetap berfungsi; hormati `prefers-reduced-motion`

### 10.4 Security & Reliability
- HTTPS, validasi di server, rate limit pada order dan login
- Verifikasi signature webhook; proses webhook idempotent
- Tidak menyimpan data kartu atau kredensial pembayaran
- Backup database harian dan uji restore
- Tetapkan masa simpan data pribadi
- Target uptime 99,5% per bulan

## 11. Rekomendasi Teknis
| Layer | Usulan |
|---|---|
| Frontend + API | Next.js (App Router), TypeScript, Tailwind CSS |
| State keranjang | Zustand + persist, dengan masa berlaku 24 jam |
| Validasi | Zod, skema dipakai di client dan server |
| Database | PostgreSQL + Prisma |
| Realtime | SSE + polling fallback (pastikan hosting mendukung koneksi stream) |
| Gambar | Object storage + CDN |
| Pembayaran | Gateway dengan QRIS dinamis dan webhook (misalnya Midtrans atau Xendit; bandingkan biaya dan syarat merchant) |

**Entitas utama:** `categories`, `products`, `tags`, `product_tags`, `option_groups`, `options`, `product_option_groups`, `ingredients`, `option_ingredients`, `product_ingredients`, `orders`, `order_items`, `order_item_options`, `payments`, `order_status_history`, `users` (admin), `banners`, `settings`.

`order_items` dan `order_item_options` wajib menyimpan **snapshot nama dan harga**, supaya order lama tidak berubah saat menu diedit.

**API inti**

| Method | Endpoint | Fungsi |
|---|---|---|
| GET | `/api/products` | Katalog dan filter |
| GET | `/api/products/:slug` | Detail dan opsi |
| POST | `/api/cart/validate` | Validasi harga dan stok |
| POST | `/api/orders` | Buat order (idempotent) |
| POST | `/api/payments/webhook` | Notifikasi gateway |
| GET | `/api/orders/:token` | Detail order |
| GET | `/api/orders/:token/stream` | Live status (SSE) |
| PATCH | `/api/admin/orders/:id/status` | Ubah status |

## 12. Analytics Events
`view_catalog`, `search` (termasuk jumlah hasil), `apply_filter`, `view_item`, `open_guide`, `add_to_cart` (sumber: kartu/detail), `edit_cart`, `begin_checkout`, `checkout_step_complete`, `validation_error` (nama field saja), `order_created`, `order_paid`, `order_status_view`.

Jangan kirim nama, nomor HP, atau catatan bebas ke analytics.

## 13. Kriteria Rilis (QA)
- [ ] Alur browse → status berhasil di Android dan iOS asli
- [ ] Kombinasi filter dan empty state benar
- [ ] Menu dan topping Habis tidak bisa dipesan, termasuk lewat request API langsung
- [ ] Total di cart, checkout, gateway, dan database identik
- [ ] Double tap bayar tidak membuat order ganda
- [ ] Webhook duplikat, terlambat, dan palsu tertangani
- [ ] Dua pembeli berebut stok terakhir: hanya satu berhasil
- [ ] Refresh dan pindah aplikasi saat checkout tidak menghilangkan data
- [ ] Live status pulih setelah koneksi putus
- [ ] Performance budget dan audit aksesibilitas lolos (otomatis + manual)
- [ ] Data volume, alergen, tag Vegan, dan pajak sudah disetujui penanggung jawab

## 14. Roadmap
Estimasi kasar untuk **1 full stack developer penuh waktu**, desain dibantu, konten menu sudah siap. Belum termasuk lama persetujuan akun merchant payment gateway.

| Fase | Isi | Estimasi |
|---|---|---|
| 0 | Validasi masalah, keputusan Bagian 3, daftar akun gateway | 1 minggu |
| 1 | Wireframe, UI kit, prototype, usability test | 1–2 minggu |
| 2 | Database, admin menu, katalog, detail | 2–3 minggu |
| 3 | Cart, checkout, pembayaran | 2–3 minggu |
| 4 | Live status, admin order, homepage | 1–2 minggu |
| 5 | QA, performance, aksesibilitas, pilot terbatas | 1–2 minggu |
| **Total** | | **8–13 minggu** |

## 15. Rencana Validasi (sebelum coding)
1. Wawancara 8–10 orang usia 18–30: cerita terakhir kali bingung memilih tempat atau menu. Jangan tanya "lo mau pakai app ini nggak?"
2. Tanya owner/operator: pesanan datang dari mana, apa yang sering salah, siapa yang akan update status.
3. Uji prototype ke 5–8 orang: cari menu sesuai budget, kustom, checkout.
4. **Keputusan:** jika mayoritas cerita masalahnya soal mencari tempat, ubah arah produk. Jika soal memilih dan memesan menu, lanjutkan MVP ini.

## 16. Risiko

| Risiko | Mitigasi |
|---|---|
| Produk tidak menjawab masalah asli | Validasi Fase 0 |
| Staff lupa update status | Notifikasi suara, tombol satu tap, peringatan order mandek |
| Stok tidak akurat | Toggle cepat, validasi server |
| Order bayar di kasir fiktif | Tidak diproses sebelum dikonfirmasi, batas waktu |
| Gateway gagal atau lambat | Rekonsiliasi, cek status, opsi bayar di kasir |
| Foto aesthetic memperlambat halaman | Pipeline kompresi otomatis, batas ukuran upload |
| Konten menu belum siap | Template data menu diisi sejak Fase 0 |

## 17. Open Questions
1. StreetCoffee sudah punya outlet? Berapa dan di kota mana?
2. Apakah perlu delivery pada rilis pertama?
3. Apakah usaha ini objek PBJT? Apakah ada service charge?
4. Berapa lama batas bayar QRIS dan bayar di kasir?
5. Apa kebijakan refund dan pembatalan?
6. Siapa yang menyediakan foto, volume ukuran, resep, dan data alergen?
7. Apakah ini produk bisnis nyata atau proyek portofolio? Jika portofolio, pembayaran memakai mode sandbox.
