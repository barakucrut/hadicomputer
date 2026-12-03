import { effectiveOffer, getProductDiscount } from "@/lib/catalog";
import type { Banner, Product } from "@/lib/types";
import type { Locale } from "@/lib/i18n";

export type NordicHero = {
  id: string;
  title: string;
  description: string;
  eyebrow: string;
  image: string | null;
  photo: boolean;
  href: string;
  cta: string;
  price: number | null;
  originalPrice: number | null;
  specs: string[];
};

export function selectNordicProducts(
  products: Product[],
  limit = 4,
): Product[] {
  const score = (product: Product) =>
    (effectiveOffer(product).availability !== "habis" ? 8 : 0) +
    (product.labels.includes("Pilihan Toko") ? 4 : 0) +
    (product.images.length > 0 ? 2 : 0);
  return [...products]
    .sort(
      (a, b) =>
        score(b) - score(a) ||
        (effectiveOffer(b).price ?? 0) - (effectiveOffer(a).price ?? 0),
    )
    .slice(0, limit);
}

export function buildNordicHeroes(
  banners: Banner[],
  products: Product[],
  storeName: string,
  locale: Locale,
): NordicHero[] {
  const en = locale === "en";
  const heroes = banners
    .filter((banner) => banner.placement !== "tile")
    .map((banner) => ({
      id: banner.id,
      title: banner.title,
      description: banner.description,
      eyebrow: banner.eyebrow,
      image: banner.image || null,
      photo: banner.style !== "studio",
      href: banner.href || "/katalog",
      cta: banner.cta || (en ? "Explore collection" : "Jelajahi koleksi"),
      price: banner.price ?? null,
      originalPrice:
        banner.price != null &&
        banner.originalPrice != null &&
        banner.originalPrice > banner.price
          ? banner.originalPrice
          : null,
      specs: banner.specs ?? [],
    }));
  if (heroes.length) return heroes;

  const selected = selectNordicProducts(products, 3);
  if (selected.length)
    return selected.map((product) => ({
      id: product.id,
      title: product.name,
      description: product.summary,
      eyebrow: product.brand,
      image: product.images[0] || null,
      photo: false,
      href: `/produk/${product.slug}`,
      cta: en ? "Explore this device" : "Kenali perangkat ini",
      price: effectiveOffer(product).price,
      originalPrice: getProductDiscount(product)?.originalPrice ?? null,
      specs: product.specs.slice(0, 3).map((spec) => spec.value),
    }));

  return [
    {
      id: "store",
      title:
        storeName ||
        (en ? "Your workspace, considered." : "Ruang untuk ide berikutnya."),
      description: en
        ? "Explore devices and talk through your needs with our team."
        : "Jelajahi perangkat dan diskusikan kebutuhanmu bersama tim toko.",
      eyebrow: en ? "YOUR NEXT WORKSPACE" : "TEMUKAN PERANGKATMU",
      image: null,
      photo: false,
      href: "/katalog",
      cta: en ? "Browse catalog" : "Jelajahi katalog",
      price: null,
      originalPrice: null,
      specs: [],
    },
  ];
}

export function getNordicCopy(locale: Locale) {
  return locale === "en"
    ? {
        collection: "THE COLLECTION",
        featured: "Find your next favorite.",
        catalog: "Explore all devices",
        all: "All devices",
        categories: "Make room for possibilities.",
        categoryLabel: "Category",
        compareHint: "Swipe across to compare devices.",
        needs: "A setup that works your way.",
        needsLabel: "BUILT AROUND YOU",
        latest: "New to the collection.",
        pc: "More room. More possibilities.",
        promos: "A little more, for less.",
        services: "Good devices. Great support.",
        serviceLink: "Explore service",
        reviews: "From our customers.",
        visit: "Let's meet in person.",
        location: "Store details",
        consult: "Let's find your setup",
        talk: "Talk to our team",
        consultBody:
          "Tell us what you do and what you need. We'll help you explore the options.",
        empty: "Your next device is on its way.",
        emptyBody:
          "Our collection is being prepared. Talk to the store for available options.",
        details: "Explore device",
        next: "Next campaign",
        previous: "Previous campaign",
        campaign: "Choose campaign",
        condition: "Pre-owned",
        new: "New",
        specs: "Specifications",
        price: "Price",
        stock: "Availability",
        compare: "At a glance",
        compareBody: "A closer look at the devices in this collection.",
      }
    : {
        collection: "PILIHAN PERANGKAT",
        featured: "Temukan favorit berikutnya.",
        catalog: "Jelajahi semua perangkat",
        all: "Semua perangkat",
        categories: "Mulai dari yang kamu butuhkan.",
        categoryLabel: "Kategori",
        compareHint: "Geser ke samping untuk membandingkan perangkat.",
        needs: "Setup yang mengikuti caramu.",
        needsLabel: "UNTUK KESEHARIANMU",
        latest: "Baru di koleksi kami.",
        pc: "Ruang lebih untuk potensimu.",
        promos: "Pilihan menarik. Harga lebih baik.",
        services: "Perangkat andalan. Bantuan personal.",
        serviceLink: "Kenali layanan",
        reviews: "Cerita dari pelanggan kami.",
        visit: "Sampai bertemu di toko.",
        location: "Kenali lokasi toko",
        consult: "Temukan setup yang pas.",
        talk: "Konsultasi dengan tim",
        consultBody:
          "Ceritakan aktivitas dan kebutuhanmu. Kami bantu jelajahi pilihan perangkat yang sesuai.",
        empty: "Koleksi sedang disiapkan.",
        emptyBody:
          "Hubungi toko untuk mendiskusikan perangkat yang kamu butuhkan.",
        details: "Kenali perangkat",
        next: "Banner berikutnya",
        previous: "Banner sebelumnya",
        campaign: "Pilih banner",
        condition: "Bekas pilihan",
        new: "Baru",
        specs: "Spesifikasi",
        price: "Harga",
        stock: "Ketersediaan",
        compare: "Lihat lebih dekat.",
        compareBody: "Ringkasan perangkat untuk membantu menentukan pilihanmu.",
      };
}
