"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Select } from "@/components/ui/select";
import { SafeImage } from "@/components/safe-image";
import { useStoreSettings } from "@/components/store-context";
import {
  effectiveOffer,
  getAvailabilityLabel,
  getProductDiscount,
  priceLabel,
  rupiah,
} from "@/lib/catalog";
import type { Product } from "@/lib/types";
import { getNordicCopy, selectNordicProducts, type NordicHero } from "./model";
import styles from "./nordic.module.css";
import { shortName } from "../precision/model";

export function NordicHeroSlider({ slides }: { slides: NordicHero[] }) {
  const [active, setActive] = useState(0);
  const store = useStoreSettings();
  const locale = store?.locale ?? "id";
  const currency = store?.currency ?? "IDR";
  const copy = getNordicCopy(locale);
  const slide = slides[active] ?? slides[0];
  if (!slide) return null;
  return (
    <section
      className={styles.hero}
      aria-label={locale === "en" ? "Store campaigns" : "Sorotan toko"}
      aria-roledescription="carousel"
    >
      <div className={styles.heroCopy}>
        <div key={slide.id} className={styles.slideCopy}>
          {slide.eyebrow && (
            <span className={styles.eyebrow}>{slide.eyebrow}</span>
          )}
          <h1>{slide.title}</h1>
          {slide.description && <p>{slide.description}</p>}
          {slide.specs.length > 0 &&
            !slide.specs.every((spec) => slide.description.includes(spec)) && (
              <ul className={styles.heroSpecs}>
                {slide.specs.slice(0, 3).map((spec, index) => (
                  <li key={`${index}-${spec}`}>{spec}</li>
                ))}
              </ul>
            )}
          {slide.price !== null && (
            <div className={styles.heroPrice}>
              {slide.originalPrice !== null && (
                <del>{rupiah(slide.originalPrice, currency, locale)}</del>
              )}
              <strong>{priceLabel(slide.price, currency, locale)}</strong>
            </div>
          )}
          <Link
            href={slide.href}
            className={`${styles.primary} bg-brand text-brand-ink`}
          >
            {slide.cta}
          </Link>
        </div>
        <span
          className={styles.slideAnnouncement}
          aria-live="polite"
          aria-atomic="true"
        >
          {copy.campaign} {slides.indexOf(slide) + 1} / {slides.length}:{" "}
          {slide.title}
        </span>
        {slides.length > 1 && (
          <div className={styles.carouselControls}>
            <div
              className={styles.indicators}
              role="group"
              aria-label={copy.campaign}
            >
              {slides.map((item, index) => (
                <button
                  key={item.id}
                  aria-label={`${copy.campaign} ${index + 1}`}
                  aria-pressed={active === index}
                  onClick={() => setActive(index)}
                >
                  <span />
                </button>
              ))}
            </div>
            <div className={styles.arrows}>
              <button
                aria-label={copy.previous}
                onClick={() =>
                  setActive((active - 1 + slides.length) % slides.length)
                }
              >
                <ChevronLeft size={18} />
              </button>
              <button
                aria-label={copy.next}
                onClick={() => setActive((active + 1) % slides.length)}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        )}
      </div>
      {slide.image && (
        <div
          className={`${styles.heroVisual} ${slide.photo ? styles.photoVisual : styles.studioVisual}`}
        >
          <SafeImage
            key={slide.id}
            src={slide.image}
            alt={slide.title}
            priority
            sizes="(max-width: 767px) 100vw, 60vw"
          />
        </div>
      )}
    </section>
  );
}

