import type { Banner, Product } from "@/lib/types";
import type { Locale } from "@/lib/i18n";
import { isGenericBrand } from "../precision/model";

export interface FlagshipHero {
  eyebrow: string;
  title: string;
  subtitle: string;
  image: string | null;
  href: string;
  cta: string;
  price: number | null;
  originalPrice: number | null;
  specs: string[];
  hotspots: { label: string; x: number; y: number }[];
}

export interface FlagshipBrand {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  productCount: number;
}

/** Diskon nyata saja (originalPrice > price). Tidak pernah mengarang harga coret. */
export function realDiscount(price: number | null | undefined, originalPrice: number | null | undefined) {
  if (!price || !originalPrice || originalPrice <= price) return null;
  const savings = originalPrice - price;
  const percent = Math.round((savings / originalPrice) * 100);
  return { price, originalPrice, savings, percent };
}

/** Pilih hero utama panggung studio: prioritas banner studio/hero, fallback ke produk unggulan, aman untuk toko kosong. */
export function pickFlagshipHero(banners: Banner[], products: Product[], storeName: string, locale: Locale = "id"): FlagshipHero {
  const en = locale === "en";
  const heroBanners = banners.filter((b) => b.placement !== "tile");
  const preferredBanner = heroBanners.find((b) => b.style === "studio") || heroBanners[0] || banners[0];

  if (preferredBanner) {
    const disc = realDiscount(preferredBanner.price, preferredBanner.originalPrice);
    return {
      eyebrow: preferredBanner.eyebrow || (en ? "FLAGSHIP SPOTLIGHT" : "SOROTAN UTAMA"),
      title: preferredBanner.title,
      subtitle: preferredBanner.description,
      image: preferredBanner.image || null,
      href: preferredBanner.href || "/katalog",
      cta: preferredBanner.cta || (en ? "Explore Now" : "Lihat Detail"),
      price: preferredBanner.price ?? null,
      originalPrice: disc ? disc.originalPrice : null,
      specs: preferredBanner.specs ?? [],
      hotspots: preferredBanner.hotspots ?? [],
    };
  }

  const heroProduct =
    products.find((p) => p.availability !== "habis" && p.labels.includes("Pilihan Toko")) ||
    products.find((p) => p.availability !== "habis") ||
    products[0];

  if (heroProduct) {
    const disc = realDiscount(heroProduct.price, heroProduct.originalPrice);
    return {
      eyebrow: heroProduct.brand || (en ? "FEATURED HARDWARE" : "PERANGKAT UNGGULAN"),
      title: heroProduct.name,
      subtitle: heroProduct.summary,
      image: heroProduct.images[0] || null,
      href: `/produk/${heroProduct.slug}`,
      cta: en ? "View Specifications" : "Lihat Spesifikasi",
      price: heroProduct.price,
      originalPrice: disc ? disc.originalPrice : null,
      specs: heroProduct.specs.slice(0, 3).map((s) => s.value),
      hotspots: [],
    };
  }

  return {
    eyebrow: en ? "FLAGSHIP STORE" : "TOKO KOMPUTER",
    title: storeName || (en ? "Hardware Store" : "Toko"),
    subtitle: en
      ? "Curated laptops, workstations, and custom hardware backed by direct specialist support."
      : "Katalog laptop, workstation, dan perangkat komputer pilihan dengan konsultasi langsung.",
    image: null,
    href: "/katalog",
    cta: en ? "Browse Catalog" : "Lihat Katalog",
    price: null,
    originalPrice: null,
    specs: [],
    hotspots: [],
  };
}

/** Pilih maksimal 6 produk unggulan untuk bento grid lineup. */
export function pickBentoLineup(products: Product[], limit = 6): Product[] {
  const available = products.filter((p) => p.availability !== "habis");
  const pool = available.length > 0 ? available : products;
  const scored = [...pool].sort((a, b) => {
    const score = (p: Product) =>
      (p.labels.includes("Pilihan Toko") ? 4 : 0) +
      (p.variants.length > 0 ? 2 : 0) +
      (realDiscount(p.price, p.originalPrice) ? 2 : 0);
    return score(b) - score(a);
  });
  return scored.slice(0, limit);
}

