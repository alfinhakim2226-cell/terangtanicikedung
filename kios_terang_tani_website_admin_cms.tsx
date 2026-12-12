import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Leaf, Phone, MapPin, Search, Filter, ArrowUp, Menu, X, ChevronRight,
  ShoppingBag, CheckCircle2, AlertCircle, Lock, LogOut, LayoutDashboard,
  Package, FileText, Image as ImageIcon, Store, Contact, Settings, Users,
  Plus, Edit3, Trash2, Upload, Eye, Star, Clock, ExternalLink, ShieldCheck,
  Database, Sparkles, Calendar, User, Share2, Info, Check, RefreshCw, KeyRound,
  ArrowUpDown, Globe, Facebook, Instagram, MessageCircle
} from 'lucide-react';

// ============================================================================
// 1. SUPABASE CONFIGURATION & SQL SCHEMA REFERENCE
// ============================================================================
// Aplikasi ini dilengkapi dengan dual-mode:
// 1. Mode Aktif Lokal (Persistent LocalStorage + Kompresi Gambar Otomatis) agar dapat langsung digunakan dan diuji secara penuh.
// 2. Mode Cloud Supabase (Siap dihubungkan dengan URL & Anon Key Supabase Anda).

const SUPABASE_SQL_SCHEMA = `-- SKEMA DATABASE POSTGRESQL & SUPABASE UNTUK KIOS TERANG TANI
-- Jalankan script ini di SQL Editor Supabase Anda

-- 1. Tabel Kategori Produk
CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Tabel Produk Pupuk
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  packaging TEXT NOT NULL,
  price NUMERIC(12, 2),
  stock_status TEXT NOT NULL DEFAULT 'Tersedia',
  is_featured BOOLEAN DEFAULT FALSE,
  image_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Tabel Artikel & Edukasi Pertanian
CREATE TABLE articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  author TEXT NOT NULL,
  content TEXT NOT NULL,
  cover_url TEXT,
  status TEXT NOT NULL DEFAULT 'published', -- 'published' | 'draft'
  published_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Tabel Galeri Foto & Kegiatan
CREATE TABLE galleries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  caption TEXT,
  category TEXT DEFAULT 'Dokumentasi',
  image_url TEXT NOT NULL,
  display_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Tabel Profil Toko
CREATE TABLE store_profiles (
  id INT PRIMARY KEY DEFAULT 1,
  store_name TEXT NOT NULL,
  short_description TEXT NOT NULL,
  service_info TEXT NOT NULL,
  farmer_commitment TEXT NOT NULL,
  vision TEXT NOT NULL,
  mission TEXT NOT NULL,
  hero_image_url TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Tabel Pengaturan Kontak & Sosial Media
CREATE TABLE contact_settings (
  id INT PRIMARY KEY DEFAULT 1,
  phone TEXT,
  whatsapp TEXT,
  address TEXT NOT NULL,
  maps_link TEXT NOT NULL,
  operating_hours TEXT NOT NULL,
  facebook_name TEXT,
  facebook_url TEXT,
  instagram_name TEXT,
  instagram_url TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Tabel Pengaturan Website
CREATE TABLE website_settings (
  id INT PRIMARY KEY DEFAULT 1,
  site_title TEXT NOT NULL,
  slogan TEXT NOT NULL,
  promo_banner_active BOOLEAN DEFAULT TRUE,
  promo_banner_text TEXT,
  footer_note TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Tabel Admin & Log Aktivitas
CREATE TABLE admins (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin', -- 'superadmin' | 'admin'
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_email TEXT NOT NULL,
  action TEXT NOT NULL,
  details TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ROW LEVEL SECURITY (RLS)
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE galleries ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE website_settings ENABLE ROW LEVEL SECURITY;

-- Kebijakan Publik: Semua pengunjung dapat membaca data yang dipublikasikan
CREATE POLICY "Public read categories" ON categories FOR SELECT USING (true);
CREATE POLICY "Public read products" ON products FOR SELECT USING (true);
CREATE POLICY "Public read published articles" ON articles FOR SELECT USING (status = 'published');
CREATE POLICY "Public read galleries" ON galleries FOR SELECT USING (true);
CREATE POLICY "Public read store_profiles" ON store_profiles FOR SELECT USING (true);
CREATE POLICY "Public read contact_settings" ON contact_settings FOR SELECT USING (true);
CREATE POLICY "Public read website_settings" ON website_settings FOR SELECT USING (true);

-- Kebijakan Admin: Hanya admin terautentikasi yang dapat mengubah data
CREATE POLICY "Admin full access products" ON products FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Admin full access categories" ON categories FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Admin full access articles" ON articles FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Admin full access galleries" ON galleries FOR ALL USING (auth.role() = 'authenticated');
`;

// ============================================================================
// 2. DATA AWAL (DEFAULT DATA) SESUAI SPESIFIKASI KIOS TERANG TANI
// ============================================================================

const KEMENTAN_LOGO = "https://upload.wikimedia.org/wikipedia/commons/8/8a/Logo_Kementerian_Pertanian_Republik_Indonesia.svg";
const PUPUK_INDONESIA_LOGO = "https://upload.wikimedia.org/wikipedia/commons/d/da/Logo_Pupuk_Indonesia_%28Persero%29.png";
// Direct thumbnail/export fallback untuk Google Drive ID: 1PJI0eHkm9Zv9TgRzzKIwvpunFOrpe-uK
const DEFAULT_GDRIVE_HERO = "https://lh3.googleusercontent.com/d/1PJI0eHkm9Zv9TgRzzKIwvpunFOrpe-uK=w1600";
const FALLBACK_FARM_HERO = "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1600&q=80";

const INITIAL_CATEGORIES = [
  { id: 'cat-1', name: 'Pupuk Subsidi', description: 'Pupuk bersubsidi pemerintah sesuai ketentuan RDKK untuk petani terdaftar.' },
  { id: 'cat-2', name: 'Pupuk Non-Subsidi', description: 'Pupuk komersial berkualitas tinggi yang tersedia bebas untuk berbagai skala usaha tani.' },
  { id: 'cat-3', name: 'Pupuk Organik', description: 'Pupuk berbahan organik alami untuk memperbaiki struktur dan kesuburan tanah jangka panjang.' },
  { id: 'cat-4', name: 'Pupuk NPK', description: 'Pupuk majemuk seimbang mengandung Nitrogen, Fosfat, dan Kalium untuk pertumbuhan optimal.' },
  { id: 'cat-5', name: 'Pupuk Urea', description: 'Sumber unsur hara Nitrogen tinggi untuk memacu pertumbuhan vegetatif dan kehijauan daun.' },
  { id: 'cat-6', name: 'Pupuk SP-36', description: 'Sumber unsur hara Fosfat untuk memperkuat perakaran serta mempercepat pembungaan dan pembuahan.' },
  { id: 'cat-7', name: 'Pupuk ZA', description: 'Pupuk Zwavelzure Ammoniak kaya Nitrogen dan Sulfur untuk meningkatkan kualitas hasil panen.' },
  { id: 'cat-8', name: 'Produk Pertanian Lainnya', description: 'Sarana produksi pertanian pendukung seperti pembenah tanah, pupuk mikro, dan nutrisi daun.' },
];

const createFertilizerSVG = (title, subtitle, primaryColor, accentColor) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450" viewBox="0 0 600 450">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#f0fdf4"/>
        <stop offset="100%" stop-color="#dcfce7"/>
      </linearGradient>
      <linearGradient id="sack" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${primaryColor}"/>
        <stop offset="100%" stop-color="#064e3b"/>
      </linearGradient>
    </defs>
    <rect width="600" height="450" fill="url(#bg)"/>
    <circle cx="500" cy="80" r="90" fill="${accentColor}" opacity="0.25"/>
    <circle cx="100" cy="380" r="110" fill="${primaryColor}" opacity="0.12"/>
    <g transform="translate(175, 55)">
      <path d="M25,20 Q125,5 225,20 L238,315 Q125,335 12,315 Z" fill="url(#sack)" rx="18"/>
      <path d="M25,20 Q125,35 225,20" fill="none" stroke="${accentColor}" stroke-width="6" stroke-dasharray="10,6"/>
      <rect x="35" y="75" width="180" height="175" rx="14" fill="#ffffff" opacity="0.96"/>
      <circle cx="125" cy="112" r="20" fill="${accentColor}"/>
      <path d="M125,100 C115,112 120,122 125,124 C130,122 135,112 125,100 Z" fill="${primaryColor}"/>
      <text x="125" y="158" font-family="sans-serif" font-size="22" font-weight="800" fill="#064e3b" text-anchor="middle">${title}</text>
      <text x="125" y="182" font-family="sans-serif" font-size="13" font-weight="600" fill="#15803d" text-anchor="middle">${subtitle}</text>
      <rect x="65" y="202" width="120" height="26" rx="13" fill="${primaryColor}"/>
      <text x="125" y="219" font-family="sans-serif" font-size="11" font-weight="700" fill="#ffffff" text-anchor="middle">KIOS TERANG TANI</text>
    </g>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

const INITIAL_PRODUCTS = [
  {
    id: 'prod-1',
    categoryId: 'cat-4',
    name: 'Pupuk NPK Phonska Plus 15-15-15',
    description: 'Pupuk majemuk NPK lengkap yang diperkaya unsur hara Sulfur dan Zink untuk meningkatkan pertumbuhan akar, batang, serta bobot bulir padi dan palawija.',
    packaging: 'Karung 25 Kg & 50 Kg',
    price: 285000,
    stockStatus: 'Tersedia',
    isFeatured: true,
    imageUrl: createFertilizerSVG('NPK 15-15-15', 'Nutrisi Majemuk Seimbang', '#15803d', '#facc15'),
    createdAt: '2026-12-01T08:00:00Z'
  },
  {
    id: 'prod-2',
    categoryId: 'cat-5',
    name: 'Pupuk Urea Prill Nitrea (46% N)',
    description: 'Pupuk sumber Nitrogen berkadar tinggi (46%) yang mudah larut dan cepat diserap tanaman, menjadikan daun lebih hijau segar dan mempercepat anakan produktif.',
    packaging: 'Karung 50 Kg',
    price: 340000,
    stockStatus: 'Tersedia',
    isFeatured: true,
    imageUrl: createFertilizerSVG('UREA 46%', 'Nitrogen Tinggi Prill', '#047857', '#fbbf24'),
    createdAt: '2026-12-03T09:30:00Z'
  },
  {
    id: 'prod-3',
    categoryId: 'cat-3',
    name: 'Pupuk Organik Granul Petroganik',
    description: 'Pupuk organik berbentuk granul yang efektif menggemburkan tanah liat, meningkatkan kapasitas tukar kation, dan menyuburkan mikroorganisme tanah di lahan sawah.',
    packaging: 'Karung 40 Kg',
    price: 85000,
    stockStatus: 'Tersedia',
    isFeatured: true,
    imageUrl: createFertilizerSVG('ORGANIK', 'Pembenah Kesuburan Tanah', '#166534', '#eab308'),
    createdAt: '2026-12-05T10:15:00Z'
  },
  {
    id: 'prod-4',
    categoryId: 'cat-1',
    name: 'Pupuk Urea Bersubsidi (Alokasi RDKK)',
    description: 'Pupuk bersubsidi pemerintah khusus petani yang terdaftar dalam sistem e-RDKK wilayah Cikedung Lor dengan membawa persyaratan KTP dan Kartu Tani.',
    packaging: 'Karung 50 Kg',
    price: null,
    stockStatus: 'Sesuai Kuota RDKK',
    isFeatured: true,
    imageUrl: createFertilizerSVG('UREA SUBSIDI', 'Khusus Petani Terdaftar', '#14532d', '#facc15'),
    createdAt: '2026-12-07T07:45:00Z'
  },
  {
    id: 'prod-5',
    categoryId: 'cat-6',
    name: 'Pupuk Fosfat SP-36 Non-Subsidi',
    description: 'Sumber unsur hara Fosfor (P2O5 36%) untuk merangsang pertumbuhan perakaran kuat, memperkokoh batang agar tidak mudah rebah, dan memacu pembuahan.',
    packaging: 'Karung 50 Kg',
    price: 310000,
    stockStatus: 'Tersedia',
    isFeatured: false,
    imageUrl: createFertilizerSVG('PUPUK SP-36', 'Fosfat Penguat Akar', '#065f46', '#fde047'),
    createdAt: '2026-12-09T14:20:00Z'
  },
  {
    id: 'prod-6',
    categoryId: 'cat-7',
    name: 'Pupuk ZA (Amonium Sulfat)',
    description: 'Mengandung Nitrogen 21% dan Sulfur 24% yang sangat baik untuk meningkatkan aroma, rasa, warna umbi bawang merah, sayuran, serta rendemen tanaman.',
    packaging: 'Karung 50 Kg',
    price: 245000,
    stockStatus: 'Stok Terbatas',
    isFeatured: false,
    imageUrl: createFertilizerSVG('PUPUK ZA', 'Nitrogen + Sulfur Aktif', '#15803d', '#f59e0b'),
    createdAt: '2026-12-11T11:00:00Z'
  }
];

