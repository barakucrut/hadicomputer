import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildNordicHeroes,
  selectNordicProducts,
} from "../src/components/storefront/templates/nordic-workspace/model";
import {
  isTemplateId,
  resolveTemplateId,
} from "../src/lib/storefront-template";
import type { Banner, Product } from "../src/lib/types";

const product: Product = {
  id: "one",
  slug: "workstation",
  code: "PC-1",
  name: "Workstation",
  brand: "Brand",
  category: "pc",
  condition: "baru",
  price: 100,
  originalPrice: 150,
  availability: "tersedia",
  images: [],
  summary: "A workstation",
  description: "",
  warranty: "",
  specs: [],
  variants: [],
  labels: [],
  needs: [],
  publishedAt: "2026-12-03",
};

test("Nordic Workspace resolves from CMS and preview", () => {
  assert.ok(isTemplateId("nordic-workspace"));
  assert.equal(
    resolveTemplateId({ templateId: "nordic-workspace" }),
    "nordic-workspace",
  );
  assert.equal(
    resolveTemplateId({ templateId: "precision" }, "nordic-workspace"),
    "nordic-workspace",
  );
});

test("Nordic Workspace handles an empty tenant without sample data", () => {
  assert.deepEqual(selectNordicProducts([]), []);
  const [hero] = buildNordicHeroes([], [], "Empty Store", "en");
  assert.equal(hero.title, "Empty Store");
  assert.equal(hero.image, null);
  assert.equal(hero.price, null);
  assert.equal(hero.href, "/katalog");
});

test("Nordic product hero respects first variant offer including contact price", () => {
  const variantProduct = {
    ...product,
    variants: [
      { id: "v1", name: "Custom", price: null, availability: "habis" as const },
    ],
  };
  const [hero] = buildNordicHeroes([], [variantProduct], "Store", "id");
  assert.equal(hero.price, null);
  assert.equal(hero.originalPrice, null);
  assert.equal(hero.href, "/produk/workstation");
});

test("Nordic CMS heroes exclude tiles and never invent a discount", () => {
  const banner: Banner = {
    id: "hero",
    title: "CMS title",
    description: "CMS description",
    eyebrow: "CMS",
    image: "/uploads/banners/photo.webp",
    href: "/layanan",
    cta: "Explore",
    theme: "light",
    price: 120,
    originalPrice: 100,
    placement: "hero",
    style: "photo",
  };
  const heroes = buildNordicHeroes(
    [banner, { ...banner, id: "tile", placement: "tile" }],
    [product],
    "Store",
    "id",
  );
  assert.equal(heroes.length, 1);
  assert.equal(heroes[0].title, "CMS title");
  assert.equal(heroes[0].href, "/layanan");
  assert.equal(heroes[0].originalPrice, null);
  assert.equal(heroes[0].photo, true);
});

test("Nordic curation keeps contact-price products and respects variant availability without mutating data", () => {
  const soldOut = {
    ...product,
    id: "sold-out",
    labels: ["Pilihan Toko"],
    variants: [
      {
        id: "v1",
        name: "Sold out",
        price: 100,
        availability: "habis" as const,
      },
    ],
  };
  const contact = { ...product, id: "contact", price: null };
  const products = [soldOut, contact];
  assert.deepEqual(
    selectNordicProducts(products).map((item) => item.id),
    ["contact", "sold-out"],
  );
  assert.equal(products[0].id, "sold-out");
  assert.equal(selectNordicProducts(products, 1).length, 1);
});