/** Pilih maksimal 4 produk promo dengan diskon nyata (originalPrice > price). */
export function pickPromoShowcase(products: Product[], limit = 4): Product[] {
  return products
    .filter((p) => p.availability !== "habis" && realDiscount(p.price, p.originalPrice) !== null)
    .sort((a, b) => {
      const da = realDiscount(a.price, a.originalPrice)?.savings ?? 0;
      const db = realDiscount(b.price, b.originalPrice)?.savings ?? 0;
      return db - da;
    })
    .slice(0, limit);
}

/** Saring merek generik ("Lainnya", "Other") dari dinding merek resmi. */
export function pickOfficialBrands(brands: FlagshipBrand[] = [], limit = 10): FlagshipBrand[] {
  return brands.filter((b) => !isGenericBrand(b.name)).slice(0, limit);
}

export function getFlagshipCopy(locale: Locale = "id") {
  if (locale === "en") {
    return {
      since: "Est.",
      specialistCta: "Chat with Specialist",
      browseCatalog: "Browse Full Catalog",
      viewAll: "View all",
      needsEyebrow: "SHOP BY WORKFLOW",
      needsTitle: "Built around how you work.",
      categoriesEyebrow: "CATEGORIES",
      lineupEyebrow: "FLAGSHIP LINEUP",
      lineupTitle: "Engineered for performance.",
      lineupSubtitle: "Compare configurations directly on each card before diving into full specs.",
      dealsEyebrow: "LIMITED OFFERS",
      dealsTitle: "Curated hardware deals.",
      brandsEyebrow: "OFFICIAL BRANDS",
      brandsTitle: "Trusted hardware partners.",
      servicesEyebrow: "SPECIALIST SERVICES",
      servicesTitle: "Care, upgrades & diagnostics.",
      servicesCta: "Explore service",
      visitEyebrow: "VISIT OUR STUDIO",
      visitTitle: "Experience hardware in person.",
      visitFallback: "Drop by our store to test units firsthand or consult directly with our technicians via WhatsApp.",
      openMaps: "Open in Google Maps",
      viewDetails: "View Details",
      inquireWa: "Inquire",
      saveLabel: "Save",
      variantsHint: "Configurations",
      productsCount: "items",
    };
  }
  return {
    since: "Sejak",
    specialistCta: "Konsultasi via WhatsApp",
    browseCatalog: "Jelajahi Semua Produk",
    viewAll: "Lihat semua",
    needsEyebrow: "PILIH SESUAI KEBUTUHAN",
    needsTitle: "Dirancang untuk alur kerja Anda.",
    categoriesEyebrow: "KATEGORI",
    lineupEyebrow: "LINI UNGGULAN",
    lineupTitle: "Perangkat pilihan, siap dipakai.",
    lineupSubtitle: "Bandingkan konfigurasi varian langsung di kartu sebelum membuka detail lengkap.",
    dealsEyebrow: "PENAWARAN TERBATAS",
    dealsTitle: "Promo pilihan minggu ini.",
    brandsEyebrow: "MEREK RESMI",
    brandsTitle: "Didukung merek terpercaya.",
    servicesEyebrow: "LAYANAN SPESIALIS",
    servicesTitle: "Perawatan, upgrade & servis.",
    servicesCta: "Detail layanan",
    visitEyebrow: "KUNJUNGI TOKO",
    visitTitle: "Coba langsung perangkatnya di toko.",
    visitFallback: "Datang langsung ke toko kami untuk cek unit atau diskusi spesifikasi via WhatsApp.",
    openMaps: "Buka di Google Maps",
    viewDetails: "Lihat Detail",
    inquireWa: "Tanya",
    saveLabel: "Hemat",
    variantsHint: "Konfigurasi",
    productsCount: "produk",
  };
}