const INITIAL_ARTICLES = [
  {
    id: 'art-1',
    title: 'Panduan Pemupukan Berimbang untuk Tanaman Padi Sawah di Indramayu',
    category: 'Tips Pemupukan Tanaman',
    author: 'Tim Edukasi Kios Terang Tani',
    publishedAt: '2026-12-10',
    status: 'published',
    coverUrl: 'https://images.unsplash.com/photo-1536657464919-892534f60d6e?auto=format&fit=crop&w=1000&q=80',
    content: `Pemupukan berimbang merupakan kunci utama dalam meningkatkan produktivitas padi sawah sekaligus menjaga kesehatan tanah jangka panjang. Di wilayah Kabupaten Indramayu yang sebagian besar merupakan lahan irigasi teknis, penerapan dosis pupuk harus disesuaikan dengan fase pertumbuhan tanaman.\n\n1. Pemupukan Dasar (0 - 7 HST): Gunakan pupuk organik sebagai pembenah tanah sebelum tanam, dilanjutkan dengan pemberian NPK fase awal untuk merangsang pembentukan akar.\n\n2. Pemupukan Susulan Pertama (14 - 21 HST): Pada fase pembentukan anakan aktif, tanaman membutuhkan Nitrogen (Urea) dan Fosfat yang cukup agar jumlah anakan produktif maksimal.\n\n3. Pemupukan Susulan Kedua (35 - 40 HST): Menjelang fase bunting (primordia), berikan pupuk NPK atau Kalium untuk memperkuat batang dan mempersiapkan pengisian malai padi agar bernas.\n\nKunjungi Kios Terang Tani di Cikedung Lor untuk berkonsultasi mengenai kebutuhan pupuk sesuai luas lahan Anda.`
  },
  {
    id: 'art-2',
    title: 'Syarat dan Ketentuan Penebusan Pupuk Bersubsidi Bagi Petani Terdaftar',
    category: 'Informasi Pelayanan',
    author: 'Admin Kios Terang Tani',
    publishedAt: '2026-12-06',
    status: 'published',
    coverUrl: 'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?auto=format&fit=crop&w=1000&q=80',
    content: `Untuk kelancaran penyaluran pupuk bersubsidi kepada petani yang berhak di Desa Cikedung Lor dan sekitarnya, berikut hal-hal yang perlu diperhatikan sebelum melakukan penebusan:\n\n- Pastikan nama Anda telah tercantum dalam data e-RDKK kelompok tani setempat.\n- Membawa KTP asli yang masih berlaku saat melakukan transaksi di kios.\n- Penebusan dilakukan sesuai dengan alokasi kuota yang telah ditetapkan pada musim tanam berjalan.\n- Apabila penebusan diwakilkan oleh anggota keluarga dalam satu Kartu Keluarga, harap melampirkan fotokopi KK dan surat kuasa sederhana.\n\nKami berkomitmen memberikan pelayanan yang transparan, ramah, dan tertib administrasi bagi seluruh petani.`
  },
  {
    id: 'art-3',
    title: 'Mengapa Tanah Sawah Membutuhkan Pupuk Organik Secara Rutin?',
    category: 'Edukasi Pertanian',
    author: 'Tim Edukasi Kios Terang Tani',
    publishedAt: '2026-12-02',
    status: 'published',
    coverUrl: 'https://images.unsplash.com/photo-1592982537447-7440770cbfc9?auto=format&fit=crop&w=1000&q=80',
    content: `Penggunaan pupuk kimia secara terus-menerus tanpa diimbangi bahan organik dapat menyebabkan tanah menjadi keras, asam, dan kemampuan menyerap unsur hara menurun drastis.\n\nManfaat utama penambahan pupuk organik:\n- Menggemburkan struktur tanah sehingga akar tanaman mudah menembus lapisan olah.\n- Meningkatkan daya simpan air tanah saat memasuki musim kemarau.\n- Mengaktifkan kembali mikroorganisme baik yang membantu menguraikan unsur hara terikat.\n\nKombinasi pupuk organik dan pupuk anorganik (NPK/Urea) terbukti mampu menghemat biaya pemupukan sekaligus menjaga kestabilan hasil panen.`
  }
];

const INITIAL_GALLERIES = [
  {
    id: 'gal-1',
    title: 'Ketersediaan Stok Pupuk di Gudang Kios',
    caption: 'Penataan stok pupuk berbagai jenis secara rapi dan kering untuk menjaga kualitas kemasan dan butiran pupuk.',
    category: 'Produk Pupuk',
    displayOrder: 1,
    imageUrl: 'https://images.unsplash.com/photo-1586771107445-d3ca888129ff?auto=format&fit=crop&w=900&q=80'
  },
  {
    id: 'gal-2',
    title: 'Hamparan Lahan Pertanian Padi Indramayu',
    caption: 'Dukungan nutrisi tanaman tepat waktu menghasilkan pertumbuhan padi yang hijau merata dan sehat.',
    category: 'Kegiatan Pertanian',
    displayOrder: 2,
    imageUrl: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=900&q=80'
  },
  {
    id: 'gal-3',
    title: 'Konsultasi Pemupukan Bersama Petani',
    caption: 'Pelayanan ramah dan diskusi pemilihan jenis pupuk yang sesuai dengan fase pertumbuhan tanaman.',
    category: 'Aktivitas Pelayanan',
    displayOrder: 3,
    imageUrl: 'https://images.unsplash.com/photo-1595841696677-6489ff3f8cd1?auto=format&fit=crop&w=900&q=80'
  },
  {
    id: 'gal-4',
    title: 'Sarana Produksi Pertanian Lengkap',
    caption: 'Menyediakan beragam pilihan pupuk NPK, Urea, Organik, dan pupuk majemuk untuk kebutuhan musim tanam.',
    category: 'Foto Toko',
    displayOrder: 4,
    imageUrl: 'https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=900&q=80'
  }
];

const INITIAL_STORE_PROFILE = {
  storeName: 'KIOS TERANG TANI',
  shortDescription: 'Kios Terang Tani adalah usaha penyedia sarana produksi pertanian yang berfokus pada penjualan dan penyediaan berbagai jenis pupuk pertanian berkualitas bagi para petani di Cikedung Lor, Kecamatan Cikedung, Kabupaten Indramayu, dan sekitarnya.',
  serviceInfo: 'Kami melayani kebutuhan pupuk bersubsidi sesuai alokasi ketentuan yang berlaku maupun pupuk non-subsidi, pupuk organik, serta konsultasi pemilihan nutrisi tanaman yang tepat guna untuk mendukung keberhasilan panen.',
  farmerCommitment: 'Kami berkomitmen menjadi sahabat terpercaya bagi petani dengan menyediakan produk pupuk yang terjamin keasliannya, pelayanan yang ramah, informasi stok yang transparan, serta kemudahan akses bagi seluruh masyarakat tani.',
  vision: 'Menjadi pusat penyediaan kebutuhan pupuk pertanian yang terpercaya, mudah diakses, dan berkontribusi nyata terhadap peningkatan produktivitas serta kesejahteraan petani di Indramayu.',
  mission: '1. Menyediakan beragam pilihan pupuk pertanian berkualitas tinggi secara berkelanjutan.\n2. Memberikan pelayanan yang cepat, jujur, dan ramah kepada setiap petani.\n3. Menyajikan informasi serta edukasi pemupukan berimbang yang mudah dipahami.\n4. Mendukung ketahanan pangan daerah melalui ketersediaan sarana produksi pertanian yang tepat waktu.',
  heroImageUrl: DEFAULT_GDRIVE_HERO
};

const INITIAL_CONTACT_SETTINGS = {
  phone: '', // Kosongkan default sesuai instruksi: "Jika belum diisi, jangan menampilkan nomor palsu."
  whatsapp: '', // Dapat diatur admin
  address: 'Cikedung Lor, Kecamatan Cikedung, Kabupaten Indramayu, Jawa Barat 45262',
  mapsLink: 'https://maps.app.goo.gl/DvYtpgA48EYsMGny5',
  operatingHours: 'Senin - Sabtu: 07.00 - 17.00 WIB | Minggu: 08.00 - 14.00 WIB',
  facebookName: 'Kios Terang Tani Cikedung',
  facebookUrl: '',
  instagramName: '@kiosterangtani',
  instagramUrl: ''
};

const INITIAL_WEBSITE_SETTINGS = {
  siteTitle: 'KIOS TERANG TANI - Pusat Kebutuhan Pupuk Pertanian Indramayu',
  slogan: 'Solusi Kebutuhan Pupuk Pertanian untuk Mendukung Produktivitas dan Kesejahteraan Petani.',
  promoBannerActive: true,
  promoBannerText: 'Persiapan Musim Tanam: Ketersediaan Pupuk NPK, Urea, & Organik Siap Melayani Petani Cikedung Lor!',
  footerNote: 'Kios Terang Tani melayani penyediaan kebutuhan pupuk pertanian di wilayah Cikedung Lor, Indramayu. Logo instansi ditampilkan sebagai identitas visual sektor pertanian.'
};

const INITIAL_ADMINS = [
  {
    id: 'admin-1',
    email: 'admin@kiosterangtani.id',
    passwordHash: 'TerangTani2026!', // Dalam produksi menggunakan Supabase Auth bcrypt/argon2
    fullName: 'Pengelola Utama Kios Terang Tani',
    role: 'superadmin',
    createdAt: '2026-01-01T00:00:00Z'
  }
];

const INITIAL_LOGS = [
  {
    id: 'log-1',
    adminEmail: 'admin@kiosterangtani.id',
    action: 'Inisialisasi Sistem',
    details: 'Katalog produk, profil usaha, dan pengaturan awal Kios Terang Tani siap digunakan.',
    createdAt: new Date().toISOString()
  }
];

// ============================================================================
// 3. UTILITAS KOMPRESI GAMBAR OTOMATIS & VALIDASI FILE
// ============================================================================

const compressImageFile = (file, maxWidth = 1280, quality = 0.82) => {
  return new Promise((resolve, reject) => {
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      reject(new Error('Format file tidak didukung. Gunakan JPG, JPEG, PNG, atau WEBP.'));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      reject(new Error('Ukuran file terlalu besar (Maksimal 10 MB sebelum kompresi).'));
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        const compressedDataUrl = canvas.toDataURL('image/webp', quality);
        resolve(compressedDataUrl);
      };
      img.onerror = () => reject(new Error('Gagal memproses file gambar.'));
      img.src = event.target.result;
    };
    reader.onerror = () => reject(new Error('Gagal membaca file dari perangkat.'));
    reader.readAsDataURL(file);
  });
};

const formatRupiah = (amount) => {
  if (amount === null || amount === undefined || amount === '') return 'Hubungi Kios';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0
  }).format(amount);
};

// ============================================================================
// 4. KOMPONEN UTAMA APLIKASI (PUBLIC STOREFRONT + ADMIN CMS DASHBOARD)
// ============================================================================

