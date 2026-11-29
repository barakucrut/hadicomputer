import Link from "next/link";
import { ArrowRight, ArrowUpRight, Clock, MapPin, ShieldCheck, Sparkles, Wrench } from "lucide-react";
import type { StorefrontTemplateProps } from "../../types";
import { CategoryIcon } from "@/components/ui";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { TestimonialAvatar, TestimonialStars, testimonialMeta } from "@/components/testimonials-section";
import { priceLabel, rupiah } from "@/lib/catalog";
import { prettyCategoryName } from "../precision/model";
import { FlagshipProductCard } from "./bento-card";
import {
  getFlagshipCopy,
  pickBentoLineup,
  pickFlagshipHero,
  pickOfficialBrands,
  pickPromoShowcase,
  realDiscount,
} from "./model";

export function StudioFlagshipHome({
  tenant,
  products,
  banners,
  categories,
  needs,
  services,
  testimonials,
  brands = [],
  profile,
}: StorefrontTemplateProps) {
  const store = tenant.settings;
  const locale = store.locale ?? "id";
  const currency = store.currency ?? "IDR";
  const copy = getFlagshipCopy(locale);
  const sections = store.homepageConfig?.sections || {};
  const show = (key: keyof typeof sections) => sections[key] !== false;

  const hero = pickFlagshipHero(banners, products, tenant.name, locale);
  const heroDiscount = realDiscount(hero.price, hero.originalPrice);
  const lineup = pickBentoLineup(products, 6);
  const deals = pickPromoShowcase(products, 4);
  const officialBrands = pickOfficialBrands(brands, 10);
  const tileBanners = banners.filter((b) => b.placement === "tile").slice(0, 2);

  const waGeneralMessage =
    locale === "en"
      ? `Hi ${tenant.name}, I'd like to consult about laptops or custom PCs.`
      : `Halo ${tenant.name}, saya ingin konsultasi perangkat laptop atau rakit PC.`;

  return (
    <div className="bg-[#fbfbfa] text-[#0b0d0c]">
      {/* 1. HERO BENTO STAGE */}
      {show("heroSlider") && (
        <section className="mx-auto max-w-[1280px] px-4 pb-12 pt-6 sm:px-6 lg:px-8 lg:pt-8">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Panggung Studio Gelap Utama */}
            <div className="relative flex flex-col justify-between overflow-hidden rounded-[28px] bg-[#0b0d0c] p-7 text-white sm:p-10 lg:col-span-8 lg:min-h-[520px]">
              <div
                aria-hidden
                className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full opacity-20 blur-3xl"
                style={{ background: "var(--red)" }}
              />
              <div className="relative z-10 max-w-xl">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-white/90">
                  <Sparkles size={12} />
                  {hero.eyebrow}
                </span>
                <h1 className="mt-4 text-[32px] font-extrabold leading-[1.06] tracking-[-0.03em] text-white sm:text-[44px]">
                  {hero.title}
                </h1>
                {hero.subtitle && (
                  <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-white/75">{hero.subtitle}</p>
                )}

                {hero.specs.length > 0 && (
                  <div className="mt-5 flex flex-wrap gap-2">
                    {hero.specs.map((spec) => (
                      <span
                        key={spec}
                        className="rounded-lg border border-white/15 bg-white/5 px-3 py-1 font-mono text-[12px] text-white/90"
                      >
                        {spec}
                      </span>
                    ))}
                  </div>
                )}

                {hero.price !== null && (
                  <div className="mt-6 flex flex-wrap items-baseline gap-3">
                    <span className="font-mono text-[28px] font-bold tracking-tight text-white">
                      {priceLabel(hero.price, currency, locale)}
                    </span>
                    {heroDiscount && (
                      <>
                        <span className="font-mono text-[15px] text-white/50 line-through">
                          {rupiah(heroDiscount.originalPrice, currency, locale)}
                        </span>
                        <span className="rounded-full bg-brand px-2.5 py-0.5 text-[11.5px] font-bold text-brand-ink">
                          −{heroDiscount.percent}%
                        </span>
                      </>
                    )}
                  </div>
                )}

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <Link
                    href={hero.href}
                    className="inline-flex h-12 items-center gap-2 rounded-xl bg-brand px-6 text-[14px] font-bold text-brand-ink no-underline transition-opacity hover:opacity-90"
                  >
                    <span>{hero.cta}</span>
                    <ArrowRight size={16} />
                  </Link>
                  <Link
                    href="/katalog"
                    className="inline-flex h-12 items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 text-[14px] font-semibold text-white no-underline transition-colors hover:bg-white/15"
                  >
                    {copy.browseCatalog}
                  </Link>
                </div>
              </div>

              {/* Foto produk studio + hotspot interaktif bila ada */}
              {hero.image && (
                <div className="relative z-10 mt-8 flex items-center justify-center lg:mt-4 lg:justify-end">
                  <div className="relative w-full max-w-[460px]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={hero.image}
                      alt={hero.title}
                      className="max-h-[260px] w-full rounded-2xl object-contain"
                    />
                    {hero.hotspots.map((hs, idx) => (
                      <span
                        key={idx}
                        style={{ left: `${hs.x}%`, top: `${hs.y}%` }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/30 bg-[#0b0d0c]/85 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg backdrop-blur-md"
                      >
                        {hs.label}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Kolom Bento Kanan: Kartu Kredibilitas Toko + Spotlight */}
            <div className="flex flex-col gap-4 lg:col-span-4">
              <div className="flex flex-1 flex-col justify-between rounded-[28px] border border-[#e7e7e4] bg-white p-7">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#6b6f6c]">
                      {tenant.name}
                    </span>
                    {profile?.foundedYear && (
                      <span className="rounded-full bg-[#f5f5f3] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#3d413e]">
                        {copy.since} {profile.foundedYear}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-3 text-[22px] font-bold leading-snug tracking-[-0.02em] text-[#0b0d0c]">
                    {store.tagline || (locale === "en" ? "Flagship hardware, specialist advice." : "Perangkat pilihan, konsultasi langsung.")}
                  </h2>
                  {store.hours && (
                    <p className="mt-3 flex items-center gap-2 text-[13px] text-[#525854]">
                      <Clock size={14} className="shrink-0 text-[#6b6f6c]" />
                      <span>{store.hours}</span>
                    </p>
                  )}
                </div>

                <div className="mt-6 flex flex-col gap-2.5">
                  <WhatsAppButton
                    phone={store.whatsapp}
                    message={waGeneralMessage}
                    label={copy.specialistCta}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-[13.5px] font-bold text-brand-ink no-underline transition-opacity hover:opacity-90"
                    trackingData={{ inquiryType: "GENERAL" }}
                  />
                </div>
              </div>

              {/* Kartu Spotlight Tile (dari banner tile atau produk unggulan) */}
              {tileBanners.length > 0 ? (
                tileBanners.slice(0, 1).map((tile) => (
                  <Link
                    key={tile.id}
                    href={tile.href || "/katalog"}
                    className="group relative flex min-h-[200px] flex-col justify-between overflow-hidden rounded-[28px] border border-[#e7e7e4] bg-[#f5f5f3] p-6 no-underline transition-all hover:border-[#111413]"
                  >
                    <div>
                      <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#6b6f6c]">
                        {tile.eyebrow || copy.dealsEyebrow}
                      </span>
                      <h3 className="mt-1.5 text-[19px] font-bold leading-snug text-[#0b0d0c]">{tile.title}</h3>
                    </div>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-bold text-[#0b0d0c] group-hover:text-brand">
                      {tile.cta || copy.viewDetails} <ArrowUpRight size={15} />
                    </span>
                  </Link>
                ))
              ) : (
                <div className="rounded-[28px] bg-brand-2 p-6 text-brand-2-ink">
                  <div className="flex items-center gap-2 text-brand-2-accent">
                    <ShieldCheck size={18} />
                    <span className="font-mono text-[11px] font-bold uppercase tracking-[0.12em]">
                      {locale === "en" ? "DIRECT WARRANTY" : "GARANSI RESMI & TOKO"}
                    </span>
                  </div>
                  <p className="mt-2.5 text-[14px] leading-relaxed text-brand-2-ink/80">
                    {locale === "en"
                      ? "Every unit is inspected before handover with transparent specs and direct technician support."
                      : "Setiap unit dicek menyeluruh sebelum diserahkan dengan spesifikasi transparan dan dukungan teknisi."}
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 2. BENTO NEEDS & CATEGORIES */}
      {(show("needs") && needs.length > 0) || (show("categories") && categories.length > 0) ? (
        <section className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8">
          {show("needs") && needs.length > 0 && (
            <div className="mb-10">
              <span className="font-mono text-[11.5px] font-bold uppercase tracking-[0.14em] text-[#6b6f6c]">
                {copy.needsEyebrow}
              </span>
              <h2 className="mt-2 text-[28px] font-extrabold tracking-[-0.025em] text-[#0b0d0c] sm:text-[34px]">
                {copy.needsTitle}
              </h2>
              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {needs.slice(0, 4).map((need, idx) => (
                  <Link
                    key={need.id}
                    href={`/katalog?kebutuhan=${encodeURIComponent(need.slug)}`}
                    className={`group flex flex-col justify-between rounded-[24px] border p-6 no-underline transition-all duration-300 hover:-translate-y-1 ${
                      idx === 0
                        ? "border-[#111413] bg-[#111413] text-white"
                        : "border-[#e7e7e4] bg-white text-[#0b0d0c] hover:border-[#111413]"
                    }`}
                  >
                    <div>
                      <span
                        className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${
                          idx === 0 ? "bg-white/10 text-white" : "bg-[#f5f5f3] text-[#111413]"
                        }`}
                      >
                        <CategoryIcon name={need.icon || need.name} size={18} />
                      </span>
                      <h3 className="mt-4 text-[18px] font-bold tracking-tight">{need.name}</h3>
                      {need.description && (
                        <p className={`mt-1.5 line-clamp-2 text-[13px] leading-relaxed ${idx === 0 ? "text-white/70" : "text-[#525854]"}`}>
                          {need.description}
                        </p>
                      )}
                    </div>
                    <span
                      className={`mt-5 inline-flex items-center gap-1 text-[12.5px] font-bold ${
                        idx === 0 ? "text-white" : "text-[#0b0d0c] group-hover:text-brand"
                      }`}
                    >
                      {copy.viewAll} <ArrowUpRight size={14} />
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {show("categories") && categories.length > 0 && (
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="mr-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#6b6f6c]">
                {copy.categoriesEyebrow}
              </span>
              {categories.map((cat) => (
                <Link
                  key={cat.value}
                  href={`/katalog?kategori=${encodeURIComponent(cat.value)}`}
                  className="inline-flex items-center gap-2 rounded-full border border-[#e7e7e4] bg-white px-4 py-2 text-[13px] font-semibold text-[#111413] no-underline transition-colors hover:border-[#111413] hover:bg-[#111413] hover:text-white"
                >
                  <CategoryIcon name={cat.icon || cat.name} size={14} />
                  <span>{prettyCategoryName(cat.name)}</span>
                </Link>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {/* 3. FLAGSHIP LINEUP (INTERACTIVE VARIANT BENTO CARDS) */}
      {show("featured") && lineup.length > 0 && (
        <section className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="font-mono text-[11.5px] font-bold uppercase tracking-[0.14em] text-[#6b6f6c]">
                {copy.lineupEyebrow}
              </span>
              <h2 className="mt-2 text-[28px] font-extrabold tracking-[-0.025em] text-[#0b0d0c] sm:text-[36px]">
                {store.homepageConfig?.featuredTitle || copy.lineupTitle}
              </h2>
              <p className="mt-2 max-w-xl text-[14.5px] text-[#525854]">{copy.lineupSubtitle}</p>
            </div>
            <Link
              href="/katalog"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#e5e5e2] bg-white px-5 py-2.5 text-[13px] font-bold text-[#0b0d0c] no-underline transition-colors hover:border-[#111413]"
            >
              <span>{copy.browseCatalog}</span>
              <ArrowUpRight size={15} />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {lineup.map((product) => (
              <FlagshipProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* 4. CURATED DEALS (ONLY IF REAL DISCOUNTS EXIST) */}
      {show("promoWeek") && deals.length > 0 && (
        <section className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8">
          <div className="rounded-[32px] border border-[#e7e7e4] bg-white p-7 sm:p-10">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="font-mono text-[11.5px] font-bold uppercase tracking-[0.14em] text-brand">
                  {copy.dealsEyebrow}
                </span>
                <h2 className="mt-1.5 text-[26px] font-extrabold tracking-[-0.025em] text-[#0b0d0c] sm:text-[32px]">
                  {copy.dealsTitle}
                </h2>
              </div>
              <Link
                href="/katalog?koleksi=promo"
                className="inline-flex items-center gap-1 text-[13.5px] font-bold text-[#0b0d0c] no-underline hover:text-brand"
              >
                {copy.viewAll} <ArrowUpRight size={15} />
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {deals.map((p) => {
                const d = realDiscount(p.price, p.originalPrice)!;
                return (
                  <Link
                    key={p.id}
                    href={`/produk/${p.slug}`}
                    className="group flex flex-col rounded-2xl border border-[#ecece9] bg-[#fafaf8] p-4 no-underline transition-all hover:border-[#111413] hover:bg-white"
                  >
                    <div className="relative flex aspect-[4/3] items-center justify-center rounded-xl bg-white p-4">
                      {p.images[0] && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={p.images[0]}
                          alt={p.name}
                          loading="lazy"
                          className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-105"
                        />
                      )}
                      <span className="absolute left-2.5 top-2.5 rounded-full bg-brand px-2 py-0.5 text-[10.5px] font-bold text-brand-ink">
                        −{d.percent}%
                      </span>
                    </div>
                    <span className="mt-3 font-mono text-[10.5px] uppercase tracking-wider text-[#6b6f6c]">{p.brand}</span>
                    <h3 className="mt-1 line-clamp-2 text-[14px] font-bold text-[#0b0d0c]">{p.name}</h3>
                    <div className="mt-auto pt-3">
                      <span className="block font-mono text-[11px] text-[#8b8e8a] line-through">
                        {rupiah(d.originalPrice, currency, locale)}
                      </span>
                      <span className="font-mono text-[15.5px] font-bold text-[#0b0d0c]">
                        {rupiah(d.price, currency, locale)}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 5. BRAND WALL & SPECIALIST SERVICES */}
      {(officialBrands.length > 0 || (show("services") && services.length > 0)) && (
        <section className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8">
          {officialBrands.length > 0 && (
            <div className="mb-12">
              <span className="font-mono text-[11.5px] font-bold uppercase tracking-[0.14em] text-[#6b6f6c]">
                {copy.brandsEyebrow}
              </span>
              <h2 className="mt-1.5 text-[24px] font-extrabold tracking-[-0.02em] text-[#0b0d0c]">{copy.brandsTitle}</h2>
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
                {officialBrands.map((b) => (
                  <Link
                    key={b.id}
                    href={`/katalog?merek=${encodeURIComponent(b.name)}`}
                    className="flex items-center justify-between rounded-2xl border border-[#e7e7e4] bg-white px-4 py-3.5 no-underline transition-colors hover:border-[#111413]"
                  >
                    <span className="truncate text-[14px] font-bold text-[#0b0d0c]">{b.name}</span>
                    <span className="font-mono text-[11px] text-[#8b8e8a]">
                      {b.productCount} {copy.productsCount}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {show("services") && services.length > 0 && (
            <div>
              <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <span className="font-mono text-[11.5px] font-bold uppercase tracking-[0.14em] text-[#6b6f6c]">
                    {copy.servicesEyebrow}
                  </span>
                  <h2 className="mt-1.5 text-[26px] font-extrabold tracking-[-0.025em] text-[#0b0d0c] sm:text-[32px]">
                    {copy.servicesTitle}
                  </h2>
                </div>
                <Link
                  href="/layanan"
                  className="inline-flex items-center gap-1 text-[13.5px] font-bold text-[#0b0d0c] no-underline hover:text-brand"
                >
                  {copy.viewAll} <ArrowUpRight size={15} />
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {services.slice(0, 3).map((svc) => (
                  <Link
                    key={svc.slug}
                    href={`/layanan/${svc.slug}`}
                    className="group flex flex-col justify-between rounded-[24px] border border-[#e7e7e4] bg-white p-6 no-underline transition-all hover:border-[#111413]"
                  >
                    <div>
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#f5f5f3] text-[#0b0d0c]">
                        <Wrench size={18} />
                      </span>
                      <h3 className="mt-4 text-[17px] font-bold text-[#0b0d0c]">{svc.name}</h3>
                      <p className="mt-1.5 line-clamp-2 text-[13.5px] leading-relaxed text-[#525854]">{svc.summary}</p>
                    </div>
                    <div className="mt-5 flex items-center justify-between border-t border-[#f0f0ed] pt-4 text-[13px] font-bold">
                      <span className="font-mono text-[#0b0d0c]">
                        {svc.price !== null ? rupiah(svc.price, currency, locale) : copy.inquireWa}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#0b0d0c] group-hover:text-brand">
                        {copy.servicesCta} <ArrowUpRight size={14} />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 6. VERIFIED TESTIMONIALS */}
      {show("testimonials") && testimonials.length > 0 && (
        <section className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8">
          <div className="mb-7">
            <span className="font-mono text-[11.5px] font-bold uppercase tracking-[0.14em] text-[#6b6f6c]">
              {locale === "en" ? "CUSTOMER REVIEWS" : "ULASAN PELANGGAN"}
            </span>
            <h2 className="mt-1.5 text-[26px] font-extrabold tracking-[-0.025em] text-[#0b0d0c] sm:text-[32px]">
              {locale === "en" ? `Trusted by ${tenant.name} customers.` : `Dipercaya pelanggan ${tenant.name}.`}
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {testimonials.map((t) => (
              <article key={t.id} className="flex flex-col justify-between rounded-[24px] border border-[#e7e7e4] bg-white p-6">
                <div>
                  {t.rating && <TestimonialStars value={t.rating} size={15} />}
                  <p className="mt-3 text-[14.5px] leading-relaxed text-[#1f2421]">&ldquo;{t.quote}&rdquo;</p>
                </div>
                <div className="mt-5 flex items-center gap-3 border-t border-[#f0f0ed] pt-4">
                  <TestimonialAvatar
                    name={t.name}
                    photoUrl={t.photoUrl}
                    className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#f1f3ed] text-xs font-bold text-[#111413]"
                  />
                  <div className="min-w-0">
                    <div className="truncate text-[13.5px] font-bold text-[#0b0d0c]">{t.name}</div>
                    <div className="truncate text-[12px] text-[#6b6f6c]">{testimonialMeta(t)}</div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* 7. STORE VISIT / CONTACT BANNER */}
      {show("storeLocation") && (
        <section className="mx-auto max-w-[1280px] px-4 pb-16 pt-8 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-8 rounded-[32px] bg-brand-2 p-8 text-brand-2-ink sm:p-12 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <span className="font-mono text-[11.5px] font-bold uppercase tracking-[0.14em] text-brand-2-accent">
                {copy.visitEyebrow}
              </span>
              <h2 className="mt-2 text-[28px] font-extrabold tracking-[-0.025em] text-brand-2-ink sm:text-[34px]">
                {store.homepageConfig?.storeSectionTitle || copy.visitTitle}
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-brand-2-ink/75">
                {store.address || copy.visitFallback}
              </p>
              {store.hours && (
                <p className="mt-3 inline-flex items-center gap-2 text-[13.5px] font-semibold text-brand-2-ink/90">
                  <Clock size={15} className="text-brand-2-accent" />
                  {store.hours}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <WhatsAppButton
                phone={store.whatsapp}
                message={waGeneralMessage}
                label={copy.specialistCta}
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-brand px-6 text-[14px] font-bold text-brand-ink no-underline transition-opacity hover:opacity-90"
                trackingData={{ inquiryType: "GENERAL" }}
              />
              {store.mapsUrl && (
                <Link
                  href="/lokasi"
                  className="inline-flex h-12 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 text-[14px] font-semibold text-brand-2-ink no-underline transition-colors hover:bg-white/20"
                >
                  <MapPin size={16} />
                  <span>{copy.openMaps}</span>
                </Link>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
