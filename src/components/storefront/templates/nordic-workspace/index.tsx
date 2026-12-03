import Link from "next/link";
import type { ReactNode } from "react";
import { Clock, MapPin } from "lucide-react";
import type { StorefrontTemplateProps } from "../../types";
import { CategoryIcon } from "../precision/category-icon";
import { CategoryIcon as NeedIcon } from "@/components/ui";
import { prettyCategoryName, isGenericBrand } from "../precision/model";
import { SafeImage } from "@/components/safe-image";
import { WhatsAppButton } from "@/components/whatsapp-button";
import {
  TestimonialAvatar,
  TestimonialStars,
  testimonialMeta,
} from "@/components/testimonials-section";
import { effectiveOffer, getProductDiscount } from "@/lib/catalog";
import {
  buildNordicHeroes,
  getNordicCopy,
  selectNordicProducts,
} from "./model";
import {
  NordicHeroSlider,
  NordicLineup,
  NordicProductCard,
} from "./interactive";
import styles from "./nordic.module.css";

function SectionHeader({
  title,
  eyebrow,
  children,
}: {
  title: string;
  eyebrow?: string;
  children?: ReactNode;
}) {
  return (
    <div className={styles.sectionHeader}>
      <div>
        {eyebrow && <span className={styles.eyebrow}>{eyebrow}</span>}
        <h2>{title}</h2>
      </div>
      {children}
    </div>
  );
}

