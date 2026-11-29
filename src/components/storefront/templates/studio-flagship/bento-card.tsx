"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Product } from "@/lib/types";
import { effectiveOffer, getAvailabilityLabel, getProductDiscount, priceLabel, rupiah } from "@/lib/catalog";
import { useStoreSettings } from "@/components/store-context";
import { getFlagshipCopy } from "./model";

const DOT_CLS: Record<Product["availability"], string> = {
  tersedia: "bg-[#16a34a]",
  preorder: "bg-[#d97706]",
  habis: "bg-[#9ca3af]",
};

/**
 * Kartu produk Bento untuk template Studio Flagship.
 * Pembeli dapat langsung mengklik pill varian (RAM/SSD/GPU) di kartu beranda
 * untuk melihat harga & ketersediaan tiap konfigurasi secara instan.
 */
export function FlagshipProductCard({ product }: { product: Product }) {
  const store = useStoreSettings();
  const locale = store?.locale ?? "id";
  const currency = store?.currency ?? "IDR";
  const copy = getFlagshipCopy(locale);

  const [selectedVariantId, setSelectedVariantId] = React.useState<string | undefined>(product.variants[0]?.id);
  const selectedVariant = product.variants.find((v) => v.id === selectedVariantId);
  const offer = effectiveOffer(product, selectedVariant);
  const discount = getProductDiscount(product, selectedVariant);
  const image = product.images[0];
  const specChips = product.specs.slice(0, 3);

  return (
    <article className="group flex flex-col overflow-hidden rounded-[24px] border border-[#e7e7e4] bg-white transition-all duration-300 hover:-translate-y-1 hover:border-[#d4d4cf] hover:shadow-[0_24px_56px_-28px_rgba(11,13,12,0.18)]">
      {/* Stage gambar studio */}
      <Link
        href={`/produk/${product.slug}`}
        className="relative flex aspect-[4/3] items-center justify-center overflow-hidden bg-[#f6f6f4] p-7 no-underline"
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt={product.name}
            loading="lazy"
            className="max-h-full max-w-full object-contain transition-transform duration-500 ease-out group-hover:scale-[1.06]"
          />
        ) : (
          <span className="text-xs font-semibold uppercase tracking-widest text-[#9a9d99]">{product.brand}</span>
        )}

        {/* Badge kiri atas: diskon nyata atau kondisi bekas */}
        <div className="absolute left-4 top-4 flex flex-wrap items-center gap-1.5">
          {discount && (
            <span className="rounded-full bg-brand px-2.5 py-1 text-[11px] font-bold tracking-tight text-brand-ink">
              −{discount.percent}%
            </span>
          )}
          {product.condition === "bekas" && (
            <span className="rounded-full bg-[#111413] px-2.5 py-1 text-[11px] font-semibold text-white">
              {locale === "en" ? "Refurbished" : "Bekas Pilihan"}
            </span>
          )}
        </div>

        {/* Status stok kanan atas */}
        <span className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full border border-[#e7e7e4] bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#111413] backdrop-blur-sm">
          <i className={`h-1.5 w-1.5 rounded-full ${DOT_CLS[offer.availability]}`} />
          {product.stockLabel || getAvailabilityLabel(offer.availability, locale)}
        </span>
      </Link>

      {/* Isi kartu */}
      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-center justify-between gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6b6f6c]">
          <span className="truncate">{product.brand}</span>
          <span>{product.code}</span>
        </div>

        <Link
          href={`/produk/${product.slug}`}
          className="mt-2 line-clamp-2 text-[17px] font-bold leading-snug tracking-[-0.015em] text-[#0b0d0c] no-underline transition-colors hover:text-brand"
        >
          {product.name}
        </Link>

        {/* Chip spek ringkas */}
        {specChips.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {specChips.map((s) => (
              <span
                key={`${s.name}-${s.value}`}
                className="rounded-md border border-[#ecece9] bg-[#fafaf8] px-2 py-0.5 font-mono text-[11px] text-[#3d413e]"
              >
                {s.value}
              </span>
            ))}
          </div>
        )}

        {/* Pilihan Varian Interaktif langsung di kartu */}
        {product.variants.length > 1 && (
          <div className="mt-4">
            <span className="mb-1.5 block text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#8b8e8a]">
              {copy.variantsHint}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {product.variants.slice(0, 4).map((v) => {
                const active = v.id === selectedVariantId;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVariantId(v.id)}
                    aria-pressed={active}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11.5px] font-semibold transition-all ${
                      active
                        ? "border-[#111413] bg-[#111413] text-white"
                        : "border-[#e5e5e2] bg-white text-[#3d413e] hover:border-[#111413]"
                    }`}
                  >
                    {v.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Harga + tombol detail */}
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-[#f0f0ed] pt-5" style={{ marginTop: "20px" }}>
          <div className="min-w-0">
            {discount && (
              <div className="flex items-center gap-1.5 font-mono text-[11.5px] text-[#8b8e8a]">
                <span className="line-through">{rupiah(discount.originalPrice, currency, locale)}</span>
                <span className="font-semibold text-[#15803d]">
                  {copy.saveLabel} {rupiah(discount.savings, currency, locale)}
                </span>
              </div>
            )}
            <div className="mt-0.5 font-mono text-[18px] font-bold tracking-tight text-[#0b0d0c]">
              {priceLabel(offer.price, currency, locale)}
            </div>
          </div>

          <Link
            href={`/produk/${product.slug}`}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-brand px-3.5 text-[12.5px] font-bold text-brand-ink no-underline transition-opacity hover:opacity-90"
          >
            <span>{copy.viewDetails}</span>
            <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>
    </article>
  );
}
