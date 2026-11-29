import assert from "node:assert/strict";
import { test } from "node:test";
import { isTemplateId } from "../src/lib/storefront-template";
import {
  getFlagshipCopy,
  pickBentoLineup,
  pickFlagshipHero,
  pickOfficialBrands,
  pickPromoShowcase,
  realDiscount,
} from "../src/components/storefront/templates/studio-flagship/model";
import type { Product } from "../src/lib/types";

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: "p1",
    slug: "macbook-pro-14",
    code: "MBP-01",
    name: "MacBook Pro 14 M3",
    brand: "Apple",
    category: "laptop",
    condition: "baru",
    price: 1599,
    originalPrice: null,
    availability: "tersedia",
    images: ["/uploads/products/mbp.webp"],
    summary: "Compact creator laptop",
    description: "Full description",
    warranty: "1 Year Official",
    specs: [{ name: "Chip", value: "M3 Pro" }],
    variants: [],
    labels: [],
    needs: [],
    publishedAt: "2026-01-01",
    ...overrides,
  };
}

test("studio-flagship terdaftar sebagai template valid", () => {
  assert.equal(isTemplateId("studio-flagship"), true);
});

test("studio-flagship aman untuk toko kosong (0 banner, 0 produk, 0 merek)", () => {
  const heroId = pickFlagshipHero([], [], "Apex Rig", "id");
  assert.equal(heroId.title, "Apex Rig");
  assert.equal(heroId.image, null);
  assert.equal(heroId.price, null);

  const heroEn = pickFlagshipHero([], [], "Apex Rig", "en");
  assert.equal(heroEn.cta, "Browse Catalog");
  assert.deepEqual(pickBentoLineup([]), []);
  assert.deepEqual(pickPromoShowcase([]), []);
  assert.deepEqual(pickOfficialBrands([]), []);
});

test("studio-flagship hanya menampilkan diskon nyata (originalPrice > price)", () => {
  assert.equal(realDiscount(1000, 900), null);
  assert.equal(realDiscount(1000, 1000), null);
  const d = realDiscount(1000, 1250);
  assert.ok(d && d.savings === 250 && d.percent === 20);

  const promos = pickPromoShowcase([
    makeProduct({ id: "fake", price: 1000, originalPrice: 900 }),
    makeProduct({ id: "real", price: 1000, originalPrice: 1200 }),
    makeProduct({ id: "oos", price: 1000, originalPrice: 1500, availability: "habis" }),
  ]);
  assert.deepEqual(
    promos.map((p) => p.id),
    ["real"],
  );
});

test("studio-flagship menyaring merek generik dan mendukung copy ID/EN", () => {
  const brands = pickOfficialBrands([
    { id: "1", name: "Apple", slug: "apple", logoUrl: null, productCount: 5 },
    { id: "2", name: "Lainnya", slug: "lainnya", logoUrl: null, productCount: 12 },
    { id: "3", name: "ASUS", slug: "asus", logoUrl: null, productCount: 8 },
  ]);
  assert.deepEqual(
    brands.map((b) => b.name),
    ["Apple", "ASUS"],
  );
  assert.equal(getFlagshipCopy("en").lineupEyebrow, "FLAGSHIP LINEUP");
  assert.equal(getFlagshipCopy("id").lineupEyebrow, "LINI UNGGULAN");
});