export function NordicProductCard({ product }: { product: Product }) {
  const store = useStoreSettings();
  const locale = store?.locale ?? "id";
  const currency = store?.currency ?? "IDR";
  const copy = getNordicCopy(locale);
  const offer = effectiveOffer(product);
  const discount = getProductDiscount(product);
  return (
    <Link href={`/produk/${product.slug}`} className={styles.product}>
      <div className={styles.productVisual}>
        {product.images[0] && (
          <SafeImage src={product.images[0]} alt={product.name} />
        )}
        <span className={styles.condition}>
          {product.condition === "bekas" ? copy.condition : copy.new}
        </span>
      </div>
      <div className={styles.productInfo}>
        {product.brand && (
          <span className={styles.productBrand}>{product.brand}</span>
        )}
        <h3 title={product.name}>{product.name}</h3>
        {product.summary && (
          <p
            className={`${styles.summary} ${product.summary.trim() === product.name.trim() ? styles.redundantSummary : ""}`}
          >
            {product.summary}
          </p>
        )}
        <div className={styles.productPrice}>
          {discount && (
            <del>{rupiah(discount.originalPrice, currency, locale)}</del>
          )}
          <strong>{priceLabel(offer.price, currency, locale)}</strong>
        </div>
        <span className={styles.stock}>
          {(offer.availability === product.availability &&
            product.stockLabel) ||
            getAvailabilityLabel(offer.availability, locale)}
        </span>
        <span className={styles.productLink}>{copy.details}</span>
      </div>
    </Link>
  );
}

export function NordicLineup({
  products,
  categories,
}: {
  products: Product[];
  categories: { name: string; value: string }[];
}) {
  const [category, setCategory] = useState("");
  const store = useStoreSettings();
  const copy = getNordicCopy(store?.locale ?? "id");
  const visible = selectNordicProducts(
    products.filter((product) => !category || product.category === category),
    4,
  );
  const available = categories.filter((item) =>
    products.some((product) => product.category === item.value),
  );
  return (
    <>
      {available.length > 1 && (
        <div className={styles.categoryFilter}>
          <label htmlFor="nordic-category">{copy.categoryLabel}</label>
          <Select
            id="nordic-category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            wrapperClassName={styles.categorySelect}
          >
            <option value="">{copy.all}</option>
            {available.map((item) => (
              <option key={item.value} value={item.value}>
                {item.name}
              </option>
            ))}
          </Select>
        </div>
      )}
      {available.length > 1 && (
        <div className={styles.tabs} role="group" aria-label={copy.categories}>
          {[{ name: copy.all, value: "" }, ...available].map((item) => (
            <button
              key={item.value}
              aria-pressed={category === item.value}
              onClick={() => setCategory(item.value)}
            >
              {item.name}
            </button>
          ))}
        </div>
      )}
      <div
        key={category}
        className={`${styles.productGrid} ${styles.filteredGrid}`}
      >
        {visible.map((product) => (
          <NordicProductCard key={product.id} product={product} />
        ))}
      </div>
      {visible.length > 1 && (
        <details className={styles.comparison}>
          <summary>
            {copy.compare}
            <ChevronDown
              className={styles.compareChevron}
              size={18}
              aria-hidden
            />
          </summary>
          <p>{copy.compareBody}</p>
          <span id="nordic-compare-hint" className={styles.comparisonHint}>
            {copy.compareHint}
          </span>
          <div
            className={styles.tableScroll}
            tabIndex={0}
            role="region"
            aria-label={copy.compare}
            aria-describedby="nordic-compare-hint"
          >
            <table>
              <thead>
                <tr>
                  <th scope="col">{copy.all}</th>
                  {visible.map((product) => (
                    <th scope="col" key={product.id}>
                      <Link href={`/produk/${product.slug}`}>
                        <span title={product.name}>
                          {shortName(product.name, 60)}
                        </span>
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">{copy.price}</th>
                  {visible.map((product) => (
                    <td key={product.id}>
                      {priceLabel(
                        effectiveOffer(product).price,
                        store?.currency ?? "IDR",
                        store?.locale ?? "id",
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{copy.specs}</th>
                  {visible.map((product) => (
                    <td key={product.id}>
                      {product.specs.slice(0, 3).map((spec) => (
                        <span className={styles.tableSpec} key={spec.name}>
                          {spec.name} · {spec.value}
                        </span>
                      ))}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{copy.stock}</th>
                  {visible.map((product) => (
                    <td key={product.id}>
                      {(effectiveOffer(product).availability ===
                        product.availability &&
                        product.stockLabel) ||
                        getAvailabilityLabel(
                          effectiveOffer(product).availability,
                          store?.locale ?? "id",
                        )}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </details>
      )}
    </>
  );
}
