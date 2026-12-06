/* ============================================================
   SİTE AYARLARI — burayı kendi bilgilerinize göre düzenleyin
   ============================================================ */
window.SITE_CONFIG = {
  // Site yayına alındığında gerçek adresi yazın (QR kod bunu kullanır).
  // Boş bırakırsanız QR kod, sayfanın açıldığı adresi kullanır.
  SITE_URL: "",

  NAME: "Deniz Yılmaz",
  ORG: "RE/MAX GELİŞİM2",
  TITLE: { tr: "Gayrimenkul Danışmanı", en: "Real Estate Consultant" },
  PHONE: "+905337089324",
  PHONE_DISPLAY: "+90 533 708 93 24",
  EMAIL: "denizy@remaxgelisim2.com.tr", // RE/MAX danışman sayfasında yayınlanan e-posta
  // Taşınmaz Ticareti Yetki Belgesi (alt bilgide görünür). RE/MAX'ten otomatik güncellenir (profile.json);
  // buradaki değerler yalnızca o dosya okunamazsa kullanılır.
  LICENSE_NO: "3411355-001",
  LICENSE_NAME: "DERYA GAYRİMENKUL",
  ADDRESS:"Almira Rezidans, Gökevler, Adnan Kahveci Blv. No:5 C Blok, 34516 Esenyurt/İstanbul",

  PROFILE_URL: "https://share.google/Rlfp16CWPj5gLqoxe",
  OFFICE_PROFILE_URL: "https://share.google/YcZRuhIGskTwm2dGY",
  // RE/MAX danışman sayfası ("Tüm Yorumlar" / "Yorum Yaz" butonları buraya gider)
  AGENT_URL: "https://remax.com.tr/tr/danisman/43203-996/deniz-yilmaz",
  // "Tüm İlanlarım" butonu: RE/MAX danışman sayfası
  LISTINGS_URL: "https://remax.com.tr/tr/danisman/43203-996/deniz-yilmaz?tab=portfoylerim",

  /* Google yorumlarını canlı çekmek için (isteğe bağlı):
     1) Google Cloud'da "Places API (New)" servisini açın.
     2) Bir API anahtarı oluşturun ve "HTTP referrer" kısıtlaması ile sadece
        kendi alan adınıza izin verin.
     3) Deniz Yılmaz işletme profilinin Place ID'sini (ChIJ... ile başlar) bulun.
     Her ikisini de doldurunca yorumlar otomatik gelir (Google en fazla 5 yorum verir).
     Boş bırakırsanız aşağıdaki REVIEWS listesi kullanılır. */
  GOOGLE: { PLACE_ID: "", API_KEY: "" }
};

/* ============================================================
   İLANLAR (YEDEK) — Normalde ilanlar listings.json dosyasından gelir
   (scripts/sync-listings.mjs RE/MAX'ten günceller). listings.json
   okunamazsa aşağıdaki ÖRNEK ilanlar görünür.
   ============================================================ */
window.LISTINGS = [
  {
    demo: true, type: "sale",
    title: { tr: "Merkezi Konumda 2+1 Daire", en: "2+1 Apartment in a Central Location" },
    district: { tr: "Esenyurt, İstanbul", en: "Esenyurt, Istanbul" },
    price: 3500000, currency: "₺", rooms: "2+1", area: 90, img: "", url: ""
  },
  {
    demo: true, type: "sale",
    title: { tr: "Geniş Balkonlu 3+1 Daire", en: "3+1 Apartment with Large Balcony" },
    district: { tr: "Beylikdüzü, İstanbul", en: "Beylikduzu, Istanbul" },
    price: 5250000, currency: "₺", rooms: "3+1", area: 135, img: "", url: ""
  },
  {
    demo: true, type: "rent",
    title: { tr: "Eşyalı 1+1 Kiralık Daire", en: "Furnished 1+1 Apartment for Rent" },
    district: { tr: "Esenyurt, İstanbul", en: "Esenyurt, Istanbul" },
    price: 25000, currency: "₺", rooms: "1+1", area: 60, img: "", url: ""
  }
];

/* ============================================================
   YORUMLAR (yedek) — Google API ayarlanmadıysa bunlar gösterilir.
   Sadece gerçek müşteri yorumlarını ekleyin.
   Örnek: { name: "Ad Soyad", rating: 5, text: "Yorum metni", time: "2 ay önce" }
   ============================================================ */
window.REVIEWS = [];