export function NordicWorkspaceHome({
  tenant,
  products,
  banners,
  categories,
  needs,
  services,
  testimonials,
  brands = [],
}: StorefrontTemplateProps) {
  const store = tenant.settings;
  const locale = store.locale ?? "id";
  const en = locale === "en";
  const copy = getNordicCopy(locale);
  const config = store.homepageConfig;
  const sections = config?.sections ?? {};
  const show = (key: keyof typeof sections) => sections[key] !== false;
  const featured = selectNordicProducts(products);
  const latest = products
    .filter(
      (product) =>
        product.labels.includes("Terbaru") &&
        !featured.some((item) => item.id === product.id),
    )
    .slice(0, 4);
  const pcCategories = new Set(
    categories
      .filter((category) =>
        /desktop|all.in.one|mini.pc|^pc$/i.test(category.name),
      )
      .map((category) => category.value),
  );
  const pcs = products
    .filter(
      (product) =>
        product.category === "pc" ||
        pcCategories.has(product.category) ||
        /desktop|mini pc|gaming pc/i.test(product.name),
    )
    .slice(0, 4);
  const promos = products
    .filter(
      (product) =>
        getProductDiscount(product) &&
        effectiveOffer(product).availability !== "habis",
    )
    .slice(0, 4);
  const brandList = brands
    .filter((brand) => !isGenericBrand(brand.name) && brand.productCount > 0)
    .slice(0, 8);
  const message = en
    ? `Hi ${tenant.name}, I'd like help finding a device for my needs.`
    : `Halo ${tenant.name}, saya ingin konsultasi perangkat yang sesuai dengan kebutuhan saya.`;
  const consultation = store.whatsapp && (
    <WhatsAppButton
      phone={store.whatsapp}
      message={message}
      label={config?.waConsultLabel || copy.talk}
      className={`${styles.primary} bg-brand text-brand-ink`}
      trackingData={{ inquiryType: "GENERAL" }}
    />
  );

  return (
    <div className={styles.root}>
      {show("heroSlider") && (
        <NordicHeroSlider
          slides={buildNordicHeroes(banners, products, tenant.name, locale)}
        />
      )}
      {show("categories") && categories.length > 0 && (
        <section className={`${styles.section} ${styles.categorySection}`}>
          <SectionHeader title={copy.categories} />
          <div className={styles.categories}>
            {categories.map((category) => (
              <Link
                key={category.value}
                href={`/katalog?kategori=${encodeURIComponent(category.value)}`}
              >
                <CategoryIcon
                  name={category.name}
                  stored={category.icon}
                  size={26}
                />
                <span>{prettyCategoryName(category.name)}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
      {show("featured") && (
        <section className={styles.section} id="nordic-collection">
          <SectionHeader
            title={config?.featuredTitle || copy.featured}
            eyebrow={config?.featuredEyebrow || copy.collection}
          >
            <Link href="/katalog" className={styles.textLink}>
              {copy.catalog}
            </Link>
          </SectionHeader>
          {config?.featuredDescription && (
            <p className={styles.sectionDescription}>
              {config.featuredDescription}
            </p>
          )}
          {products.length ? (
            <NordicLineup
              products={products}
              categories={categories.map((category) => ({
                ...category,
                name: prettyCategoryName(category.name),
              }))}
            />
          ) : (
            <div className={styles.empty}>
              <h3>{copy.empty}</h3>
              <p>{copy.emptyBody}</p>
              {consultation}
            </div>
          )}
        </section>
      )}
      {show("needs") && needs.length > 0 && (
        <section className={`${styles.section} ${styles.needsSection}`}>
          <SectionHeader title={copy.needs} eyebrow={copy.needsLabel} />
          <div className={styles.needs}>
            {needs.slice(0, 4).map((need) => (
              <Link
                href={`/katalog?kebutuhan=${encodeURIComponent(need.slug)}`}
                key={need.id}
              >
                <NeedIcon name={need.icon || need.slug} size={30} />
                <h3>{need.name}</h3>
                {need.description && <p>{need.description}</p>}
              </Link>
            ))}
          </div>
        </section>
      )}
      {show("pcGaming") && pcs.length > 0 && (
        <section className={styles.section}>
          <SectionHeader title={copy.pc}>
            <Link
              href={`/katalog?kategori=${encodeURIComponent(pcs[0].category)}`}
              className={styles.textLink}
            >
              {copy.catalog}
            </Link>
          </SectionHeader>
          <div className={styles.productGrid}>
            {pcs.map((product) => (
              <NordicProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}
      {show("promoWeek") && promos.length > 0 && (
        <section
          id="promo-minggu-ini"
          className={`${styles.section} ${styles.offerSection}`}
        >
          <SectionHeader title={copy.promos}>
            <Link href="/katalog?koleksi=promo" className={styles.textLink}>
              {copy.catalog}
            </Link>
          </SectionHeader>
          <div className={styles.productGrid}>
            {promos.map((product) => (
              <NordicProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}
      {show("latest") && latest.length > 0 && (
        <section className={styles.section}>
          <SectionHeader title={copy.latest} />
          <div className={styles.productGrid}>
            {latest.map((product) => (
              <NordicProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}
      {brandList.length > 0 && (
        <div
          className={styles.brands}
          aria-label={en ? "Brands in store" : "Merek di toko"}
        >
          {brandList.map((brand) => (
            <Link
              href={`/katalog?merek=${encodeURIComponent(brand.name)}`}
              key={brand.id}
            >
              {brand.logoUrl ? (
                <div className={styles.brandImage}>
                  <SafeImage src={brand.logoUrl} alt={brand.name} />
                </div>
              ) : (
                <span>{brand.name}</span>
              )}
            </Link>
          ))}
        </div>
      )}
      {banners.some((banner) => banner.placement === "tile") &&
        show("heroSlider") && (
          <section className={`${styles.section} ${styles.tileGrid}`}>
            {banners
              .filter((banner) => banner.placement === "tile")
              .slice(0, 2)
              .map((banner) => (
                <Link
                  className={styles.tile}
                  href={banner.href || "/katalog"}
                  key={banner.id}
                >
                  {banner.image && (
                    <div
                      className={`${styles.tileImage} ${banner.style === "studio" ? styles.studioTile : ""}`}
                    >
                      <SafeImage
                        src={banner.image}
                        alt={banner.title}
                        sizes="(max-width:767px) 100vw, 50vw"
                      />
                    </div>
                  )}
                  <div>
                    {banner.eyebrow && (
                      <span className={styles.eyebrow}>{banner.eyebrow}</span>
                    )}
                    <h2>{banner.title}</h2>
                    {banner.description && <p>{banner.description}</p>}
                    <span className={styles.textLink}>
                      {banner.cta || copy.catalog}
                    </span>
                  </div>
                </Link>
              ))}
          </section>
        )}
      {show("services") && services.length > 0 && (
        <section className={styles.section}>
          <SectionHeader title={copy.services} />
          <div className={styles.services}>
            {services.map((service) => (
              <Link
                href={`/layanan/${service.slug}`}
                key={service.slug}
                className={styles.service}
              >
                {service.image && (
                  <div className={styles.serviceImage}>
                    <SafeImage
                      src={service.image}
                      alt={service.name}
                      sizes="(max-width:767px) 100vw, 50vw"
                    />
                  </div>
                )}
                <div>
                  <h3>{service.name}</h3>
                  <p>{service.summary}</p>
                  <span className={styles.textLink}>{copy.serviceLink}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
      {show("testimonials") && testimonials.length > 0 && (
        <section className={styles.section}>
          <SectionHeader title={copy.reviews}>
            <Link href="/testimoni" className={styles.textLink}>
              {en ? "All reviews" : "Semua ulasan"}
            </Link>
          </SectionHeader>
          <div className={styles.testimonials}>
            {testimonials.map((testimonial) => (
              <figure key={testimonial.id}>
                {testimonial.rating && (
                  <TestimonialStars value={testimonial.rating} />
                )}
                <blockquote>{testimonial.quote}</blockquote>
                <figcaption>
                  <TestimonialAvatar
                    name={testimonial.name}
                    photoUrl={testimonial.photoUrl}
                    className={styles.avatar}
                  />
                  <div>
                    <strong>{testimonial.name}</strong>
                    <span>{testimonialMeta(testimonial)}</span>
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}
      {show("storeLocation") && (store.address || store.hours) && (
        <section className={`${styles.section} ${styles.visit}`}>
          <div>
            <span className={styles.eyebrow}>
              {config?.storeSectionEyebrow || tenant.name}
            </span>
            <h2>{config?.storeSectionTitle || copy.visit}</h2>
            {config?.storeSectionDescription && (
              <p>{config.storeSectionDescription}</p>
            )}
            <Link href="/lokasi" className={styles.textLink}>
              {copy.location}
            </Link>
          </div>
          <div className={styles.visitInfo}>
            {store.address && (
              <p>
                <MapPin size={20} />
                <span>{store.address}</span>
              </p>
            )}
            {store.hours && (
              <p>
                <Clock size={20} />
                <span>{store.hours}</span>
              </p>
            )}
          </div>
        </section>
      )}
      {store.whatsapp && (
        <section
          className={`${styles.consultation} bg-brand-2 text-brand-2-ink`}
        >
          <span className="text-brand-2-accent">{tenant.name}</span>
          <h2>{copy.consult}</h2>
          <p>{copy.consultBody}</p>
          {consultation}
        </section>
      )}
    </div>
  );
}
