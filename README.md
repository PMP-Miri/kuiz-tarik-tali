# Kuiz Tarik Tali

Kuiz berpasukan secara langsung: **Merah lawan Biru**. Pemain menjawab di telefon masing-masing, dan tali di skrin utama ditarik ke arah pasukan yang menjawab **betul dan pantas**. Pasukan yang menarik bendera melepasi garisan penamatnya menang.

## Cara main

1. Buka `index.html` di laptop/projektor. Sunting soalan dan tetapan, kemudian tekan **Buka lobi dan jana QR**.
2. **Ketua** setiap pasukan imbas QR ketua di tengah skrin, isi nama, nama pasukan dan pilih warna (Merah/Biru).
3. QR pasukan muncul di sebelah warna itu. **Ahli** imbas QR pasukan mereka sebelum masa pendaftaran tamat.
4. Tekan **Mula permainan**. Soalan muncul di skrin utama dan di telefon. Setiap ahli tekan jawapan di telefon.
5. Jawapan betul menarik tali (lebih pantas = tarikan dan markah lebih besar, jawapan betul pertama dapat bonus). Jawapan salah atau lambat memberi tarikan kepada lawan.
6. Permainan tamat bila bendera melepasi garisan penamat, atau soalan habis (pasukan yang menguasai tali menang). Paparan sambutan menunjukkan markah, pasukan dan setiap ahli.

## Tetapan yang boleh diubah

Ahli maksimum setiap pasukan, masa pendaftaran ahli, masa setiap soalan, markah, bonus terpantas, kekuatan tarikan, penalti salah, penalti lambat, masa paparan jawapan, susunan rawak soalan/pilihan dan kelantangan muzik/bunyi. Semua soalan dan tetapan disimpan dalam pelayar. Gunakan **Eksport JSON** untuk simpan salinan dan **Import JSON** untuk pulihkan.

Ketika lobi, hos boleh tambah 30 saat, tutup, atau buka semula pendaftaran setiap pasukan.

## Letak di GitHub Pages

1. Cipta repositori baharu di GitHub (contoh `kuiz-tarik-tali`), jenis **Public**.
2. Muat naik semua fail dalam folder ini (`index.html`, `join.html`, `style.css`, `host.css`, `audio.js`, `host.js`, `join.js`) ke akar repositori.
3. Pergi ke **Settings → Pages**, pilih **Deploy from a branch**, branch `main`, folder `/ (root)`, kemudian **Save**.
4. Selepas 1–2 minit, permainan boleh dibuka di `https://NAMA-ANDA.github.io/kuiz-tarik-tali/`.

QR hanya berfungsi bila halaman dibuka dari alamat GitHub Pages (atau pelayan web lain), bukan dari fail di komputer (`file://`), kerana telefon perlu boleh membuka pautan itu.

## Teknikal

- Tiada pelayan sendiri diperlukan. Telefon bersambung terus ke skrin hos melalui WebRTC menggunakan [PeerJS](https://peerjs.com) (pelayan isyarat awam percuma).
- Muzik dan semua kesan bunyi dijana secara langsung dengan Web Audio API, jadi tiada fail audio.
- Jika telefon tertutup skrin atau terputus, ia akan bersambung semula sendiri dan kekal dalam pasukan yang sama.
- Jangan muat semula skrin hos semasa permainan: semua pasukan akan hilang.
- Sesetengah rangkaian sekolah/pejabat yang ketat menyekat WebRTC. Jika telefon gagal bersambung, cuba gunakan data mudah alih atau Wi-Fi lain.