export default function App() {
  // Helper untuk memuat state dari localStorage dengan fallback aman
  const loadState = (key, fallback) => {
    try {
      const saved = localStorage.getItem(`ktt_${key}`);
      return saved ? JSON.parse(saved) : fallback;
    } catch {
      return fallback;
    }
  };

  // --- STATE DATA UTAMA (CMS & PUBLIK) ---
  const [categories, setCategories] = useState(() => loadState('categories', INITIAL_CATEGORIES));
  const [products, setProducts] = useState(() => loadState('products', INITIAL_PRODUCTS));
  const [articles, setArticles] = useState(() => loadState('articles', INITIAL_ARTICLES));
  const [galleries, setGalleries] = useState(() => loadState('galleries', INITIAL_GALLERIES));
  const [storeProfile, setStoreProfile] = useState(() => loadState('storeProfile', INITIAL_STORE_PROFILE));
  const [contactSettings, setContactSettings] = useState(() => loadState('contactSettings', INITIAL_CONTACT_SETTINGS));
  const [websiteSettings, setWebsiteSettings] = useState(() => loadState('websiteSettings', INITIAL_WEBSITE_SETTINGS));
  const [admins, setAdmins] = useState(() => loadState('admins', INITIAL_ADMINS));
  const [activityLogs, setActivityLogs] = useState(() => loadState('activityLogs', INITIAL_LOGS));

  // --- STATE SUPABASE CONNECTION (OPSIONAL CLOUD SYNC) ---
  const [supabaseConfig, setSupabaseConfig] = useState(() => loadState('supabaseConfig', {
    url: '',
    anonKey: '',
    connected: false
  }));

  // --- STATE NAVIGASI & UI ---
  const [currentRoute, setCurrentRoute] = useState('home'); // 'home' | 'admin-login' | 'admin-dashboard' | '404'
  const [activeAdminTab, setActiveAdminTab] = useState('overview');
  const [currentUser, setCurrentUser] = useState(() => loadState('sessionUser', null));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [toast, setToast] = useState(null);

  // --- STATE FILTER KATALOG PUBLIK ---
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [sortBy, setSortBy] = useState('featured');
  const [selectedProductModal, setSelectedProductModal] = useState(null);
  const [selectedArticleModal, setSelectedArticleModal] = useState(null);
  const [selectedGalleryModal, setSelectedGalleryModal] = useState(null);
  const [heroImgSrc, setHeroImgSrc] = useState(storeProfile.heroImageUrl || DEFAULT_GDRIVE_HERO);

  // Sinkronisasi heroImgSrc jika admin mengubahnya di profil toko
  useEffect(() => {
    setHeroImgSrc(storeProfile.heroImageUrl || DEFAULT_GDRIVE_HERO);
  }, [storeProfile.heroImageUrl]);

  // Simpan perubahan state ke localStorage secara otomatis
  useEffect(() => {
    try {
      localStorage.setItem('ktt_categories', JSON.stringify(categories));
      localStorage.setItem('ktt_products', JSON.stringify(products));
      localStorage.setItem('ktt_articles', JSON.stringify(articles));
      localStorage.setItem('ktt_galleries', JSON.stringify(galleries));
      localStorage.setItem('ktt_storeProfile', JSON.stringify(storeProfile));
      localStorage.setItem('ktt_contactSettings', JSON.stringify(contactSettings));
      localStorage.setItem('ktt_websiteSettings', JSON.stringify(websiteSettings));
      localStorage.setItem('ktt_admins', JSON.stringify(admins));
      localStorage.setItem('ktt_activityLogs', JSON.stringify(activityLogs));
      localStorage.setItem('ktt_supabaseConfig', JSON.stringify(supabaseConfig));
    } catch (e) {
      console.warn('Kapasitas penyimpanan lokal penuh:', e);
    }
  }, [categories, products, articles, galleries, storeProfile, contactSettings, websiteSettings, admins, activityLogs, supabaseConfig]);

  // Monitor URL path (/admin/login) & Scroll listener
  useEffect(() => {
    if (window.location.pathname === '/admin/login') {
      setCurrentRoute(currentUser ? 'admin-dashboard' : 'admin-login');
    }
    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 400);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [currentUser]);

  // Update SEO Title dinamis
  useEffect(() => {
    document.title = websiteSettings.siteTitle || 'KIOS TERANG TANI';
  }, [websiteSettings.siteTitle]);

  const showNotification = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const addLog = (action, details) => {
    const newLog = {
      id: `log-${Date.now()}`,
      adminEmail: currentUser?.email || 'sistem',
      action,
      details,
      createdAt: new Date().toISOString()
    };
    setActivityLogs(prev => [newLog, ...prev.slice(0, 49)]);
  };

  // Navigasi Halus ke Section Publik
  const navigateToSection = (sectionId) => {
    setMobileMenuOpen(false);
    if (currentRoute !== 'home') {
      setCurrentRoute('home');
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } else {
      const el = document.getElementById(sectionId);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Format link WhatsApp aman (hanya jika nomor sudah diisi admin)
  const getWhatsAppUrl = (customText = '') => {
    const rawNumber = (contactSettings.whatsapp || contactSettings.phone || '').replace(/[^0-9]/g, '');
    if (!rawNumber) return null;
    const formattedNumber = rawNumber.startsWith('0') ? '62' + rawNumber.slice(1) : rawNumber;
    const encodedText = encodeURIComponent(
      customText || `Halo Kios Terang Tani, saya ingin menanyakan informasi produk pupuk.`
    );
    return `https://wa.me/${formattedNumber}?text=${encodedText}`;
  };

  // Filter & Urutkan Produk Publik
  const filteredProducts = useMemo(() => {
    return products
      .filter(prod => {
        const matchesCat = selectedCategory === 'all' || prod.categoryId === selectedCategory;
        const q = searchQuery.toLowerCase().trim();
        const matchesSearch =
          !q ||
          prod.name.toLowerCase().includes(q) ||
          prod.description.toLowerCase().includes(q) ||
          prod.packaging.toLowerCase().includes(q);
        return matchesCat && matchesSearch;
      })
      .sort((a, b) => {
        if (sortBy === 'featured') return (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0);
        if (sortBy === 'newest') return new Date(b.createdAt) - new Date(a.createdAt);
        if (sortBy === 'name-asc') return a.name.localeCompare(b.name);
        if (sortBy === 'price-asc') return (a.price || 999999999) - (b.price || 999999999);
        return 0;
      });
  }, [products, selectedCategory, searchQuery, sortBy]);

  const publishedArticles = useMemo(() => {
    return articles.filter(a => a.status === 'published');
  }, [articles]);

  const sortedGalleries = useMemo(() => {
    return [...galleries].sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));
  }, [galleries]);

  // ============================================================================
  // HALAMAN LOGIN ADMIN (/admin/login)
  // ============================================================================
  const AdminLoginView = () => {
    const [loginMode, setLoginMode] = useState('login'); // 'login' | 'forgot' | 'reset'
    const [email, setEmail] = useState('admin@kiosterangtani.id');
    const [password, setPassword] = useState('TerangTani2026!');
    const [newPassword, setNewPassword] = useState('');
    const [verificationCode, setVerificationCode] = useState('');
    const [generatedOtp, setGeneratedOtp] = useState('');
    const [loading, setLoading] = useState(false);

    const handleLogin = (e) => {
      e.preventDefault();
      setLoading(true);
      setTimeout(() => {
        const foundAdmin = admins.find(
          a => a.email.toLowerCase() === email.toLowerCase().trim() && a.passwordHash === password
        );
        setLoading(false);
        if (foundAdmin) {
          const sessionData = {
            id: foundAdmin.id,
            email: foundAdmin.email,
            fullName: foundAdmin.fullName,
            role: foundAdmin.role
          };
          setCurrentUser(sessionData);
          localStorage.setItem('ktt_sessionUser', JSON.stringify(sessionData));
          setCurrentRoute('admin-dashboard');
          showNotification('success', `Selamat datang kembali, ${foundAdmin.fullName}!`);
          addLog('Login Admin', `Berhasil masuk ke dashboard (${foundAdmin.email})`);
        } else {
          showNotification('error', 'Email atau kata sandi tidak sesuai. Silakan periksa kembali.');
        }
      }, 450);
    };

    const handleSendResetEmail = (e) => {
      e.preventDefault();
      const targetAdmin = admins.find(a => a.email.toLowerCase() === email.toLowerCase().trim());
      if (!targetAdmin) {
        showNotification('error', 'Email tidak terdaftar dalam sistem admin.');
        return;
      }
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      setGeneratedOtp(otp);
      setLoginMode('reset');
      showNotification('success', `Kode verifikasi dikirim ke ${email} (Kode Demo: ${otp})`);
    };

    const handleResetPassword = (e) => {
      e.preventDefault();
      if (verificationCode !== generatedOtp) {
        showNotification('error', 'Kode verifikasi salah.');
        return;
      }
      if (newPassword.length < 6) {
        showNotification('error', 'Password baru minimal 6 karakter.');
        return;
      }
      setAdmins(prev =>
        prev.map(a =>
          a.email.toLowerCase() === email.toLowerCase().trim()
            ? { ...a, passwordHash: newPassword }
            : a
        )
      );
      setPassword(newPassword);
      setLoginMode('login');
      showNotification('success', 'Password berhasil diperbarui! Silakan login dengan password baru.');
    };

    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-emerald-900 to-green-800 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-white/95 backdrop-blur rounded-2xl shadow-2xl border border-emerald-100 overflow-hidden">
            {/* Header Login */}
            <div className="bg-emerald-900 px-6 py-6 text-center border-b-4 border-amber-400">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-amber-400 text-emerald-950 shadow-lg mb-3">
                <ShieldCheck className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-extrabold text-white tracking-wide">
                PANEL ADMIN CMS
              </h2>
              <p className="text-emerald-200 text-sm mt-1">
                {storeProfile.storeName} • Cikedung Lor
              </p>
              <div className="mt-2 inline-block px-2.5 py-0.5 rounded-full bg-emerald-800/80 text-amber-300 text-xs font-mono">
                /admin/login
              </div>
            </div>

            <div className="p-6 sm:p-8">
              {loginMode === 'login' && (
                <form onSubmit={handleLogin} className="space-y-5">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                      Email Administrator
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 outline-none transition"
                      placeholder="admin@kiosterangtani.id"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-sm font-semibold text-gray-700">
                        Kata Sandi (Password)
                      </label>
                      <button
                        type="button"
                        onClick={() => setLoginMode('forgot')}
                        className="text-xs font-semibold text-emerald-700 hover:text-emerald-900"
                      >
                        Lupa password?
                      </button>
                    </div>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 outline-none transition"
                      placeholder="••••••••"
                    />
                  </div>

                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-800">
                    <p className="font-semibold mb-0.5">Kredensial Demo Siap Pakai:</p>
                    <p>Email: <span className="font-mono font-bold">admin@kiosterangtani.id</span></p>
                    <p>Pass: <span className="font-mono font-bold">TerangTani2026!</span></p>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold shadow-lg shadow-emerald-700/30 transition flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <RefreshCw className="w-5 h-5 animate-spin" />
                    ) : (
                      <Lock className="w-5 h-5" />
                    )}
                    {loading ? 'Memverifikasi...' : 'Masuk ke Dashboard Admin'}
                  </button>
                </form>
              )}

              {loginMode === 'forgot' && (
                <form onSubmit={handleSendResetEmail} className="space-y-4">
                  <div className="text-sm text-gray-600 bg-amber-50 border border-amber-200 p-3 rounded-xl">
                    Masukkan email admin Anda untuk menerima kode verifikasi pengaturan ulang kata sandi.
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Email Terdaftar
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-300 focus:ring-2 focus:ring-emerald-600 outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-emerald-950 font-bold transition"
                  >
                    Kirim Verifikasi Email
                  </button>
                  <button
                    type="button"
                    onClick={() => setLoginMode('login')}
                    className="w-full py-2 text-sm text-gray-600 hover:text-gray-900 font-medium"
                  >
                    ← Kembali ke Halaman Login
                  </button>
                </form>
              )}

              {loginMode === 'reset' && (
                <form onSubmit={handleResetPassword} className="space-y-4">
                  <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 p-3 rounded-xl">
                    Kode OTP Verifikasi Anda: <strong className="font-mono text-sm">{generatedOtp}</strong>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Kode Verifikasi Email
                    </label>
                    <input
                      type="text"
                      required
                      value={verificationCode}
                      onChange={(e) => setVerificationCode(e.target.value)}
                      placeholder="6 digit kode"
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-300 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                      Kata Sandi Baru
                    </label>
                    <input
                      type="password"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-300 outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold transition"
                  >
                    Simpan Password Baru
                  </button>
                </form>
              )}

              <div className="mt-6 pt-5 border-t border-gray-100 flex items-center justify-between">
                <button
                  onClick={() => setCurrentRoute('home')}
                  className="text-sm font-semibold text-emerald-700 hover:text-emerald-900 flex items-center gap-1"
                >
                  ← Kembali ke Website Publik
                </button>
                <span className="text-xs text-gray-400">SSL & RLS Protected</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // ============================================================================
  // DASHBOARD ADMIN CMS LENGKAP (8 MENU + DATABASE SYNC)
  // ============================================================================
  const AdminDashboardView = () => {
    // --- SUB-STATE FORM PRODUK & KATEGORI ---
    const [editingProduct, setEditingProduct] = useState(null);
    const [productForm, setProductForm] = useState({
      name: '',
      categoryId: categories[0]?.id || '',
      description: '',
      packaging: 'Karung 50 Kg',
      price: '',
      stockStatus: 'Tersedia',
      isFeatured: false,
      imageUrl: ''
    });
    const [newCategoryName, setNewCategoryName] = useState('');
    const [newCategoryDesc, setNewCategoryDesc] = useState('');
    const [editingCategoryId, setEditingCategoryId] = useState(null);

    // --- SUB-STATE FORM ARTIKEL ---
    const [editingArticle, setEditingArticle] = useState(null);
    const [articleForm, setArticleForm] = useState({
      title: '',
      category: 'Tips Pemupukan Tanaman',
      author: currentUser?.fullName || 'Admin Kios Terang Tani',
      content: '',
      coverUrl: '',
      status: 'published',
      publishedAt: new Date().toISOString().split('T')[0]
    });

    // --- SUB-STATE FORM GALERI ---
    const [editingGallery, setEditingGallery] = useState(null);
    const [galleryForm, setGalleryForm] = useState({
      title: '',
      caption: '',
      category: 'Foto Toko',
      displayOrder: galleries.length + 1,
      imageUrl: ''
    });

    // --- SUB-STATE FORM PROFIL, KONTAK, WEBSITE, ADMIN ---
    const [profileDraft, setProfileDraft] = useState(storeProfile);
    const [contactDraft, setContactDraft] = useState(contactSettings);
    const [websiteDraft, setWebsiteDraft] = useState(websiteSettings);
    const [newAdminForm, setNewAdminForm] = useState({ fullName: '', email: '', password: '', role: 'admin' });
    const [changePassForm, setChangePassForm] = useState({ newEmail: currentUser?.email || '', newPassword: '' });
    const [showSqlModal, setShowSqlModal] = useState(false);

    const handleLogout = () => {
      addLog('Logout Admin', `Keluar dari sesi (${currentUser?.email})`);
      setCurrentUser(null);
      localStorage.removeItem('ktt_sessionUser');
      setCurrentRoute('home');
      showNotification('success', 'Anda telah keluar dari Dashboard Admin.');
    };

    // Handler Upload Gambar Umum dengan Kompresi Otomatis
    const handleSingleImageUpload = async (e, onSuccess) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const compressed = await compressImageFile(file);
        onSuccess(compressed);
        showNotification('success', `Gambar "${file.name}" berhasil diunggah & dikompresi otomatis!`);
      } catch (err) {
        showNotification('error', err.message);
      }
    };

    // Handler Upload Banyak Foto Galeri Sekaligus
    const handleBulkGalleryUpload = async (e) => {
      const files = Array.from(e.target.files || []);
      if (files.length === 0) return;
      let count = 0;
      const newItems = [];
      for (const file of files) {
        try {
          const compressed = await compressImageFile(file);
          count++;
          newItems.push({
            id: `gal-${Date.now()}-${count}`,
            title: file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' '),
            caption: 'Dokumentasi kegiatan & sarana Kios Terang Tani',
            category: 'Dokumentasi Lainnya',
            displayOrder: galleries.length + count,
            imageUrl: compressed
          });
        } catch (err) {
          showNotification('error', `${file.name}: ${err.message}`);
        }
      }
      if (newItems.length > 0) {
        setGalleries(prev => [...prev, ...newItems]);
        addLog('Upload Galeri Massal', `Mengunggah ${newItems.length} foto baru ke galeri`);
        showNotification('success', `${newItems.length} foto berhasil ditambahkan ke galeri!`);
      }
    };

    // CRUD PRODUK
    const handleSaveProduct = (e) => {
      e.preventDefault();
      if (!productForm.name.trim()) return;
      const finalImg = productForm.imageUrl || createFertilizerSVG(productForm.name.slice(0, 12).toUpperCase(), productForm.packaging, '#15803d', '#facc15');
      const payload = {
        ...productForm,
        price: productForm.price === '' ? null : Number(productForm.price),
        imageUrl: finalImg
      };

      if (editingProduct) {
        setProducts(prev => prev.map(p => (p.id === editingProduct.id ? { ...p, ...payload } : p)));
        addLog('Edit Produk', `Memperbarui produk: ${payload.name}`);
        showNotification('success', 'Data produk berhasil diperbarui dan langsung tayang!');
      } else {
        const newProd = {
          ...payload,
          id: `prod-${Date.now()}`,
          createdAt: new Date().toISOString()
        };
        setProducts(prev => [newProd, ...prev]);
        addLog('Tambah Produk', `Menambahkan produk baru: ${payload.name}`);
        showNotification('success', 'Produk baru berhasil dipublikasikan ke katalog!');
      }
      setEditingProduct(null);
      setProductForm({
        name: '',
        categoryId: categories[0]?.id || '',
        description: '',
        packaging: 'Karung 50 Kg',
        price: '',
        stockStatus: 'Tersedia',
        isFeatured: false,
        imageUrl: ''
      });
    };

    const handleDeleteProduct = (prod) => {
      setProducts(prev => prev.filter(p => p.id !== prod.id));
      addLog('Hapus Produk', `Menghapus produk: ${prod.name}`);
      showNotification('success', `Produk "${prod.name}" telah dihapus.`);
    };

    // CRUD KATEGORI
    const handleSaveCategory = (e) => {
      e.preventDefault();
      if (!newCategoryName.trim()) return;
      if (editingCategoryId) {
        setCategories(prev =>
          prev.map(c => (c.id === editingCategoryId ? { ...c, name: newCategoryName, description: newCategoryDesc } : c))
        );
        addLog('Edit Kategori', `Mengubah kategori menjadi: ${newCategoryName}`);
        showNotification('success', 'Kategori berhasil diperbarui.');
        setEditingCategoryId(null);
      } else {
        setCategories(prev => [
          ...prev,
          { id: `cat-${Date.now()}`, name: newCategoryName, description: newCategoryDesc }
        ]);
        addLog('Tambah Kategori', `Menambahkan kategori baru: ${newCategoryName}`);
        showNotification('success', 'Kategori baru berhasil ditambahkan.');
      }
      setNewCategoryName('');
      setNewCategoryDesc('');
    };

    // CRUD ARTIKEL
    const handleSaveArticle = (e, targetStatus) => {
      e.preventDefault();
      if (!articleForm.title.trim() || !articleForm.content.trim()) {
        showNotification('error', 'Judul dan isi artikel wajib diisi.');
        return;
      }
      const payload = {
        ...articleForm,
        status: targetStatus || articleForm.status,
        coverUrl: articleForm.coverUrl || 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1000&q=80'
      };

      if (editingArticle) {
        setArticles(prev => prev.map(a => (a.id === editingArticle.id ? { ...a, ...payload } : a)));
        addLog('Edit Artikel', `Memperbarui artikel "${payload.title}" (${payload.status})`);
        showNotification('success', payload.status === 'published' ? 'Artikel berhasil diterbitkan!' : 'Artikel disimpan sebagai draft.');
      } else {
        setArticles(prev => [{ ...payload, id: `art-${Date.now()}` }, ...prev]);
        addLog('Buat Artikel', `Membuat artikel "${payload.title}" (${payload.status})`);
        showNotification('success', payload.status === 'published' ? 'Artikel baru berhasil diterbitkan!' : 'Draft artikel tersimpan.');
      }
      setEditingArticle(null);
      setArticleForm({
        title: '',
        category: 'Tips Pemupukan Tanaman',
        author: currentUser?.fullName || 'Admin Kios Terang Tani',
        content: '',
        coverUrl: '',
        status: 'published',
        publishedAt: new Date().toISOString().split('T')[0]
      });
    };

    // CRUD GALERI
    const handleSaveGallery = (e) => {
      e.preventDefault();
      if (!galleryForm.imageUrl) {
        showNotification('error', 'Silakan unggah foto terlebih dahulu.');
        return;
      }
      if (editingGallery) {
        setGalleries(prev => prev.map(g => (g.id === editingGallery.id ? { ...g, ...galleryForm } : g)));
        addLog('Edit Galeri', `Memperbarui foto galeri: ${galleryForm.title}`);
        showNotification('success', 'Item galeri berhasil diperbarui.');
      } else {
        setGalleries(prev => [...prev, { ...galleryForm, id: `gal-${Date.now()}` }]);
        addLog('Tambah Galeri', `Menambahkan foto galeri: ${galleryForm.title}`);
        showNotification('success', 'Foto berhasil ditambahkan ke galeri!');
      }
      setEditingGallery(null);
      setGalleryForm({
        title: '',
        caption: '',
        category: 'Foto Toko',
        displayOrder: galleries.length + 2,
        imageUrl: ''
      });
    };

    const menuItems = [
      { id: 'overview', label: 'A. Dashboard Utama', icon: LayoutDashboard },
      { id: 'products', label: 'B. Manajemen Produk', icon: Package },
      { id: 'articles', label: 'C. Manajemen Artikel', icon: FileText },
      { id: 'gallery', label: 'D. Manajemen Galeri', icon: ImageIcon },
      { id: 'profile', label: 'E. Profil Toko & Hero', icon: Store },
      { id: 'contact', label: 'F. Kontak & Maps', icon: Contact },
      { id: 'website', label: 'G. Pengaturan Website', icon: Settings },
      { id: 'admins', label: 'H. Manajemen Admin', icon: Users },
    ];

    return (
      <div className="min-h-screen bg-slate-100 flex flex-col lg:flex-row">
        {/* SIDEBAR ADMIN */}
        <aside className="w-full lg:w-72 bg-emerald-950 text-white flex flex-col shrink-0 shadow-xl">
          <div className="p-5 border-b border-emerald-800/80 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-400 text-emerald-950 flex items-center justify-center font-black shadow">
                <Leaf className="w-6 h-6" />
              </div>
              <div>
                <h1 className="font-extrabold text-sm tracking-wide text-white">CMS TERANG TANI</h1>
                <span className="text-xs text-emerald-300 flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block"></span>
                  {currentUser?.role === 'superadmin' ? 'Super Admin' : 'Admin Pengelola'}
                </span>
              </div>
            </div>
          </div>

          <nav className="flex-1 p-3 space-y-1 overflow-x-auto lg:overflow-visible flex lg:flex-col">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const active = activeAdminTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveAdminTab(item.id)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition ${
                    active
                      ? 'bg-amber-400 text-emerald-950 shadow-md'
                      : 'text-emerald-100 hover:bg-emerald-900/80 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-emerald-800/80 space-y-2">
            <button
              onClick={() => setShowSqlModal(true)}
              className="w-full py-2 px-3 rounded-xl bg-emerald-900 hover:bg-emerald-800 text-emerald-200 text-xs font-semibold flex items-center justify-center gap-2 transition"
            >
              <Database className="w-4 h-4 text-amber-400" />
              Skema PostgreSQL & Supabase
            </button>
            <button
              onClick={() => setCurrentRoute('home')}
              className="w-full py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center justify-center gap-2 transition"
            >
              <Globe className="w-4 h-4" />
              Lihat Website Publik
            </button>
            <button
              onClick={handleLogout}
              className="w-full py-2 px-3 rounded-xl bg-red-600/90 hover:bg-red-600 text-white text-xs font-bold flex items-center justify-center gap-2 transition"
            >
              <LogOut className="w-4 h-4" />
              Keluar (Logout)
            </button>
          </div>
        </aside>

        {/* AREA KONTEN DASHBOARD */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          {/* Top Bar */}
          <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-200/80 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-extrabold text-slate-800">
                {menuItems.find(m => m.id === activeAdminTab)?.label}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500">
                Setiap perubahan yang disimpan otomatis terbarui di halaman publik Kios Terang Tani.
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs bg-emerald-50 border border-emerald-200 px-3.5 py-2 rounded-xl text-emerald-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Login sebagai: <strong>{currentUser?.email}</strong></span>
            </div>
          </div>

          {/* A. DASHBOARD UTAMA */}
          {activeAdminTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200/80 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase">Total Produk Pupuk</p>
                    <p className="text-3xl font-black text-emerald-800 mt-1">{products.length}</p>
                    <p className="text-xs text-emerald-600 mt-1">
                      {products.filter(p => p.isFeatured).length} Produk Unggulan
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <Package className="w-6 h-6" />
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200/80 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase">Total Artikel</p>
                    <p className="text-3xl font-black text-amber-600 mt-1">{articles.length}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      {publishedArticles.length} Terbit • {articles.length - publishedArticles.length} Draft
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
                    <FileText className="w-6 h-6" />
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200/80 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase">Total Kategori</p>
                    <p className="text-3xl font-black text-teal-700 mt-1">{categories.length}</p>
                    <p className="text-xs text-slate-500 mt-1">Kategori Katalog Aktif</p>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-teal-100 text-teal-700 flex items-center justify-center">
                    <Filter className="w-6 h-6" />
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200/80 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase">Total Foto Galeri</p>
                    <p className="text-3xl font-black text-indigo-700 mt-1">{galleries.length}</p>
                    <p className="text-xs text-slate-500 mt-1">Dokumentasi Kegiatan</p>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
                    <ImageIcon className="w-6 h-6" />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Produk Terbaru */}
                <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/80">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-bold text-slate-800">Produk Terbaru</h3>
                    <button
                      onClick={() => setActiveAdminTab('products')}
                      className="text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      Kelola →
                    </button>
                  </div>
                  <div className="space-y-3">
                    {products.slice(0, 4).map(p => (
                      <div key={p.id} className="flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50">
                        <img src={p.imageUrl} alt={p.name} className="w-11 h-11 rounded-lg object-cover bg-emerald-50 border" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-slate-800 truncate">{p.name}</p>
                          <p className="text-xs text-slate-500">{p.packaging} • {p.stockStatus}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Artikel Terbaru */}
                <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/80">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-bold text-slate-800">Artikel Terbaru</h3>
                    <button
                      onClick={() => setActiveAdminTab('articles')}
                      className="text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      Kelola →
                    </button>
                  </div>
                  <div className="space-y-3">
                    {articles.slice(0, 4).map(a => (
                      <div key={a.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-[11px] font-semibold text-emerald-700">{a.category}</span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                            a.status === 'published' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {a.status === 'published' ? 'Terbit' : 'Draft'}
                          </span>
                        </div>
                        <p className="text-sm font-bold text-slate-800 line-clamp-1">{a.title}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Ringkasan Aktivitas (activity_logs) */}
                <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/80">
                  <h3 className="font-bold text-slate-800 mb-4">Log Aktivitas Sistem</h3>
                  <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                    {activityLogs.slice(0, 8).map(log => (
                      <div key={log.id} className="border-l-2 border-emerald-600 pl-3 py-0.5">
                        <p className="text-xs font-bold text-slate-800">{log.action}</p>
                        <p className="text-xs text-slate-600">{log.details}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {new Date(log.createdAt).toLocaleString('id-ID')} • {log.adminEmail}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* B. MANAJEMEN PRODUK & KATEGORI */}
          {activeAdminTab === 'products' && (
            <div className="space-y-8">
              {/* Form Tambah / Edit Produk */}
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200/80">
                <h3 className="text-lg font-extrabold text-slate-800 mb-4 flex items-center gap-2">
                  <Package className="w-5 h-5 text-emerald-700" />
                  {editingProduct ? `Edit Produk: ${editingProduct.name}` : 'Tambah Produk Pupuk Baru'}
                </h3>

                <form onSubmit={handleSaveProduct} className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">Nama Pupuk *</label>
                    <input
                      type="text"
                      required
                      value={productForm.name}
                      onChange={e => setProductForm({ ...productForm, name: e.target.value })}
                      placeholder="Contoh: Pupuk NPK Phonska 15-15-15"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">Kategori Pupuk *</label>
                    <select
                      value={productForm.categoryId}
                      onChange={e => setProductForm({ ...productForm, categoryId: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 outline-none bg-white"
                    >
                      {categories.map(cat => (
                        <option key={cat.id} value={cat.id}>{cat.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">Informasi Kemasan *</label>
                    <input
                      type="text"
                      required
                      value={productForm.packaging}
                      onChange={e => setProductForm({ ...productForm, packaging: e.target.value })}
                      placeholder="Contoh: Karung 50 Kg / Kemasan 5 Kg"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">Harga (Rp) - Opsional</label>
                      <input
                        type="number"
                        value={productForm.price}
                        onChange={e => setProductForm({ ...productForm, price: e.target.value })}
                        placeholder="Kosongkan jika HET/RDKK"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">Status Ketersediaan</label>
                      <select
                        value={productForm.stockStatus}
                        onChange={e => setProductForm({ ...productForm, stockStatus: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 outline-none bg-white"
                      >
                        <option value="Tersedia">Tersedia</option>
                        <option value="Stok Terbatas">Stok Terbatas</option>
                        <option value="Sesuai Kuota RDKK">Sesuai Kuota RDKK</option>
                        <option value="Habis">Habis</option>
                      </select>
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-sm font-semibold text-slate-700 mb-1">Deskripsi & Manfaat Pupuk *</label>
                    <textarea
                      rows={3}
                      required
                      value={productForm.description}
                      onChange={e => setProductForm({ ...productForm, description: e.target.value })}
                      placeholder="Jelaskan kandungan unsur hara, kegunaan untuk tanaman, dan aturan pakai..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-600 outline-none"
                    />
                  </div>

                  {/* Upload Foto Produk Langsung dari Perangkat */}
                  <div className="md:col-span-2 bg-emerald-50/70 border-2 border-dashed border-emerald-300 rounded-2xl p-4">
                    <label className="block text-sm font-bold text-emerald-900 mb-2">
                      Upload Foto Produk (JPG, JPEG, PNG, WEBP - Kompresi Otomatis)
                    </label>
                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                      <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold shadow transition">
                        <Upload className="w-4 h-4" />
                        Pilih Foto dari Komputer / HP
                        <input
                          type="file"
                          accept="image/jpeg,image/jpg,image/png,image/webp"
                          onChange={(e) =>
                            handleSingleImageUpload(e, (url) => setProductForm({ ...productForm, imageUrl: url }))
                          }
                          className="hidden"
                        />
                      </label>
                      {productForm.imageUrl && (
                        <div className="flex items-center gap-3">
                          <img
                            src={productForm.imageUrl}
                            alt="Preview Produk"
                            className="w-16 h-16 rounded-xl object-cover border-2 border-emerald-600 shadow"
                          />
                          <button
                            type="button"
                            onClick={() => setProductForm({ ...productForm, imageUrl: '' })}
                            className="text-xs text-red-600 font-semibold hover:underline"
                          >
                            Hapus Foto
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-4 pt-2">
                    <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={productForm.isFeatured}
                        onChange={e => setProductForm({ ...productForm, isFeatured: e.target.checked })}
                        className="w-5 h-5 rounded text-emerald-600 focus:ring-emerald-500"
                      />
                      <span className="text-sm font-bold text-slate-700 flex items-center gap-1">
                        <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                        Tandai sebagai Produk Unggulan di Halaman Utama
                      </span>
                    </label>

                    <div className="flex items-center gap-3">
                      {editingProduct && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProduct(null);
                            setProductForm({
                              name: '',
                              categoryId: categories[0]?.id || '',
                              description: '',
                              packaging: 'Karung 50 Kg',
                              price: '',
                              stockStatus: 'Tersedia',
                              isFeatured: false,
                              imageUrl: ''
                            });
                          }}
                          className="px-4 py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-sm font-bold"
                        >
                          Batal Edit
                        </button>
                      )}
                      <button
                        type="submit"
                        className="px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold shadow-lg shadow-emerald-700/20 flex items-center gap-2"
                      >
                        <Check className="w-4 h-4" />
                        {editingProduct ? 'Simpan Perubahan Produk' : 'Simpan & Publikasikan Produk'}
                      </button>
                    </div>
                  </div>
                </form>
              </div>

              {/* Daftar Produk Terdaftar */}
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200/80">
                <h3 className="text-lg font-extrabold text-slate-800 mb-4">
                  Daftar Katalog Produk ({products.length})
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
                        <th className="py-3 px-2">Produk</th>
                        <th className="py-3 px-2">Kategori</th>
                        <th className="py-3 px-2">Kemasan & Harga</th>
                        <th className="py-3 px-2">Status</th>
                        <th className="py-3 px-2 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {products.map(prod => {
                        const catName = categories.find(c => c.id === prod.categoryId)?.name || 'Umum';
                        return (
                          <tr key={prod.id} className="hover:bg-slate-50/80">
                            <td className="py-3 px-2">
                              <div className="flex items-center gap-3">
                                <img src={prod.imageUrl} alt={prod.name} className="w-12 h-12 rounded-xl object-cover border bg-emerald-50 shrink-0" />
                                <div>
                                  <p className="font-bold text-slate-800 flex items-center gap-1.5">
                                    {prod.name}
                                    {prod.isFeatured && (
                                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                                        Unggulan
                                      </span>
                                    )}
                                  </p>
                                  <p className="text-xs text-slate-500 line-clamp-1 max-w-xs">{prod.description}</p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-2 font-medium text-emerald-800">{catName}</td>
                            <td className="py-3 px-2">
                              <p className="font-semibold text-slate-700">{prod.packaging}</p>
                              <p className="text-xs text-slate-500">{formatRupiah(prod.price)}</p>
                            </td>
                            <td className="py-3 px-2">
                              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                                {prod.stockStatus}
                              </span>
                            </td>
                            <td className="py-3 px-2 text-right space-x-2 whitespace-nowrap">
                              <button
                                onClick={() => {
                                  setEditingProduct(prod);
                                  setProductForm({
                                    name: prod.name,
                                    categoryId: prod.categoryId,
                                    description: prod.description,
                                    packaging: prod.packaging,
                                    price: prod.price ?? '',
                                    stockStatus: prod.stockStatus,
                                    isFeatured: prod.isFeatured,
                                    imageUrl: prod.imageUrl
                                  });
                                  window.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                                className="p-2 rounded-lg bg-amber-100 text-amber-800 hover:bg-amber-200 transition"
                                title="Edit Produk"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteProduct(prod)}
                                className="p-2 rounded-lg bg-red-100 text-red-700 hover:bg-red-200 transition"
                                title="Hapus Produk"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Kelola Kategori Produk */}
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200/80">
                <h3 className="text-lg font-extrabold text-slate-800 mb-4">
                  Manajemen Kategori Pupuk ({categories.length})
                </h3>
                <form onSubmit={handleSaveCategory} className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-5">
                  <input
                    type="text"
                    required
                    value={newCategoryName}
                    onChange={e => setNewCategoryName(e.target.value)}
                    placeholder="Nama Kategori Baru..."
                    className="px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none"
                  />
                  <input
                    type="text"
                    value={newCategoryDesc}
                    onChange={e => setNewCategoryDesc(e.target.value)}
                    placeholder="Deskripsi singkat kategori..."
                    className="px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm flex items-center justify-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    {editingCategoryId ? 'Update Kategori' : 'Tambah Kategori'}
                  </button>
                </form>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {categories.map(cat => (
                    <div key={cat.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex flex-col justify-between gap-2">
                      <div>
                        <p className="font-bold text-emerald-900 text-sm">{cat.name}</p>
                        <p className="text-xs text-slate-500 mt-1 line-clamp-2">{cat.description}</p>
                      </div>
                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200/70">
                        <button
                          onClick={() => {
                            setEditingCategoryId(cat.id);
                            setNewCategoryName(cat.name);
                            setNewCategoryDesc(cat.description || '');
                          }}
                          className="text-xs font-semibold text-amber-700 hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => {
                            setCategories(prev => prev.filter(c => c.id !== cat.id));
                            showNotification('success', `Kategori "${cat.name}" dihapus.`);
                          }}
                          className="text-xs font-semibold text-red-600 hover:underline"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* C. MANAJEMEN ARTIKEL */}
          {activeAdminTab === 'articles' && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200/80">
                <h3 className="text-lg font-extrabold text-slate-800 mb-4">
                  {editingArticle ? 'Edit Artikel Pertanian' : 'Tulis Informasi / Artikel Pertanian Baru'}
                </h3>
                <form onSubmit={(e) => handleSaveArticle(e, 'published')} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">Judul Artikel *</label>
                      <input
                        type="text"
                        required
                        value={articleForm.title}
                        onChange={e => setArticleForm({ ...articleForm, title: e.target.value })}
                        placeholder="Judul artikel edukasi atau pengumuman..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-1">Kategori</label>
                        <select
                          value={articleForm.category}
                          onChange={e => setArticleForm({ ...articleForm, category: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white outline-none"
                        >
                          <option>Informasi Seputar Pupuk</option>
                          <option>Tips Pemupukan Tanaman</option>
                          <option>Edukasi Pertanian</option>
                          <option>Informasi Produk</option>
                          <option>Berita & Pengumuman Toko</option>
                          <option>Informasi Pelayanan</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-1">Penulis</label>
                        <input
                          type="text"
                          value={articleForm.author}
                          onChange={e => setArticleForm({ ...articleForm, author: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">Isi Artikel *</label>
                    <textarea
                      rows={6}
                      required
                      value={articleForm.content}
                      onChange={e => setArticleForm({ ...articleForm, content: e.target.value })}
                      placeholder="Tuliskan isi informasi pertanian, panduan dosis pemupukan, atau pengumuman kios..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none"
                    />
                  </div>

                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-bold text-slate-700">Foto Sampul Artikel</p>
                      <p className="text-xs text-slate-500">Unggah foto dari komputer/HP (JPG, PNG, WEBP)</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <label className="cursor-pointer px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 hover:bg-emerald-800">
                        <Upload className="w-4 h-4" />
                        Upload Sampul
                        <input
                          type="file"
                          accept="image/jpeg,image/jpg,image/png,image/webp"
                          onChange={(e) =>
                            handleSingleImageUpload(e, (url) => setArticleForm({ ...articleForm, coverUrl: url }))
                          }
                          className="hidden"
                        />
                      </label>
                      {articleForm.coverUrl && (
                        <img src={articleForm.coverUrl} alt="Sampul" className="w-14 h-14 rounded-lg object-cover border" />
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                    {editingArticle && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingArticle(null);
                          setArticleForm({
                            title: '',
                            category: 'Tips Pemupukan Tanaman',
                            author: currentUser?.fullName || 'Admin',
                            content: '',
                            coverUrl: '',
                            status: 'published',
                            publishedAt: new Date().toISOString().split('T')[0]
                          });
                        }}
                        className="px-4 py-2.5 rounded-xl bg-slate-200 text-slate-700 text-sm font-bold"
                      >
                        Batal
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => handleSaveArticle(e, 'draft')}
                      className="px-4 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-sm font-bold"
                    >
                      Simpan sebagai Draft
                    </button>
                    <button
                      type="submit"
                      className="px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold shadow"
                    >
                      Terbitkan Artikel
                    </button>
                  </div>
                </form>
              </div>

              {/* Daftar Artikel */}
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200/80 space-y-3">
                <h3 className="text-lg font-extrabold text-slate-800 mb-2">Daftar Artikel ({articles.length})</h3>
                {articles.map(art => (
                  <div key={art.id} className="p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <img src={art.coverUrl} alt={art.title} className="w-16 h-16 rounded-xl object-cover shrink-0 border" />
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            art.status === 'published' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {art.status === 'published' ? 'Diterbitkan' : 'Draft'}
                          </span>
                          <span className="text-xs text-slate-500">{art.category} • {art.publishedAt}</span>
                        </div>
                        <h4 className="font-bold text-slate-800">{art.title}</h4>
                        <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">{art.content}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => {
                          setEditingArticle(art);
                          setArticleForm(art);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="px-3 py-1.5 rounded-lg bg-amber-100 text-amber-800 text-xs font-bold hover:bg-amber-200"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => {
                          setArticles(prev => prev.filter(a => a.id !== art.id));
                          showNotification('success', 'Artikel berhasil dihapus.');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-red-100 text-red-700 text-xs font-bold hover:bg-red-200"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* D. MANAJEMEN GALERI */}
          {activeAdminTab === 'gallery' && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200/80">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5 pb-4 border-b border-slate-100">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-800">Upload Foto Galeri</h3>
                    <p className="text-xs text-slate-500">Mendukung upload satuan dengan keterangan maupun banyak foto sekaligus.</p>
                  </div>
                  <label className="cursor-pointer px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-emerald-950 text-xs font-extrabold shadow flex items-center gap-2">
                    <Upload className="w-4 h-4" />
                    Upload Banyak Foto Sekaligus
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/jpg,image/png,image/webp"
                      onChange={handleBulkGalleryUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <form onSubmit={handleSaveGallery} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">Judul Foto *</label>
                    <input
                      type="text"
                      required
                      value={galleryForm.title}
                      onChange={e => setGalleryForm({ ...galleryForm, title: e.target.value })}
                      placeholder="Contoh: Aktivitas Pelayanan Petani"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">Kategori Dokumentasi</label>
                      <select
                        value={galleryForm.category}
                        onChange={e => setGalleryForm({ ...galleryForm, category: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white outline-none"
                      >
                        <option>Foto Toko</option>
                        <option>Produk Pupuk</option>
                        <option>Aktivitas Pelayanan</option>
                        <option>Kegiatan Pertanian</option>
                        <option>Dokumentasi Lainnya</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">Urutan Tampil</label>
                      <input
                        type="number"
                        value={galleryForm.displayOrder}
                        onChange={e => setGalleryForm({ ...galleryForm, displayOrder: Number(e.target.value) })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none"
                      />
                    </div>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-semibold text-slate-700 mb-1">Keterangan Foto</label>
                    <input
                      type="text"
                      value={galleryForm.caption}
                      onChange={e => setGalleryForm({ ...galleryForm, caption: e.target.value })}
                      placeholder="Deskripsi singkat mengenai foto ini..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none"
                    />
                  </div>
                  <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-4 bg-slate-50 p-4 rounded-xl border">
                    <div className="flex items-center gap-3">
                      <label className="cursor-pointer px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 hover:bg-emerald-800">
                        <Upload className="w-4 h-4" />
                        Pilih File Foto
                        <input
                          type="file"
                          accept="image/jpeg,image/jpg,image/png,image/webp"
                          onChange={(e) =>
                            handleSingleImageUpload(e, (url) => setGalleryForm({ ...galleryForm, imageUrl: url }))
                          }
                          className="hidden"
                        />
                      </label>
                      {galleryForm.imageUrl && (
                        <img src={galleryForm.imageUrl} alt="Preview" className="w-14 h-14 rounded-lg object-cover border" />
                      )}
                    </div>
                    <button
                      type="submit"
                      className="px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold"
                    >
                      {editingGallery ? 'Simpan Perubahan Galeri' : 'Simpan ke Galeri'}
                    </button>
                  </div>
                </form>
              </div>

              {/* Grid Galeri Admin */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {sortedGalleries.map(item => (
                  <div key={item.id} className="bg-white rounded-2xl overflow-hidden shadow-sm border border-slate-200 flex flex-col">
                    <div className="relative h-44 bg-slate-100">
                      <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/70 text-white text-[10px] font-bold">
                        Urutan #{item.displayOrder}
                      </span>
                    </div>
                    <div className="p-3.5 flex-1 flex flex-col justify-between">
                      <div>
                        <span className="text-[11px] font-bold text-emerald-700">{item.category}</span>
                        <h4 className="font-bold text-slate-800 text-sm mt-0.5">{item.title}</h4>
                        <p className="text-xs text-slate-500 mt-1 line-clamp-2">{item.caption}</p>
                      </div>
                      <div className="flex items-center justify-end gap-2 mt-3 pt-2 border-t">
                        <button
                          onClick={() => {
                            setEditingGallery(item);
                            setGalleryForm(item);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="text-xs font-bold text-amber-700 hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => {
                            setGalleries(prev => prev.filter(g => g.id !== item.id));
                            showNotification('success', 'Foto dihapus dari galeri.');
                          }}
                          className="text-xs font-bold text-red-600 hover:underline"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* E. PENGATURAN PROFIL TOKO & HERO IMAGE */}
          {activeAdminTab === 'profile' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setStoreProfile(profileDraft);
                addLog('Update Profil Toko', 'Memperbarui profil usaha & foto utama beranda');
                showNotification('success', 'Profil Kios Terang Tani & Foto Hero berhasil diperbarui!');
              }}
              className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200/80 space-y-5"
            >
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5">
                <h4 className="font-bold text-emerald-900 mb-2 flex items-center gap-2">
                  <ImageIcon className="w-5 h-5 text-emerald-700" />
                  Foto Utama Beranda (Hero Section)
                </h4>
                <p className="text-xs text-emerald-800 mb-3">
                  Anda dapat mengunggah foto baru langsung dari perangkat atau mengembalikan ke foto default Google Drive Kios Terang Tani.
                </p>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                  <img
                    src={profileDraft.heroImageUrl || DEFAULT_GDRIVE_HERO}
                    onError={(e) => { e.currentTarget.src = FALLBACK_FARM_HERO; }}
                    alt="Hero Preview"
                    className="w-48 h-28 rounded-xl object-cover border-2 border-emerald-600 shadow"
                  />
                  <div className="space-y-2">
                    <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow">
                      <Upload className="w-4 h-4" />
                      Ganti Foto Utama Beranda (Upload)
                      <input
                        type="file"
                        accept="image/jpeg,image/jpg,image/png,image/webp"
                        onChange={(e) =>
                          handleSingleImageUpload(e, (url) => setProfileDraft({ ...profileDraft, heroImageUrl: url }))
                        }
                        className="hidden"
                      />
                    </label>
                    <div>
                      <button
                        type="button"
                        onClick={() => setProfileDraft({ ...profileDraft, heroImageUrl: DEFAULT_GDRIVE_HERO })}
                        className="text-xs font-semibold text-emerald-800 hover:underline"
                      >
                        Reset ke Foto Google Drive Awal
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Nama Usaha</label>
                <input
                  type="text"
                  required
                  value={profileDraft.storeName}
                  onChange={e => setProfileDraft({ ...profileDraft, storeName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Deskripsi Singkat Usaha</label>
                <textarea
                  rows={3}
                  required
                  value={profileDraft.shortDescription}
                  onChange={e => setProfileDraft({ ...profileDraft, shortDescription: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Informasi Pelayanan</label>
                  <textarea
                    rows={3}
                    value={profileDraft.serviceInfo}
                    onChange={e => setProfileDraft({ ...profileDraft, serviceInfo: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Komitmen Terhadap Kebutuhan Petani</label>
                  <textarea
                    rows={3}
                    value={profileDraft.farmerCommitment}
                    onChange={e => setProfileDraft({ ...profileDraft, farmerCommitment: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Visi Usaha</label>
                  <textarea
                    rows={3}
                    value={profileDraft.vision}
                    onChange={e => setProfileDraft({ ...profileDraft, vision: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Misi Usaha</label>
                  <textarea
                    rows={3}
                    value={profileDraft.mission}
                    onChange={e => setProfileDraft({ ...profileDraft, mission: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="px-6 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm shadow"
              >
                Simpan Profil Usaha
              </button>
            </form>
          )}

          {/* F. PENGATURAN KONTAK & MEDIA SOSIAL */}
          {activeAdminTab === 'contact' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setContactSettings(contactDraft);
                addLog('Update Kontak & Maps', 'Memperbarui informasi kontak, jam operasional, dan media sosial');
                showNotification('success', 'Pengaturan kontak & media sosial berhasil disimpan!');
              }}
              className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200/80 space-y-5"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Nomor Telepon Toko</label>
                  <input
                    type="text"
                    value={contactDraft.phone}
                    onChange={e => setContactDraft({ ...contactDraft, phone: e.target.value })}
                    placeholder="Kosongkan jika belum ada (tidak akan menampilkan nomor palsu)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Nomor WhatsApp (Contoh: 08123456789)</label>
                  <input
                    type="text"
                    value={contactDraft.whatsapp}
                    onChange={e => setContactDraft({ ...contactDraft, whatsapp: e.target.value })}
                    placeholder="Digunakan untuk tombol Pesan via WhatsApp"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Alamat Lengkap Toko</label>
                <input
                  type="text"
                  required
                  value={contactDraft.address}
                  onChange={e => setContactDraft({ ...contactDraft, address: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Tautan Google Maps</label>
                  <input
                    type="url"
                    required
                    value={contactDraft.mapsLink}
                    onChange={e => setContactDraft({ ...contactDraft, mapsLink: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Jam Operasional Toko</label>
                  <input
                    type="text"
                    value={contactDraft.operatingHours}
                    onChange={e => setContactDraft({ ...contactDraft, operatingHours: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none"
                  />
                </div>
              </div>

              <div className="border-t pt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-3 p-4 rounded-xl bg-slate-50 border">
                  <p className="font-bold text-slate-800 text-sm">Akun Facebook</p>
                  <input
                    type="text"
                    value={contactDraft.facebookName}
                    onChange={e => setContactDraft({ ...contactDraft, facebookName: e.target.value })}
                    placeholder="Nama Halaman Facebook"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <input
                    type="url"
                    value={contactDraft.facebookUrl}
                    onChange={e => setContactDraft({ ...contactDraft, facebookUrl: e.target.value })}
                    placeholder="https://facebook.com/..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>

                <div className="space-y-3 p-4 rounded-xl bg-slate-50 border">
                  <p className="font-bold text-slate-800 text-sm">Akun Instagram</p>
                  <input
                    type="text"
                    value={contactDraft.instagramName}
                    onChange={e => setContactDraft({ ...contactDraft, instagramName: e.target.value })}
                    placeholder="@username_instagram"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <input
                    type="url"
                    value={contactDraft.instagramUrl}
                    onChange={e => setContactDraft({ ...contactDraft, instagramUrl: e.target.value })}
                    placeholder="https://instagram.com/..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="px-6 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm shadow"
              >
                Simpan Pengaturan Kontak
              </button>
            </form>
          )}

          {/* G. PENGATURAN WEBSITE & KONEKSI SUPABASE */}
          {activeAdminTab === 'website' && (
            <div className="space-y-6">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setWebsiteSettings(websiteDraft);
                  addLog('Update Pengaturan Website', 'Memperbarui judul website, slogan, banner promosi, dan footer');
                  showNotification('success', 'Pengaturan tampilan website berhasil disimpan!');
                }}
                className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200/80 space-y-4"
              >
                <h3 className="text-lg font-extrabold text-slate-800">Identitas & Banner Website</h3>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Judul Website (SEO Title)</label>
                  <input
                    type="text"
                    value={websiteDraft.siteTitle}
                    onChange={e => setWebsiteDraft({ ...websiteDraft, siteTitle: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Slogan Utama Hero Section</label>
                  <input
                    type="text"
                    value={websiteDraft.slogan}
                    onChange={e => setWebsiteDraft({ ...websiteDraft, slogan: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none"
                  />
                </div>
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3">
                  <label className="flex items-center gap-2 font-bold text-sm text-amber-950 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={websiteDraft.promoBannerActive}
                      onChange={e => setWebsiteDraft({ ...websiteDraft, promoBannerActive: e.target.checked })}
                      className="w-4 h-4"
                    />
                    Aktifkan Banner Pengumuman / Promosi di Bagian Atas
                  </label>
                  <input
                    type="text"
                    value={websiteDraft.promoBannerText}
                    onChange={e => setWebsiteDraft({ ...websiteDraft, promoBannerText: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-lg border border-amber-300 bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-1">Catatan Kaki (Footer Information)</label>
                  <textarea
                    rows={2}
                    value={websiteDraft.footerNote}
                    onChange={e => setWebsiteDraft({ ...websiteDraft, footerNote: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm"
                >
                  Simpan Pengaturan Website
                </button>
              </form>

              {/* Konfigurasi Backend Supabase */}
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200/80 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-800 flex items-center gap-2">
                      <Database className="w-5 h-5 text-emerald-700" />
                      Integrasi Cloud Backend (Supabase PostgreSQL & Storage)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Hubungkan proyek Supabase Anda untuk sinkronisasi cloud multi-perangkat secara real-time.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSqlModal(true)}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
                  >
                    Lihat Script SQL Tabel & RLS
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Supabase Project URL</label>
                    <input
                      type="url"
                      value={supabaseConfig.url}
                      onChange={e => setSupabaseConfig({ ...supabaseConfig, url: e.target.value })}
                      placeholder="https://xyzcompany.supabase.co"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Supabase Anon Public Key</label>
                    <input
                      type="password"
                      value={supabaseConfig.anonKey}
                      onChange={e => setSupabaseConfig({ ...supabaseConfig, anonKey: e.target.value })}
                      placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..."
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!supabaseConfig.url || !supabaseConfig.anonKey) {
                      showNotification('error', 'Masukkan URL dan Anon Key Supabase terlebih dahulu.');
                      return;
                    }
                    setSupabaseConfig({ ...supabaseConfig, connected: true });
                    showNotification('success', 'Konfigurasi Supabase berhasil disimpan!');
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-100 text-emerald-900 font-bold text-xs hover:bg-emerald-200"
                >
                  Simpan Kredensial Supabase
                </button>
              </div>
            </div>
          )}

          {/* H. MANAJEMEN ADMIN (ROLE-BASED ACCESS CONTROL) */}
          {activeAdminTab === 'admins' && (
            <div className="space-y-6">
              {/* Ubah Email & Password Akun Saat Ini */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setAdmins(prev =>
                    prev.map(a =>
                      a.id === currentUser.id
                        ? {
                            ...a,
                            email: changePassForm.newEmail || a.email,
                            passwordHash: changePassForm.newPassword || a.passwordHash
                          }
                        : a
                    )
                  );
                  const updatedUser = { ...currentUser, email: changePassForm.newEmail || currentUser.email };
                  setCurrentUser(updatedUser);
                  localStorage.setItem('ktt_sessionUser', JSON.stringify(updatedUser));
                  setChangePassForm({ ...changePassForm, newPassword: '' });
                  addLog('Update Keamanan Akun', `Memperbarui kredensial login (${updatedUser.email})`);
                  showNotification('success', 'Email / Password admin berhasil diperbarui!');
                }}
                className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200/80 space-y-4"
              >
                <h3 className="text-lg font-extrabold text-slate-800 flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-emerald-700" />
                  Ubah Email & Password Akun Anda
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Email Admin</label>
                    <input
                      type="email"
                      required
                      value={changePassForm.newEmail}
                      onChange={e => setChangePassForm({ ...changePassForm, newEmail: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Password Baru (Kosongkan jika tetap)</label>
                    <input
                      type="password"
                      value={changePassForm.newPassword}
                      onChange={e => setChangePassForm({ ...changePassForm, newPassword: e.target.value })}
                      placeholder="Masukkan password baru..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold"
                >
                  Simpan Perubahan Akun
                </button>
              </form>

              {/* Tambah Akun Admin Baru (Khusus Superadmin) */}
              {currentUser?.role === 'superadmin' && (
                <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200/80 space-y-4">
                  <h3 className="text-lg font-extrabold text-slate-800">Tambah Akun Pengelola Baru (Hak Akses Superadmin)</h3>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (admins.some(a => a.email.toLowerCase() === newAdminForm.email.toLowerCase())) {
                        showNotification('error', 'Email sudah terdaftar.');
                        return;
                      }
                      const created = {
                        id: `admin-${Date.now()}`,
                        fullName: newAdminForm.fullName,
                        email: newAdminForm.email,
                        passwordHash: newAdminForm.password,
                        role: newAdminForm.role,
                        createdAt: new Date().toISOString()
                      };
                      setAdmins(prev => [...prev, created]);
                      addLog('Tambah Admin', `Menambahkan akun ${created.email} (${created.role})`);
                      setNewAdminForm({ fullName: '', email: '', password: '', role: 'admin' });
                      showNotification('success', 'Akun admin baru berhasil dibuat!');
                    }}
                    className="grid grid-cols-1 md:grid-cols-4 gap-3"
                  >
                    <input
                      type="text"
                      required
                      placeholder="Nama Lengkap"
                      value={newAdminForm.fullName}
                      onChange={e => setNewAdminForm({ ...newAdminForm, fullName: e.target.value })}
                      className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                    <input
                      type="email"
                      required
                      placeholder="Email Admin"
                      value={newAdminForm.email}
                      onChange={e => setNewAdminForm({ ...newAdminForm, email: e.target.value })}
                      className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                    <input
                      type="password"
                      required
                      placeholder="Password Awal"
                      value={newAdminForm.password}
                      onChange={e => setNewAdminForm({ ...newAdminForm, password: e.target.value })}
                      className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-emerald-950 font-bold text-sm"
                    >
                      + Tambah Admin
                    </button>
                  </form>

                  <div className="divide-y pt-2">
                    {admins.map(adm => (
                      <div key={adm.id} className="py-3 flex items-center justify-between">
                        <div>
                          <p className="font-bold text-slate-800 text-sm">{adm.fullName}</p>
                          <p className="text-xs text-slate-500">{adm.email} • Role: <strong className="uppercase">{adm.role}</strong></p>
                        </div>
                        {adm.id !== currentUser.id && (
                          <button
                            onClick={() => {
                              setAdmins(prev => prev.filter(a => a.id !== adm.id));
                              showNotification('success', 'Akun admin dihapus.');
                            }}
                            className="text-xs font-bold text-red-600 hover:underline"
                          >
                            Hapus Akses
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </main>

        {/* MODAL SKEMA SQL SUPABASE */}
        {showSqlModal && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-slate-900 text-slate-100 rounded-2xl max-w-3xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-slate-700">
              <div className="p-4 border-b border-slate-800 flex items-center justify-between">
                <h3 className="font-bold text-amber-400 flex items-center gap-2">
                  <Database className="w-5 h-5" />
                  Skema Database PostgreSQL & Kebijakan RLS (Supabase)
                </h3>
                <button onClick={() => setShowSqlModal(false)} className="p-1 hover:bg-slate-800 rounded-lg">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <pre className="p-4 text-xs font-mono overflow-auto text-emerald-300 flex-1 leading-relaxed">
                {SUPABASE_SQL_SCHEMA}
              </pre>
              <div className="p-4 border-t border-slate-800 flex justify-end gap-3">
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(SUPABASE_SQL_SCHEMA);
                    showNotification('success', 'Script SQL berhasil disalin ke clipboard!');
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                >
                  Salin Script SQL
                </button>
                <button
                  onClick={() => setShowSqlModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-700 text-white text-xs font-bold"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  // ============================================================================
  // HALAMAN 404 NOT FOUND
  // ============================================================================
  if (currentRoute === '404') {
    return (
      <div className="min-h-screen bg-emerald-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-20 h-20 rounded-3xl bg-emerald-800 text-amber-400 flex items-center justify-center mb-6 shadow-xl">
          <Leaf className="w-10 h-10" />
        </div>
        <h1 className="text-6xl font-black text-emerald-900">404</h1>
        <h2 className="text-2xl font-bold text-slate-800 mt-2">Halaman Tidak Ditemukan</h2>
        <p className="text-slate-600 max-w-md mt-2">
          Maaf, halaman yang Anda cari tidak tersedia atau telah dipindahkan.
        </p>
        <button
          onClick={() => setCurrentRoute('home')}
          className="mt-6 px-6 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold shadow-lg"
        >
          Kembali ke Beranda Kios Terang Tani
        </button>
      </div>
    );
  }

  // ============================================================================
  // ROUTING HALAMAN ADMIN
  // ============================================================================
  if (currentRoute === 'admin-login') {
    return (
      <>
        {toast && (
          <div className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-xl shadow-xl text-white text-sm font-bold flex items-center gap-2 ${
            toast.type === 'error' ? 'bg-red-600' : 'bg-emerald-700'
          }`}>
            {toast.type === 'error' ? <AlertCircle className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5" />}
            {toast.message}
          </div>
        )}
        <AdminLoginView />
      </>
    );
  }

  if (currentRoute === 'admin-dashboard' && currentUser) {
    return (
      <>
        {toast && (
          <div className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-xl shadow-xl text-white text-sm font-bold flex items-center gap-2 ${
            toast.type === 'error' ? 'bg-red-600' : 'bg-emerald-700'
          }`}>
            {toast.type === 'error' ? <AlertCircle className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5" />}
            {toast.message}
          </div>
        )}
        <AdminDashboardView />
      </>
    );
  }

  // ============================================================================
  // HALAMAN UTAMA PUBLIK (STOREFRONT KIOS TERANG TANI)
  // ============================================================================
  const waGeneralUrl = getWhatsAppUrl();

  return (
    <div className="min-h-screen bg-white text-slate-800 font-sans selection:bg-emerald-200 selection:text-emerald-950">
      {/* NOTIFIKASI TOAST */}
      {toast && (
        <div className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-xl shadow-2xl text-white text-sm font-bold flex items-center gap-2 ${
          toast.type === 'error' ? 'bg-red-600' : 'bg-emerald-700'
        }`}>
          {toast.type === 'error' ? <AlertCircle className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5" />}
          {toast.message}
        </div>
      )}

      {/* BANNER PENGUMUMAN / PROMOSI ATAS */}
      {websiteSettings.promoBannerActive && websiteSettings.promoBannerText && (
        <div className="bg-amber-400 text-emerald-950 text-xs sm:text-sm font-bold py-2 px-4 text-center border-b border-amber-500/40">
          <div className="max-w-7xl mx-auto flex items-center justify-center gap-2">
            <Sparkles className="w-4 h-4 shrink-0 text-emerald-900" />
            <span>{websiteSettings.promoBannerText}</span>
          </div>
        </div>
      )}

      {/* ====================================================================
          1. HEADER IDENTITAS KEMENTERIAN PERTANIAN & PUPUK INDONESIA
         ==================================================================== */}
      <header className="bg-white border-b border-emerald-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-4">
            {/* Tiga Identitas Visual Sektor Pertanian */}
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 sm:gap-5">
              {/* A. Logo Kementerian Pertanian RI */}
              <div className="flex items-center gap-2.5">
                <img
                  src={KEMENTAN_LOGO}
                  alt="Logo Kementerian Pertanian Republik Indonesia"
                  className="h-11 sm:h-13 w-auto object-contain"
                />
                {/* B. Tulisan Identitas */}
                <div className="leading-tight border-r border-slate-200 pr-3 sm:pr-5">
                  <p className="text-[11px] sm:text-xs font-extrabold tracking-wider text-emerald-900 uppercase">
                    KEMENTERIAN PERTANIAN
                  </p>
                  <p className="text-[11px] sm:text-xs font-extrabold tracking-wider text-emerald-700 uppercase">
                    REPUBLIK INDONESIA
                  </p>
                </div>
              </div>

              {/* C. Logo Pupuk Indonesia (Persero) */}
              <div className="flex items-center">
                <img
                  src={PUPUK_INDONESIA_LOGO}
                  alt="Logo Pupuk Indonesia (Persero)"
                  className="h-9 sm:h-11 w-auto object-contain"
                />
              </div>
            </div>

            {/* Identitas Utama KIOS TERANG TANI */}
            <div className="flex items-center gap-3 text-center sm:text-right">
              <div className="hidden sm:flex w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-700 to-emerald-900 text-amber-300 items-center justify-center shadow-md">
                <Leaf className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-lg sm:text-2xl font-black tracking-tight text-emerald-950">
                  {storeProfile.storeName}
                </h1>
                <p className="text-xs font-medium text-emerald-700 flex items-center justify-center sm:justify-end gap-1">
                  <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  Cikedung Lor, Kec. Cikedung, Kab. Indramayu
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* ====================================================================
            2. NAVIGASI UTAMA STICKY
           ==================================================================== */}
        <nav className="sticky top-0 z-40 bg-emerald-900 text-white shadow-lg border-t border-emerald-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-14">
              {/* Brand Mini Mobile */}
              <div className="flex items-center gap-2 lg:hidden">
                <Leaf className="w-5 h-5 text-amber-400" />
                <span className="font-extrabold text-sm tracking-wide">{storeProfile.storeName}</span>
              </div>

              {/* Menu Desktop */}
              <div className="hidden lg:flex items-center space-x-1">
                {[
                  { label: 'Beranda', id: 'beranda' },
                  { label: 'Profil Kami', id: 'profil' },
                  { label: 'Produk Pupuk', id: 'produk' },
                  { label: 'Informasi Pertanian', id: 'informasi' },
                  { label: 'Galeri', id: 'galeri' },
                  { label: 'Hubungi Kami', id: 'kontak' },
                ].map((nav) => (
                  <button
                    key={nav.id}
                    onClick={() => navigateToSection(nav.id)}
                    className="px-4 py-2 rounded-xl text-sm font-semibold text-emerald-50 hover:bg-emerald-800 hover:text-amber-300 transition"
                  >
                    {nav.label}
                  </button>
                ))}
              </div>

              {/* Tombol Login Admin & Mobile Hamburger */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentRoute(currentUser ? 'admin-dashboard' : 'admin-login')}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs sm:text-sm font-extrabold shadow transition flex items-center gap-1.5"
                >
                  <Lock className="w-3.5 h-3.5" />
                  {currentUser ? 'Dashboard Admin' : 'Login Admin'}
                </button>

                <button
                  onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                  className="lg:hidden p-2 rounded-xl text-emerald-100 hover:bg-emerald-800"
                  aria-label="Buka Menu"
                >
                  {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                </button>
              </div>
            </div>
          </div>

          {/* Menu Dropdown Mobile */}
          {mobileMenuOpen && (
            <div className="lg:hidden bg-emerald-950 border-t border-emerald-800 px-4 py-3 space-y-1">
              {[
                { label: 'Beranda', id: 'beranda' },
                { label: 'Profil Kami', id: 'profil' },
                { label: 'Produk Pupuk', id: 'produk' },
                { label: 'Informasi Pertanian', id: 'informasi' },
                { label: 'Galeri', id: 'galeri' },
                { label: 'Hubungi Kami', id: 'kontak' },
              ].map((nav) => (
                <button
                  key={nav.id}
                  onClick={() => navigateToSection(nav.id)}
                  className="block w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-emerald-100 hover:bg-emerald-900 hover:text-amber-300"
                >
                  {nav.label}
                </button>
              ))}
            </div>
          )}
        </nav>
      </header>

      {/* ====================================================================
          3. HERO SECTION / TAMPILAN UTAMA
         ==================================================================== */}
      <section id="beranda" className="relative min-h-[540px] sm:min-h-[600px] flex items-center overflow-hidden bg-emerald-950">
        {/* Background Foto Utama dari Google Drive / Upload Admin */}
        <img
          src={heroImgSrc}
          onError={() => {
            if (heroImgSrc !== FALLBACK_FARM_HERO) {
              setHeroImgSrc(FALLBACK_FARM_HERO);
            }
          }}
          alt="Pertanian Kios Terang Tani Cikedung Lor Indramayu"
          className="absolute inset-0 w-full h-full object-cover object-center scale-105 transition-transform duration-1000"
        />

        {/* Overlay Hijau Pertanian Transparan & Elegan */}
        <div className="absolute inset-0 bg-gradient-to-r from-emerald-950/92 via-emerald-900/80 to-emerald-900/45" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 w-full">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 text-xs sm:text-sm font-bold mb-6 backdrop-blur-sm">
              <Leaf className="w-4 h-4 text-amber-400" />
              <span>Sarana Produksi Pertanian • Cikedung Lor, Indramayu</span>
            </div>

            <h2 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white leading-tight tracking-tight">
              SELAMAT DATANG DI{' '}
              <span className="text-amber-400 block sm:inline">{storeProfile.storeName}</span>
            </h2>

            <p className="mt-5 text-base sm:text-xl text-emerald-50/95 font-medium leading-relaxed max-w-2xl">
              {websiteSettings.slogan}
            </p>

            {/* Tombol CTA Utama */}
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                onClick={() => navigateToSection('produk')}
                className="px-7 py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-emerald-950 font-extrabold text-sm sm:text-base shadow-xl shadow-amber-400/20 transition transform hover:-translate-y-0.5 flex items-center gap-2"
              >
                <ShoppingBag className="w-5 h-5" />
                Lihat Produk
              </button>

              <button
                onClick={() => navigateToSection('kontak')}
                className="px-7 py-3.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white border border-white/30 backdrop-blur-md font-bold text-sm sm:text-base transition flex items-center gap-2"
              >
                <MapPin className="w-5 h-5 text-amber-300" />
                Hubungi Kami
              </button>
            </div>

            {/* Ringkasan Keunggulan Cepat */}
            <div className="mt-12 grid grid-cols-2 sm:grid-cols-3 gap-4 pt-8 border-t border-white/15">
              <div>
                <p className="text-amber-400 font-black text-lg sm:text-2xl">{products.length}+ Jenis</p>
                <p className="text-emerald-100 text-xs sm:text-sm">Pilihan Pupuk Pertanian</p>
              </div>
              <div>
                <p className="text-amber-400 font-black text-lg sm:text-2xl">Terpercaya</p>
                <p className="text-emerald-100 text-xs sm:text-sm">Melayani Petani Cikedung</p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <p className="text-amber-400 font-black text-lg sm:text-2xl">Konsultasi</p>
                <p className="text-emerald-100 text-xs sm:text-sm">Edukasi Pemupukan Tepat</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          4. PROFIL KIOS TERANG TANI
         ==================================================================== */}
      <section id="profil" className="py-16 sm:py-24 bg-gradient-to-b from-emerald-50/70 to-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <span className="text-xs font-extrabold uppercase tracking-widest text-emerald-700 bg-emerald-100 px-3.5 py-1.5 rounded-full">
              Tentang Usaha Kami
            </span>
            <h2 className="mt-3 text-3xl sm:text-4xl font-black text-emerald-950">
              Profil {storeProfile.storeName}
            </h2>
            <p className="mt-4 text-slate-600 text-base sm:text-lg leading-relaxed">
              {storeProfile.shortDescription}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">
            {/* Informasi Pelayanan & Komitmen */}
            <div className="space-y-6">
              <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-emerald-100 hover:shadow-md transition">
                <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center mb-4">
                  <Store className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-extrabold text-emerald-950 mb-2">Informasi Pelayanan</h3>
                <p className="text-slate-600 leading-relaxed text-sm sm:text-base">
                  {storeProfile.serviceInfo}
                </p>
              </div>

              <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-emerald-100 hover:shadow-md transition">
                <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center mb-4">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-extrabold text-emerald-950 mb-2">Komitmen Terhadap Petani</h3>
                <p className="text-slate-600 leading-relaxed text-sm sm:text-base">
                  {storeProfile.farmerCommitment}
                </p>
              </div>
            </div>

            {/* Visi & Misi Usaha */}
            <div className="bg-emerald-900 text-white rounded-3xl p-6 sm:p-10 shadow-xl flex flex-col justify-between relative overflow-hidden">
              <div className="absolute -right-12 -bottom-12 w-56 h-56 rounded-full bg-amber-400/10 pointer-events-none" />
              <div>
                <span className="inline-block px-3 py-1 rounded-full bg-amber-400 text-emerald-950 text-xs font-extrabold uppercase tracking-wider mb-4">
                  Visi & Misi Usaha
                </span>
                <h3 className="text-2xl font-extrabold text-amber-300 mb-3">Visi Kami</h3>
                <p className="text-emerald-50/95 leading-relaxed mb-8 text-sm sm:text-base">
                  "{storeProfile.vision}"
                </p>

                <h3 className="text-2xl font-extrabold text-amber-300 mb-3">Misi Kami</h3>
                <div className="space-y-2.5 text-emerald-50/95 text-sm sm:text-base whitespace-pre-line leading-relaxed">
                  {storeProfile.mission}
                </div>
              </div>

              <div className="mt-8 pt-6 border-t border-emerald-800 flex items-center gap-3 text-xs text-emerald-200">
                <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Lokasi: {contactSettings.address}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          5. KATEGORI PRODUK & 6. PRODUK UNGGULAN & 7. KATALOG SELURUH PRODUK
         ==================================================================== */}
      <section id="produk" className="py-16 sm:py-24 bg-white border-t border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <span className="text-xs font-extrabold uppercase tracking-widest text-emerald-700 bg-emerald-100 px-3.5 py-1.5 rounded-full">
              Katalog Sarana Pertanian
            </span>
            <h2 className="mt-3 text-3xl sm:text-4xl font-black text-emerald-950">
              Katalog Produk Pupuk
            </h2>
            <p className="mt-3 text-slate-600 text-base">
              Temukan beragam kebutuhan pupuk pertanian sesuai fase pertumbuhan tanaman dan kondisi lahan Anda.
            </p>
          </div>

          {/* 5. Pilihan Kategori Produk */}
          <div className="mb-10">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
                Kategori Pupuk ({categories.length})
              </h3>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setSelectedCategory('all')}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
                  selectedCategory === 'all'
                    ? 'bg-emerald-800 text-white shadow-md'
                    : 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                }`}
              >
                Semua Kategori ({products.length})
              </button>
              {categories.map(cat => {
                const count = products.filter(p => p.categoryId === cat.id).length;
                return (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition ${
                      selectedCategory === cat.id
                        ? 'bg-emerald-800 text-white shadow-md'
                        : 'bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-800'
                    }`}
                  >
                    {cat.name} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bilah Pencarian & Pengurutan */}
          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 mb-10 flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Cari nama pupuk, kandungan, atau kemasan..."
                className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-emerald-600 outline-none text-sm"
              />
            </div>

            <div className="flex items-center gap-2">
              <ArrowUpDown className="w-4 h-4 text-slate-500 shrink-0" />
              <select
                value={sortBy}
                onChange={e => setSortBy(e.target.value)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 outline-none"
              >
                <option value="featured">Urutkan: Produk Unggulan</option>
                <option value="newest">Urutkan: Produk Terbaru</option>
                <option value="name-asc">Urutkan: Nama (A - Z)</option>
                <option value="price-asc">Urutkan: Harga Terendah</option>
              </select>
            </div>
          </div>

          {/* Grid Kartu Produk (Product Cards) */}
          {filteredProducts.length === 0 ? (
            <div className="text-center py-16 bg-slate-50 rounded-3xl border border-dashed border-slate-300">
              <Package className="w-12 h-12 text-slate-400 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-slate-700">Produk Tidak Ditemukan</h3>
              <p className="text-sm text-slate-500 mt-1">Coba kata kunci pencarian lain atau pilih kategori "Semua Kategori".</p>
              <button
                onClick={() => { setSearchQuery(''); setSelectedCategory('all'); }}
                className="mt-4 px-5 py-2 rounded-xl bg-emerald-700 text-white text-sm font-bold"
              >
                Reset Pencarian
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
              {filteredProducts.map(product => {
                const categoryObj = categories.find(c => c.id === product.categoryId);
                const prodWaUrl = getWhatsAppUrl(
                  `Halo Kios Terang Tani, saya ingin bertanya/memesan produk:\n*${product.name}*\nKemasan: ${product.packaging}`
                );

                return (
                  <div
                    key={product.id}
                    className="group bg-white rounded-3xl border border-slate-200/90 overflow-hidden shadow-sm hover:shadow-xl hover:border-emerald-300 transition-all duration-300 flex flex-col"
                  >
                    {/* Foto Produk */}
                    <div className="relative h-56 bg-emerald-50 overflow-hidden">
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                        {product.isFeatured && (
                          <span className="px-2.5 py-1 rounded-full bg-amber-400 text-emerald-950 text-xs font-extrabold shadow flex items-center gap-1">
                            <Star className="w-3 h-3 fill-emerald-950" />
                            Unggulan
                          </span>
                        )}
                        <span className="px-2.5 py-1 rounded-full bg-emerald-900/90 text-white text-xs font-bold backdrop-blur-sm">
                          {categoryObj?.name || 'Pupuk'}
                        </span>
                      </div>

                      <span className={`absolute bottom-3 right-3 px-2.5 py-1 rounded-lg text-xs font-bold shadow ${
                        product.stockStatus === 'Habis'
                          ? 'bg-red-600 text-white'
                          : 'bg-white/95 text-emerald-800'
                      }`}>
                        {product.stockStatus}
                      </span>
                    </div>

                    {/* Konten Kartu Produk */}
                    <div className="p-6 flex-1 flex flex-col justify-between">
                      <div>
                        <h3 className="text-lg font-extrabold text-slate-900 group-hover:text-emerald-800 transition">
                          {product.name}
                        </h3>
                        <p className="text-xs font-semibold text-emerald-700 mt-1">
                          Kemasan: {product.packaging}
                        </p>
                        <p className="text-sm text-slate-600 mt-3 line-clamp-2 leading-relaxed">
                          {product.description}
                        </p>
                      </div>

                      <div className="mt-6 pt-4 border-t border-slate-100">
                        <div className="flex items-center justify-between mb-4">
                          <span className="text-xs text-slate-500">Estimasi Harga</span>
                          <span className="text-base font-black text-emerald-900">
                            {formatRupiah(product.price)}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            onClick={() => setSelectedProductModal(product)}
                            className="py-2.5 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold transition flex items-center justify-center gap-1.5"
                          >
                            <Eye className="w-4 h-4" />
                            Detail Produk
                          </button>

                          {prodWaUrl ? (
                            <a
                              href={prodWaUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="py-2.5 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow transition flex items-center justify-center gap-1.5"
                            >
                              <MessageCircle className="w-4 h-4" />
                              Pesan WhatsApp
                            </a>
                          ) : (
                            <button
                              onClick={() => navigateToSection('kontak')}
                              className="py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-bold transition flex items-center justify-center gap-1.5"
                            >
                              <MapPin className="w-4 h-4" />
                              Kunjungi Kios
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ====================================================================
          8. INFORMASI DAN EDUKASI PERTANIAN
         ==================================================================== */}
      <section id="informasi" className="py-16 sm:py-24 bg-emerald-50/60 border-t border-emerald-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-widest text-emerald-700 bg-emerald-100 px-3.5 py-1.5 rounded-full">
                Edukasi & Pengumuman
              </span>
              <h2 className="mt-3 text-3xl sm:text-4xl font-black text-emerald-950">
                Informasi & Artikel Pertanian
              </h2>
              <p className="mt-2 text-slate-600 max-w-2xl">
                Tips pemupukan tanaman, panduan budidaya, serta informasi pelayanan terbaru untuk petani.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {publishedArticles.map(article => (
              <article
                key={article.id}
                className="bg-white rounded-3xl overflow-hidden border border-slate-200/80 shadow-sm hover:shadow-xl transition flex flex-col"
              >
                <div className="h-48 bg-emerald-100 overflow-hidden relative">
                  <img
                    src={article.coverUrl}
                    alt={article.title}
                    className="w-full h-full object-cover hover:scale-105 transition duration-500"
                  />
                  <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-emerald-900/90 text-amber-300 text-xs font-bold">
                    {article.category}
                  </span>
                </div>

                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-3 text-xs text-slate-500 mb-2.5">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-emerald-700" />
                        {article.publishedAt}
                      </span>
                      <span>•</span>
                      <span className="truncate">{article.author}</span>
                    </div>
                    <h3 className="text-lg font-extrabold text-slate-900 leading-snug mb-3">
                      {article.title}
                    </h3>
                    <p className="text-sm text-slate-600 line-clamp-3 leading-relaxed">
                      {article.content}
                    </p>
                  </div>

                  <button
                    onClick={() => setSelectedArticleModal(article)}
                    className="mt-5 inline-flex items-center gap-1.5 text-sm font-extrabold text-emerald-700 hover:text-emerald-900"
                  >
                    Baca Selengkapnya
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ====================================================================
          9. GALERI FOTO DAN KEGIATAN
         ==================================================================== */}
      <section id="galeri" className="py-16 sm:py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <span className="text-xs font-extrabold uppercase tracking-widest text-emerald-700 bg-emerald-100 px-3.5 py-1.5 rounded-full">
              Dokumentasi Kios
            </span>
            <h2 className="mt-3 text-3xl sm:text-4xl font-black text-emerald-950">
              Galeri Foto & Kegiatan
            </h2>
            <p className="mt-3 text-slate-600">
              Dokumentasi ketersediaan produk pupuk, aktivitas pelayanan petani, dan kegiatan pertanian di Cikedung Lor.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {sortedGalleries.map(item => (
              <div
                key={item.id}
                onClick={() => setSelectedGalleryModal(item)}
                className="group cursor-pointer relative rounded-3xl overflow-hidden aspect-[4/3] bg-emerald-950 shadow-md"
              >
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500 opacity-95 group-hover:opacity-80"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-emerald-950/90 via-emerald-950/20 to-transparent flex flex-col justify-end p-5">
                  <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wider">
                    {item.category}
                  </span>
                  <h3 className="text-white font-bold text-base leading-snug mt-0.5">
                    {item.title}
                  </h3>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ====================================================================
          10. HUBUNGI KAMI, 11. GOOGLE MAPS & 12. FOOTER
         ==================================================================== */}
      <footer id="kontak" className="bg-emerald-950 text-emerald-50 pt-16 sm:pt-20 pb-10 border-t-4 border-amber-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pb-14 border-b border-emerald-800/80">
            {/* Informasi Kontak & Alamat */}
            <div className="lg:col-span-5 space-y-6">
              <div>
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-11 h-11 rounded-2xl bg-amber-400 text-emerald-950 flex items-center justify-center font-black">
                    <Leaf className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-white">{storeProfile.storeName}</h2>
                    <p className="text-xs text-emerald-300">Pusat Kebutuhan Pupuk Pertanian</p>
                  </div>
                </div>
                <p className="text-sm text-emerald-200/90 leading-relaxed">
                  {websiteSettings.footerNote}
                </p>
              </div>

              <div className="space-y-4 text-sm">
                <div className="flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-900 text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-bold text-white">Alamat Kios</p>
                    <p className="text-emerald-200 mt-0.5">{contactSettings.address}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-900 text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-bold text-white">Jam Operasional</p>
                    <p className="text-emerald-200 mt-0.5">{contactSettings.operatingHours}</p>
                  </div>
                </div>

                {/* Nomor Telepon: Hanya ditampilkan jika sudah diatur admin (tidak menampilkan nomor palsu) */}
                <div className="flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-900 text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Phone className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-bold text-white">Telepon & WhatsApp</p>
                    {contactSettings.phone || contactSettings.whatsapp ? (
                      <div className="text-emerald-200 mt-0.5 space-y-1">
                        {contactSettings.phone && <p>Telepon: {contactSettings.phone}</p>}
                        {contactSettings.whatsapp && <p>WhatsApp: {contactSettings.whatsapp}</p>}
                      </div>
                    ) : (
                      <p className="text-emerald-300/80 text-xs mt-0.5 italic">
                        Kunjungi langsung lokasi kios kami di Cikedung Lor atau hubungi melalui halaman media sosial resmi kami.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Ikon Media Sosial (Facebook & Instagram diatur dari Admin) */}
              <div className="pt-2 flex flex-wrap items-center gap-3">
                {contactSettings.facebookUrl ? (
                  <a
                    href={contactSettings.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-bold border border-emerald-700 transition"
                  >
                    <Facebook className="w-4 h-4 text-amber-400" />
                    {contactSettings.facebookName || 'Facebook'}
                  </a>
                ) : (
                  <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-900/60 text-emerald-300 text-xs border border-emerald-800">
                    <Facebook className="w-4 h-4 text-amber-400" />
                    {contactSettings.facebookName || 'Facebook Kios Terang Tani'}
                  </span>
                )}

                {contactSettings.instagramUrl ? (
                  <a
                    href={contactSettings.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-bold border border-emerald-700 transition"
                  >
                    <Instagram className="w-4 h-4 text-amber-400" />
                    {contactSettings.instagramName || 'Instagram'}
                  </a>
                ) : (
                  <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-900/60 text-emerald-300 text-xs border border-emerald-800">
                    <Instagram className="w-4 h-4 text-amber-400" />
                    {contactSettings.instagramName || '@kiosterangtani'}
                  </span>
                )}
              </div>
            </div>

            {/* Peta Lokasi Google Maps Embed & Tombol Petunjuk Arah */}
            <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-extrabold text-white">Lokasi Kios di Google Maps</h3>
                  <p className="text-xs text-emerald-300">Cikedung Lor, Kec. Cikedung, Kab. Indramayu, Jawa Barat 45262</p>
                </div>
                <a
                  href={contactSettings.mapsLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 font-extrabold text-xs sm:text-sm shadow-lg transition shrink-0"
                >
                  <MapPin className="w-4 h-4" />
                  Petunjuk Arah (Google Maps)
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <div className="w-full h-72 sm:h-80 rounded-2xl overflow-hidden border-2 border-emerald-800 shadow-xl bg-emerald-900">
                <iframe
                  title="Peta Lokasi Kios Terang Tani Cikedung Lor Indramayu"
                  src="https://maps.google.com/maps?q=Cikedung%20Lor,%20Kecamatan%20Cikedung,%20Kabupaten%20Indramayu,%20Jawa%20Barat%2045262&t=&z=14&ie=UTF8&iwloc=&output=embed"
                  className="w-full h-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            </div>
          </div>

          {/* Bottom Copyright */}
          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-emerald-300/80">
            <p>© {new Date().getFullYear()} {storeProfile.storeName} — Cikedung Lor, Indramayu. Seluruh Hak Cipta Dilindungi.</p>
            <div className="flex items-center gap-4">
              <button onClick={() => navigateToSection('beranda')} className="hover:text-amber-300">Beranda</button>
              <button onClick={() => navigateToSection('produk')} className="hover:text-amber-300">Katalog Pupuk</button>
              <button onClick={() => setCurrentRoute('admin-login')} className="hover:text-amber-300">Panel Admin</button>
            </div>
          </div>
        </div>
      </footer>

      {/* ====================================================================
          TOMBOL WHATSAPP MENGAMBANG & KEMBALI KE ATAS
         ==================================================================== */}
      <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
        {showBackToTop && (
          <button
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Kembali ke atas"
            className="w-11 h-11 rounded-full bg-emerald-900 hover:bg-emerald-800 text-amber-300 border border-emerald-700 shadow-xl flex items-center justify-center transition transform hover:-translate-y-0.5"
          >
            <ArrowUp className="w-5 h-5" />
          </button>
        )}

        {waGeneralUrl ? (
          <a
            href={waGeneralUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2.5 px-4 py-3 rounded-full bg-green-600 hover:bg-green-500 text-white font-extrabold text-sm shadow-2xl transition transform hover:scale-105"
          >
            <MessageCircle className="w-5 h-5 fill-white text-green-600" />
            <span className="hidden sm:inline">Chat WhatsApp</span>
          </a>
        ) : (
          <button
            onClick={() => navigateToSection('kontak')}
            className="flex items-center gap-2 px-4 py-3 rounded-full bg-amber-400 hover:bg-amber-300 text-emerald-950 font-extrabold text-xs sm:text-sm shadow-2xl transition"
          >
            <MapPin className="w-4 h-4" />
            <span>Lokasi Kios</span>
          </button>
        )}
      </div>

      {/* ====================================================================
          MODAL DETAIL PRODUK
         ==================================================================== */}
      {selectedProductModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl animate-fadeIn">
            <div className="grid grid-cols-1 sm:grid-cols-2">
              <div className="bg-emerald-50 h-64 sm:h-auto">
                <img
                  src={selectedProductModal.imageUrl}
                  alt={selectedProductModal.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 sm:p-7 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                      {categories.find(c => c.id === selectedProductModal.categoryId)?.name || 'Pupuk'}
                    </span>
                    <button
                      onClick={() => setSelectedProductModal(null)}
                      className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <h3 className="text-xl font-black text-slate-900 mt-3">{selectedProductModal.name}</h3>
                  <p className="text-sm font-bold text-emerald-700 mt-1">
                    Kemasan: {selectedProductModal.packaging}
                  </p>
                  <p className="text-lg font-black text-amber-600 mt-2">
                    {formatRupiah(selectedProductModal.price)}
                  </p>
                  <p className="text-sm text-slate-600 mt-4 leading-relaxed">
                    {selectedProductModal.description}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Status Stok:</span>
                    <span className="font-bold text-emerald-800">{selectedProductModal.stockStatus}</span>
                  </div>
                  {getWhatsAppUrl(`Halo Kios Terang Tani, saya tertarik dengan produk ${selectedProductModal.name}`) ? (
                    <a
                      href={getWhatsAppUrl(`Halo Kios Terang Tani, saya tertarik dengan produk ${selectedProductModal.name}`)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm flex items-center justify-center gap-2 shadow"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Pesan / Tanya via WhatsApp
                    </a>
                  ) : (
                    <a
                      href={contactSettings.mapsLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 font-extrabold text-sm flex items-center justify-center gap-2"
                    >
                      <MapPin className="w-4 h-4" />
                      Lihat Lokasi Kios di Maps
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          MODAL BACA ARTIKEL LENGKAP
         ==================================================================== */}
      {selectedArticleModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="relative h-56 bg-emerald-900 shrink-0">
              <img
                src={selectedArticleModal.coverUrl}
                alt={selectedArticleModal.title}
                className="w-full h-full object-cover opacity-90"
              />
              <button
                onClick={() => setSelectedArticleModal(null)}
                className="absolute top-4 right-4 p-2 rounded-full bg-black/60 text-white hover:bg-black"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 sm:p-8 overflow-y-auto">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 mb-2">
                <span>{selectedArticleModal.category}</span>
                <span>•</span>
                <span>{selectedArticleModal.publishedAt}</span>
                <span>•</span>
                <span>{selectedArticleModal.author}</span>
              </div>
              <h3 className="text-2xl font-black text-slate-900 mb-4">{selectedArticleModal.title}</h3>
              <div className="text-slate-700 text-sm sm:text-base leading-relaxed whitespace-pre-line">
                {selectedArticleModal.content}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          MODAL LIGHTBOX GALERI FOTO
         ==================================================================== */}
      {selectedGalleryModal && (
        <div
          onClick={() => setSelectedGalleryModal(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-3xl w-full overflow-hidden shadow-2xl"
          >
            <div className="relative bg-black max-h-[70vh] flex items-center justify-center">
              <img
                src={selectedGalleryModal.imageUrl}
                alt={selectedGalleryModal.title}
                className="max-h-[70vh] w-auto object-contain"
              />
              <button
                onClick={() => setSelectedGalleryModal(null)}
                className="absolute top-4 right-4 p-2 rounded-full bg-white/90 text-slate-900 hover:bg-white shadow"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 sm:p-6">
              <span className="text-xs font-bold text-emerald-700 uppercase">{selectedGalleryModal.category}</span>
              <h3 className="text-lg font-extrabold text-slate-900 mt-0.5">{selectedGalleryModal.title}</h3>
              <p className="text-sm text-slate-600 mt-1">{selectedGalleryModal.caption}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}