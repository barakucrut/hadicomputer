"use client";

import * as React from "react";
import {
  Save,
  Phone,
  MapPin,
  Globe,
  Palette,
  Layout,
  Lock,
  Check,
  Type,
  Sparkles,
  Sliders,
  ExternalLink,
  UploadCloud,
  Upload,
  Trash2,
  X,
  Search,
  Package,
} from "lucide-react";
import { Button } from "@/components/admin/ui/button";
import { Badge } from "@/components/admin/ui/badge";
import { Switch } from "@/components/admin/ui/switch";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/admin/ui/card";
import { CURRENCY_OPTIONS } from "@/lib/i18n/currency";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/admin/ui/toast";
import { SeoAnalyticsPanel, CatalogStockPanel } from "@/components/admin/settings/advanced-settings-panels";
import { ImageDropzone } from "@/components/admin/ui/image-dropzone";
import { SecondaryColorField } from "@/components/admin/settings/secondary-color-field";
import { ChangePasswordForm } from "@/components/account/change-password-dialog";

const FONT_OPTIONS = [
  {
    id: "Plus Jakarta Sans",
    name: "Plus Jakarta Sans",
    category: "Modern & Clean (Default)",
    description: "Sangat nyaman dibaca di mobile, rapi, dan seimbang.",
    sample: "ASUS ROG Strix G16 (2024) — Rp 24.500.000",
  },
  {
    id: "Inter",
    name: "Inter",
    category: "Minimalist & Professional",
    description: "Standar SaaS global, proporsional dan netral.",
    sample: "MSI Cubi N ADL Mini PC — Rp 4.299.000",
  },
  {
    id: "Poppins",
    name: "Poppins",
    category: "Geometric & Friendly",
    description: "Bentuk membulat modern yang bersahabat dan santai.",
    sample: "Lenovo Legion Pro 5i — Rp 28.999.000",
  },
  {
    id: "Outfit",
    name: "Outfit",
    category: "Futuristic & Tech-Forward",
    description: "Karakter tegas dan tajam, sangat cocok untuk toko gaming & custom PC.",
    sample: "GeForce RTX 4070 Ti Super 16GB OC Edition",
  },
  {
    id: "Space Grotesk",
    name: "Space Grotesk",
    category: "Cyberpunk & Distinctive",
    description: "Gaya monospaced-inspired yang kuat khas hardware enthusiasts.",
    sample: "Custom Liquid Cooling Watercooled Rig",
  },
];

const COLOR_PRESETS = [
  { name: "Crimson", hex: "#dd2028", label: "Merah Sporty" },
  { name: "Bitcom Cobalt", hex: "#0066cc", label: "Biru Elektrik (Plaza Bitcom)" },
  { name: "Emerald GeForce", hex: "#059669", label: "Hijau Tech & Hardware" },
  { name: "Cyber Violet", hex: "#7c3aed", label: "Ungu Kreator & Gaming" },
  { name: "Deep Obsidian", hex: "#0f172a", label: "Hitam Pekat Minimalis" },
  { name: "Amber Gold", hex: "#d97706", label: "Emas Mewah & Prestisius" },
];

const TEMPLATE_OPTIONS = [
  {
    id: "nordic-workspace",
    name: "Nordic Workspace",
    badge: "Modern Product Showroom",
    description: "Etalase premium yang lapang: sorotan produk besar, kategori ringkas, koleksi dengan filter dan perbandingan spesifikasi, serta layanan dan konsultasi personal. Mengikuti warna dan konten CMS toko.",
    tag: "Modern & Premium",
  },
  {
    id: "studio-flagship",
    name: "Studio Flagship",
    badge: "Bento Showcase (Baru)",
    description: "Gaya flagship store & Bento Grid modern: hero panggung gelap dengan hotspot, kartu produk dengan pilih varian RAM/SSD langsung di beranda, dinding merek resmi, dan siap bilingual ID/EN.",
    tag: "Premium & Global",
  },
  {
    id: "precision",
    name: "Precision",
    badge: "Spec-Sheet Store",
    description: "Bersih & presisi: pencarian besar di depan, hero bento dengan banner berharga coret, indeks kategori, papan harga, dinding logo merek, dan portofolio servis.",
    tag: "Clean & Awesome",
  },
  {
    id: "classic-retail",
    name: "Classic Hardware Retail",
    badge: "Mega-Store Catalog (Default)",
    description: "Tata letak padat dengan banner promo hero, pita 4 keunggulan toko, tab kategori populer, servis hardware, dan peta lokasi toko.",
    tag: "Teruji & Populer",
  },
  {
    id: "minimalist-boutique",
    name: "Minimalist Tech Boutique",
    badge: "Editorial Gallery",
    description: "Etalase terang dan tenang ala galeri. Satu produk sorotan berukuran besar, indeks kategori tipografis, kartu tanpa bingkai, dan cerita produk.",
    tag: "Modern & Premium",
  },
  {
    id: "gaming-arena",
    name: "Gaming Rig Arena",
    badge: "Dark Performance Showroom",
    description: "Etalase gelap bernuansa gaming dengan aksen glow warna toko, kartu produk berbasis spesifikasi, dan sorotan rakitan PC siap main.",
    tag: "Bold & Immersive",
  },
];

export default function AdminSettingsPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = React.useState<"appearance" | "homepage" | "contact" | "seo" | "catalog" | "security">("appearance");

  const [settings, setSettings] = React.useState<any>({
    storeName: "",
    tagline: "Teknologi untuk keseharianmu.",
    logoUrl: "",
    faviconUrl: "",
    primaryColor: "#dd2028",
    secondaryColor: "#111413",
    fontFamily: "Plus Jakarta Sans",
    whatsappNumber: "6285769000007",
    whatsappDefaultTemplate: "Halo, saya ingin berkonsultasi mengenai perangkat laptop/komputer.",
    address: "Jl. Ahmad Yani No. 45, Lantai 1",
    openHours: "Buka setiap hari: 08.00 – 22.00 WIB",
    mapsEmbedUrl: "",
    googleReviewUrl: "",
    socialInstagram: "",
    socialTiktok: "",
    socialFacebook: "",
    announcementText: "",
    isAnnouncementActive: false,
    locale: "id",
    currency: "IDR",
    homepageConfig: {
      templateId: "classic-retail",
      featuredTitle: "",
      featuredEyebrow: "DIPILIH UNTUKMU",
      featuredDescription: "",
      bestSellerTitle: "",
      bestSellerEyebrow: "KURASI OWNER",
      bestSellerDescription: "",
      waConsultLabel: "",
      waFloatingLabel: "",
      storeSectionTitle: "",
      storeSectionEyebrow: "SAMPAI KETEMU DI TOKO",
      storeSectionDescription: "",
      sections: {
        heroSlider: true,
        valueStrip: true,
        categories: true,
        promoWeek: true,
        featured: true,
        needs: true,
        latest: true,
        pcGaming: true,
        services: true,
        testimonials: true,
        storeLocation: true,
      },
    },
  });

  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);


  // Logo upload state
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const [uploadingLogo, setUploadingLogo] = React.useState(false);
  const [logoFileName, setLogoFileName] = React.useState<string>("");
  const [logoFileSize, setLogoFileSize] = React.useState<string>("");

  async function handleLogoUpload(file: File) {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp", "image/svg+xml"].includes(file.type)) {
      toast.error("Format file harus PNG, JPG, WebP, atau SVG!");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Ukuran file maksimal 2MB!");
      return;
    }

    setLogoFileName(file.name);
    const sizeInMb = (file.size / (1024 * 1024)).toFixed(2);
    setLogoFileSize(`${sizeInMb} MB`);

    setUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "logos");

      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Gagal mengunggah logo");
      }

      setSettings((prev: any) => ({ ...prev, logoUrl: data.url }));
      toast.success("Logo toko berhasil diunggah!");
    } catch (err: any) {
      console.error("Upload logo error:", err);
      toast.error(err.message || "Gagal mengunggah logo");
    } finally {
      setUploadingLogo(false);
    }
  }

  React.useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.settings) {
          const s = d.settings;
          const mergedConfig = {
            templateId: s.homepageConfig?.templateId || "classic-retail",
            featuredTitle: s.homepageConfig?.featuredTitle || `Pilihan ${s.storeName || "Toko"}, untuk harimu.`,
            featuredEyebrow: s.homepageConfig?.featuredEyebrow || "DIPILIH UNTUKMU",
            featuredDescription: s.homepageConfig?.featuredDescription || "Kenali perangkat yang bisa jadi teman aktivitasmu berikutnya.",
            bestSellerTitle: s.homepageConfig?.bestSellerTitle || `Favorit di ${s.storeName || "Toko"}`,
            bestSellerEyebrow: s.homepageConfig?.bestSellerEyebrow || "KURASI OWNER",
            bestSellerDescription: s.homepageConfig?.bestSellerDescription || "Koleksi produk paling diminati yang siap menemani produktivitas harianmu.",
            waConsultLabel: s.homepageConfig?.waConsultLabel || `Tanya ${s.storeName || "Toko"}`,
            waFloatingLabel: s.homepageConfig?.waFloatingLabel || `Tanya ${s.storeName || "Toko"} via WhatsApp`,
            storeSectionTitle: s.homepageConfig?.storeSectionTitle || "Lihat langsung. Ngobrol lebih nyaman.",
            storeSectionEyebrow: s.homepageConfig?.storeSectionEyebrow || "SAMPAI KETEMU DI TOKO",
            storeSectionDescription: s.homepageConfig?.storeSectionDescription || `Kenali pilihan perangkatmu dan diskusikan kebutuhan langsung dengan ${s.storeName || "kami"}.`,
            sections: {
              heroSlider: s.homepageConfig?.sections?.heroSlider !== false,
              valueStrip: s.homepageConfig?.sections?.valueStrip !== false,
              categories: s.homepageConfig?.sections?.categories !== false,
              promoWeek: s.homepageConfig?.sections?.promoWeek !== false,
              featured: s.homepageConfig?.sections?.featured !== false,
              needs: s.homepageConfig?.sections?.needs !== false,
              latest: s.homepageConfig?.sections?.latest !== false,
              pcGaming: s.homepageConfig?.sections?.pcGaming !== false,
              services: s.homepageConfig?.sections?.services !== false,
              testimonials: s.homepageConfig?.sections?.testimonials !== false,
              storeLocation: s.homepageConfig?.sections?.storeLocation !== false,
            },
          };

          setSettings({
            ...s,
            homepageConfig: mergedConfig,
          });
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  // Helper to adjust color brightness for hover/active states
  function adjustColorBrightness(hex: string, amount: number) {
    if (!hex || typeof hex !== "string" || !hex.startsWith("#")) return hex;
    let clean = hex.replace("#", "");
    if (clean.length === 3) {
      clean = clean.split("").map((c) => c + c).join("");
    }
    const num = parseInt(clean, 16);
    if (isNaN(num)) return hex;
    let r = (num >> 16) + amount;
    let g = ((num >> 8) & 0x00ff) + amount;
    let b = (num & 0x0000ff) + amount;
    r = Math.min(255, Math.max(0, r));
    g = Math.min(255, Math.max(0, g));
    b = Math.min(255, Math.max(0, b));
    return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
  }

  // Live real-time color theme reactivity:
  // Instantly updates CSS variables in CMS and broadcasts live to open storefront tabs
  React.useEffect(() => {
    if (settings.primaryColor && /^#[0-9A-Fa-f]{3,8}$/.test(settings.primaryColor)) {
      const color = settings.primaryColor;
      const darkerColor = adjustColorBrightness(color, -25);

      // Instantly update current page CSS variables
      document.documentElement.style.setProperty("--red", color);
      document.documentElement.style.setProperty("--red-dark", darkerColor);
      document.documentElement.style.setProperty("--border-focus", color);
      document.documentElement.style.setProperty("--ring", `${color}33`);

      // Broadcast live to open storefront tabs without requiring manual reload
      try {
        localStorage.setItem(
          "rigspace_live_theme_sync",
          JSON.stringify({
            primaryColor: color,
            secondaryColor: settings.secondaryColor,
            fontFamily: settings.fontFamily,
            timestamp: Date.now(),
          })
        );
      } catch {}
    }
  }, [settings.primaryColor, settings.secondaryColor, settings.fontFamily]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);

    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        toast.success("Pengaturan toko & tema berhasil disimpan!");
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || "Gagal menyimpan pengaturan toko.");
      }
    } catch {
      toast.error("Terjadi kesalahan saat menyimpan pengaturan toko.");
    } finally {
      setSaving(false);
    }
  }


  const toggleSection = (sectionKey: string) => {
    setSettings((prev: any) => ({
      ...prev,
      homepageConfig: {
        ...prev.homepageConfig,
        sections: {
          ...prev.homepageConfig?.sections,
          [sectionKey]: !prev.homepageConfig?.sections?.[sectionKey],
        },
      },
    }));
  };

  if (loading) {
    return <div className="p-8 text-center text-[#525854]">Memuat pengaturan toko...</div>;
  }

  const currentFont = FONT_OPTIONS.find((f) => f.id === settings.fontFamily) || FONT_OPTIONS[0];

  return (
    <div className="space-y-8 w-full pb-20">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-black text-[#111413] tracking-tight">Pengaturan Toko & Tampilan</h1>
            <Badge variant="secondary" className="font-bold text-xs">
              {settings.storeName}
            </Badge>
          </div>
          <p className="text-sm text-[#525854] mt-1">
            Kustomisasi branding, tipografi font, warna tema, serta tata letak etalase publik toko.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {activeTab !== "seo" && activeTab !== "catalog" && (
          <Button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 h-10 px-5 text-xs font-bold"
          >
            <Save size={16} />
            <span>{saving ? "Menyimpan..." : "Simpan Perubahan"}</span>
          </Button>
          )}
        </div>
      </div>

      {/* Tabs Navigation (Design Guide Standard: .admin-tabs-list & .admin-tab-trigger) */}
      <div className="admin-tabs-list" style={{ display: "inline-flex", backgroundColor: "#f1f3ed", padding: "4px", borderRadius: "10px", border: "1px solid var(--border)", gap: "4px" }}>
        <button
          type="button"
          onClick={() => setActiveTab("appearance")}
          className={`admin-tab-trigger ${activeTab === "appearance" ? "active" : ""}`}
        >
          <Palette size={15} />
          <span>Appearance & Tipografi</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("homepage")}
          className={`admin-tab-trigger ${activeTab === "homepage" ? "active" : ""}`}
        >
          <Layout size={15} />
          <span>Beranda & Section Builder</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("contact")}
          className={`admin-tab-trigger ${activeTab === "contact" ? "active" : ""}`}
        >
          <Phone size={15} />
          <span>Kontak & Lokasi Toko</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("seo")}
          className={`admin-tab-trigger ${activeTab === "seo" ? "active" : ""}`}
        >
          <Search size={15} />
          <span>SEO & Analitik</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("catalog")}
          className={`admin-tab-trigger ${activeTab === "catalog" ? "active" : ""}`}
        >
          <Package size={15} />
          <span>Katalog & Stok</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("security")}
          className={`admin-tab-trigger ${activeTab === "security" ? "active" : ""}`}
        >
          <Lock size={15} />
          <span>Keamanan & Password</span>
        </button>
      </div>

      {/* TAB 1: APPEARANCE & TYPOGRAPHY */}
      {activeTab === "appearance" && (
        <div className="space-y-6">
          {/* 1.0 Template Layout Selector */}
          <Card className="border-[#e5e5e2] shadow-sm rounded-2xl overflow-hidden">
            <CardHeader className="p-6 border-b border-[#e5e5e2] bg-[#fcfcfc]">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <Layout size={18} style={{ color: settings.primaryColor }} />
                  <span>Pilihan Template Desain Etalase</span>
                </CardTitle>
                <Badge variant="purple" className="text-[11px] font-bold">
                  {TEMPLATE_OPTIONS.length} Template Tersedia
                </Badge>
              </div>
              <CardDescription>
                Pilih arsitektur visual etalase publik yang paling mewakili karakter bisnis toko Anda.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {TEMPLATE_OPTIONS.map((tpl) => {
                  const currentTpl = settings.homepageConfig?.templateId || "classic-retail";
                  const isSelected = currentTpl === tpl.id;
                  return (
                    <div
                      key={tpl.id}
                      onClick={() =>
                        setSettings({
                          ...settings,
                          homepageConfig: {
                            ...settings.homepageConfig,
                            templateId: tpl.id,
                          },
                        })
                      }
                      className={`admin-choice-card ${isSelected ? "is-active" : ""}`}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          event.currentTarget.click();
                        }
                      }}
                      aria-pressed={isSelected}
                    >
                      <div className="flex flex-col gap-1.5 pr-8">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-[#111413] leading-tight">
                            {tpl.name}
                          </span>
                          <Badge variant="secondary" className="text-[10px]">
                            {tpl.tag}
                          </Badge>
                        </div>
                        <div className="text-[11px] font-semibold text-[#818779] leading-tight">
                          {tpl.badge}
                        </div>
                      </div>

                      {/* Large Prominent Checkmark Indicator */}
                      <div
                        className="admin-choice-indicator"
                        title={isSelected ? "Template Sedang Aktif" : "Pilih Template Ini"}
                      >
                        {isSelected && <Check size={14} strokeWidth={2.5} className="text-white" />}
                      </div>

                      <p className="text-xs text-[#525854] mt-3 leading-relaxed">
                        {tpl.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* 1.1 Font Family Selection (Selectable Choice Cards with Prominent Checkmark) */}
          <Card className="border-[#e5e5e2] shadow-sm rounded-2xl overflow-hidden">
            <CardHeader className="p-6 border-b border-[#e5e5e2] bg-[#fcfcfc]">
              <CardTitle className="text-base flex items-center gap-2">
                <Type size={18} style={{ color: settings.primaryColor }} />
                <span>Tipografi & Font Family</span>
              </CardTitle>
              <CardDescription>
                Pilih font utama yang akan digunakan di seluruh teks etalase, tombol, dan judul website toko.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {FONT_OPTIONS.map((f) => {
                  const isSelected = settings.fontFamily === f.id;
                  return (
                    <div
                      key={f.id}
                      onClick={() => setSettings({ ...settings, fontFamily: f.id })}
                      className={`admin-choice-card ${isSelected ? "is-active" : ""}`}
                      role="button"
                      tabIndex={0}
                      aria-pressed={isSelected}
                    >
                      <div className="flex flex-col gap-1 pr-8">
                        <div
                          data-preview-font="true"
                          style={{ fontFamily: `'${f.id}', sans-serif` }}
                          className="font-bold text-sm text-[#111413] leading-tight"
                        >
                          {f.name}
                        </div>
                        <div className="text-[11px] font-semibold text-[#818779] leading-tight">
                          {f.category}
                        </div>
                      </div>

                      {/* Large Prominent Checkmark Indicator */}
                      <div
                        className="admin-choice-indicator"
                        title={isSelected ? "Font Sedang Aktif" : "Pilih Font Ini"}
                      >
                        {isSelected && <Check size={14} strokeWidth={2.5} className="text-white" />}
                      </div>

                      <p className="text-xs text-[#525854] mt-2.5 leading-relaxed">
                        {f.description}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Live Font Preview Box */}
              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 mt-4">
                <span className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1">
                  Live Preview Tipografi ({currentFont.name}):
                </span>
                <div
                  data-preview-font="true"
                  style={{ fontFamily: `'${settings.fontFamily}', sans-serif` }}
                  className="space-y-1.5"
                >
                  <h3 data-preview-font="true" className="text-lg font-black text-[#111413]">
                    {settings.storeName} — Perangkat Tepat untuk Kebutuhanmu
                  </h3>
                  <p data-preview-font="true" className="text-sm text-gray-700">
                    {currentFont.sample}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 1.2 Warna Identitas Toko (Theme Accent & Color Preset Selector) */}
          <Card className="border-[#e5e5e2] shadow-sm rounded-2xl overflow-hidden">
            <CardHeader className="p-6 border-b border-[#e5e5e2] bg-[#fcfcfc]">
              <CardTitle className="text-base flex items-center gap-2">
                <Palette size={18} style={{ color: settings.primaryColor }} />
                <span>Warna Tema & Identitas Toko</span>
              </CardTitle>
              <CardDescription>
                Warna primer untuk tombol aksi utama (CTA, WhatsApp, pencarian), badge diskon & aksen navigasi. Warna sekunder untuk permukaan seperti topbar info & footer.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <Label className="text-xs font-bold text-[#111413]">Pilihan Cepat Warna Preset:</Label>
                  <span className="text-[11px] text-[#818779]">Klik kotak warna untuk memilih tema</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                  {COLOR_PRESETS.map((p) => {
                    const isSelected = settings.primaryColor?.toLowerCase() === p.hex.toLowerCase();
                    return (
                      <button
                        type="button"
                        key={p.hex}
                        onClick={() => setSettings({ ...settings, primaryColor: p.hex })}
                        className={`admin-color-preset-btn ${isSelected ? "is-active" : ""}`}
                        title={`Pilih tema ${p.name} (${p.hex})`}
                      >
                        <div
                          className="admin-color-preset-swatch"
                          style={{ backgroundColor: p.hex }}
                        >
                          {isSelected && <Check size={13} strokeWidth={2.5} className="text-white drop-shadow-xs" />}
                        </div>
                        <div className="flex flex-col min-w-0 flex-1">
                          <span className="text-xs font-bold text-[#111413] truncate">{p.name}</span>
                          <span className="text-[10px] font-mono text-[#525854] uppercase tracking-wider">{p.hex}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Divider with strictly guaranteed 16px spacing above and below */}
              <hr
                style={{
                  width: "100%",
                  height: "1px",
                  backgroundColor: "var(--border)",
                  border: "none",
                  margin: "16px 0",
                  display: "block",
                }}
              />

              <div className="space-y-2">
                <Label htmlFor="set-primary-color" className="text-xs font-bold text-[#111413]">
                  Custom Warna Primer (Hex Code)
                </Label>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                  <div className="col-span-1 flex items-center gap-2.5">
                    {/* Square color swatch button identical to presets */}
                    <div
                      style={{
                        position: "relative",
                        width: "36px",
                        height: "36px",
                        flexShrink: 0,
                      }}
                      title="Klik kotak warna untuk memilih warna custom"
                    >
                      <div
                        className="admin-color-preset-swatch"
                        style={{
                          backgroundColor: settings.primaryColor,
                          width: "36px",
                          height: "36px",
                          borderRadius: "8px",
                          border: "1.5px solid var(--border)",
                          boxShadow: "0 1px 3px rgba(0,0,0,0.08), inset 0 1px 2px rgba(0,0,0,0.15)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          cursor: "pointer",
                        }}
                      >
                        <Palette size={16} className="text-white drop-shadow-xs" />
                      </div>
                      <input
                        type="color"
                        id="set-primary-color-picker"
                        value={settings.primaryColor}
                        onChange={(e) => setSettings({ ...settings, primaryColor: e.target.value })}
                        style={{
                          position: "absolute",
                          top: 0,
                          left: 0,
                          width: "100%",
                          height: "100%",
                          opacity: 0,
                          cursor: "pointer",
                        }}
                      />
                    </div>

                    <Input
                      id="set-primary-color"
                      type="text"
                      value={settings.primaryColor}
                      onChange={(e) => setSettings({ ...settings, primaryColor: e.target.value })}
                      className="font-mono uppercase font-bold text-xs"
                      style={{
                        height: "36px",
                        width: "100%",
                        minWidth: 0,
                        flex: "1 1 0%",
                      }}
                    />
                  </div>
                </div>

                <span className="admin-form-hint">
                  Format: #RRGGBB (misal: #0066CC untuk Plaza Bitcom)
                </span>
              </div>

              <hr
                style={{
                  width: "100%",
                  height: "1px",
                  backgroundColor: "var(--border)",
                  border: "none",
                  margin: "16px 0",
                  display: "block",
                }}
              />

              <SecondaryColorField
                value={settings.secondaryColor || ""}
                primary={settings.primaryColor}
                onChange={(hex) => setSettings({ ...settings, secondaryColor: hex })}
              />
            </CardContent>
          </Card>

          {/* 1.3 Branding & Logo (Drag & Drop Dropzone) */}
          <Card className="border-[#e5e5e2] shadow-sm rounded-2xl overflow-hidden">
            <CardHeader className="p-6 border-b border-[#e5e5e2] bg-[#fcfcfc]">
              <CardTitle className="text-base flex items-center gap-2">
                <Globe size={18} style={{ color: settings.primaryColor }} />
                <span>Identitas Toko & Logo</span>
              </CardTitle>
              <CardDescription>
                Nama resmi dan gambar logo yang akan muncul di header atas dan footer etalase toko.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="set-name" className="text-xs font-bold text-[#111413]">Nama Toko *</Label>
                  <Input
                    id="set-name"
                    type="text"
                    required
                    value={settings.storeName}
                    onChange={(e) => setSettings({ ...settings, storeName: e.target.value })}
                    className="text-xs font-bold h-10 mt-1"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="set-tagline" className="text-xs font-bold text-[#111413]">Tagline Singkat Toko</Label>
                  <Input
                    id="set-tagline"
                    type="text"
                    value={settings.tagline}
                    onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                    className="text-xs h-10 mt-1"
                    placeholder="e.g. Solusi Lengkap Komputer & Laptop Terpercaya"
                  />
                </div>
              </div>

              {/* Drag & Drop Logo Upload Area with 16px vertical distance */}
              <div className="space-y-3 pt-2">
                <div>
                  <Label className="text-xs font-bold text-[#111413]">Logo Toko (Header & Footer)</Label>
                </div>

                {/* Hidden File Input */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={(e) => {
                    if (e.target.files?.[0]) handleLogoUpload(e.target.files[0]);
                  }}
                  className="hidden"
                />

                {settings.logoUrl ? (
                  <div
                    className="admin-dropzone flex flex-col items-center justify-center py-5 text-center"
                    style={{ cursor: "default" }}
                  >
                    {/* Centered Thumbnail Image Preview (Compact 50%) */}
                    <div className="admin-logo-preview-box mb-2 shadow-xs">
                      <img
                        src={settings.logoUrl}
                        alt="Logo Toko"
                        className="object-contain"
                      />
                    </div>

                    {/* Centered File Name */}
                    <p className="text-xs font-bold text-[#111413] max-w-sm truncate">
                      {logoFileName || settings.logoUrl.split("/").pop() || "Logo Toko"}
                    </p>

                    {/* Centered File Size / Meta */}
                    <p className="text-[11px] text-[#525854] mt-0.5 font-medium">
                      {logoFileSize || "Logo Toko Aktif"}
                    </p>

                    {/* Standard Remove File Button */}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSettings((prev: any) => ({ ...prev, logoUrl: "" }));
                        setLogoFileName("");
                        setLogoFileSize("");
                      }}
                      className="mt-3 flex items-center gap-1.5 h-8 px-3.5 text-xs font-bold"
                    >
                      <X size={13} />
                      <span>Remove file</span>
                    </Button>
                  </div>
                ) : (
                  <div
                    className={`admin-dropzone ${isDragging ? "is-dragging" : ""}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      if (e.dataTransfer.files?.[0]) {
                        handleLogoUpload(e.dataTransfer.files[0]);
                      }
                    }}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <UploadCloud size={36} className="text-[#818779] mx-auto mb-2" />
                    <p className="text-sm font-bold text-[#111413]">
                      {uploadingLogo ? "Mengunggah Logo..." : "Tarik & Lepas File Logo ke Sini"}
                    </p>
                    <p className="text-xs text-[#525854] mt-1">
                      atau <span className="text-red-600 font-bold underline">klik untuk memilih dari komputer</span>
                    </p>
                    <p className="admin-form-hint mt-2">
                      Format: PNG transparan, JPEG, WebP, SVG (maks. 15MB) — otomatis dikompres &amp; dirapikan
                    </p>
                  </div>
                )}
              </div>

              {/* Favicon: ikon di tab browser & bookmark */}
              <div className="space-y-3 pt-2">
                <div>
                  <Label className="text-xs font-bold text-[#111413]">Favicon (Ikon Tab Browser)</Label>
                  <span className="admin-form-hint">
                    Gambar persegi, minimal 64×64 px (disarankan 512×512, PNG transparan / SVG). Kosong = memakai ikon Rigspace.
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-4 items-start">
                  <ImageDropzone
                    value={settings.faviconUrl || null}
                    onChange={(url) => setSettings((prev: any) => ({ ...prev, faviconUrl: url || "" }))}
                    folder="favicons"
                    label="Unggah Favicon"
                    hint="PNG / SVG / WebP — otomatis dikompres."
                    previewHeight={72}
                  />
                  {/* Pratinjau tab browser */}
                  <div className="rounded-xl border border-[#e5e3dd] bg-[#f4f4f1] p-3 w-full md:w-64">
                    <p className="text-[11px] font-bold text-[#525854] mb-2">Pratinjau tab</p>
                    <div className="flex items-center gap-2 rounded-t-lg bg-white px-3 py-2 shadow-xs">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={settings.faviconUrl || "/rigspace-icon.svg"}
                        alt=""
                        className="h-4 w-4 shrink-0 rounded-[3px] object-contain"
                      />
                      <span className="truncate text-xs text-[#111413]">{settings.storeName || "Nama Toko"}</span>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 2: HOMEPAGE & SECTION BUILDER */}
      {activeTab === "homepage" && (
        <div className="space-y-6">
          {/* 2.1 Custom Wording */}
          <Card className="border-[#e5e5e2] shadow-sm rounded-2xl overflow-hidden">
            <CardHeader className="p-6 border-b border-[#e5e5e2] bg-[#fcfcfc]">
              <CardTitle className="text-base flex items-center gap-2">
                <Sparkles size={18} style={{ color: settings.primaryColor }} />
                <span>Kustomisasi Teks & Sapaan Toko</span>
              </CardTitle>
              <CardDescription>
                Ubah judul dan teks khas toko Anda agar etalase terasa sangat personal dan berkarakter.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="set-featured-title" className="text-xs font-bold text-[#111413]">
                    Judul Section Pilihan Toko
                  </Label>
                  <Input
                    id="set-featured-title"
                    type="text"
                    value={settings.homepageConfig?.featuredTitle || ""}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        homepageConfig: {
                          ...settings.homepageConfig,
                          featuredTitle: e.target.value,
                        },
                      })
                    }
                    placeholder={`Pilihan ${settings.storeName}, untuk harimu.`}
                    className="text-xs h-10 mt-1 font-bold"
                  />
                  <span className="admin-form-hint">
                    Muncul di atas daftar produk rekomendasi utama.
                  </span>
                </div>

                <div>
                  <Label htmlFor="set-bestseller-title" className="text-xs font-bold text-[#111413]">
                    Judul Section Produk Terpopuler
                  </Label>
                  <Input
                    id="set-bestseller-title"
                    type="text"
                    value={settings.homepageConfig?.bestSellerTitle || ""}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        homepageConfig: {
                          ...settings.homepageConfig,
                          bestSellerTitle: e.target.value,
                        },
                      })
                    }
                    placeholder={`Favorit di ${settings.storeName}.`}
                    className="text-xs h-10 mt-1 font-bold"
                  />
                  <span className="admin-form-hint">
                    Muncul di atas daftar produk terlaris / kurasi owner.
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="set-wa-header" className="text-xs font-bold text-[#111413]">
                    Label Tombol WhatsApp Header
                  </Label>
                  <Input
                    id="set-wa-header"
                    type="text"
                    value={settings.homepageConfig?.waConsultLabel || ""}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        homepageConfig: {
                          ...settings.homepageConfig,
                          waConsultLabel: e.target.value,
                        },
                      })
                    }
                    placeholder={`Tanya ${settings.storeName}`}
                    className="text-xs h-10 mt-1"
                  />
                </div>

                <div>
                  <Label htmlFor="set-wa-floating" className="text-xs font-bold text-[#111413]">
                    Label Tombol WA Melayang Mobile
                  </Label>
                  <Input
                    id="set-wa-floating"
                    type="text"
                    value={settings.homepageConfig?.waFloatingLabel || ""}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        homepageConfig: {
                          ...settings.homepageConfig,
                          waFloatingLabel: e.target.value,
                        },
                      })
                    }
                    placeholder={`Tanya ${settings.storeName} via WhatsApp`}
                    className="text-xs h-10 mt-1"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 2.2 Show / Hide Section Toggles */}
          <Card className="border-[#e5e5e2] shadow-sm rounded-2xl overflow-hidden">
            <CardHeader className="p-6 border-b border-[#e5e5e2] bg-[#fcfcfc]">
              <CardTitle className="text-base flex items-center gap-2">
                <Sliders size={18} style={{ color: settings.primaryColor }} />
                <span>Saklar Tampilan Section Beranda (Show / Hide)</span>
              </CardTitle>
              <CardDescription>
                Aktifkan atau sembunyikan section yang ingin ditampilkan di etalase depan toko Anda. Klik pada kartu atau tombol saklar untuk mengubah status tampil.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  {
                    key: "heroSlider",
                    label: "Banner Hero Promo Slider",
                    desc: "Carousel gambar promosi besar di bagian paling atas beranda.",
                  },
                  {
                    key: "valueStrip",
                    label: "Value Strip (4 Keunggulan Toko)",
                    desc: "Pita 4 kartu benefit belanja & konsultasi di toko Anda.",
                  },
                  {
                    key: "categories",
                    label: "Katalog Kategori Populer",
                    desc: "Grid ikon kategori perangkat (Laptop, PC, Komponen, Aksesoris).",
                  },
                  {
                    key: "promoWeek",
                    label: "Promo Minggu Ini (Special Deals)",
                    desc: "Koleksi produk yang sedang promo potongan harga & diskon.",
                  },
                  {
                    key: "featured",
                    label: "Produk Pilihan Rekomendasi (Featured)",
                    desc: "Katalog kurasi produk terbaik pilihan toko.",
                  },
                  {
                    key: "needs",
                    label: "Berdasarkan Kebutuhan (Kuliah, Kerja, Gaming)",
                    desc: "Pilihan belanja berdasarkan gaya hidup & skenario penggunaan.",
                  },
                  {
                    key: "latest",
                    label: "Produk Terbaru (New Arrivals)",
                    desc: "Daftar unit inventaris yang baru saja masuk katalog.",
                  },
                  {
                    key: "pcGaming",
                    label: "PC Desktop & Setup Impian (Rakit PC)",
                    desc: "Section khusus PC rakitan dan banner ajakan merakit PC.",
                  },
                  {
                    key: "services",
                    label: "Layanan & Servis Perangkat",
                    desc: "Kartu jasa servis, perawatan, dan reparasi perangkat.",
                  },
                  {
                    key: "testimonials",
                    label: "Testimoni Pelanggan",
                    desc: "Kartu kutipan pelanggan dari menu Testimoni (tersembunyi bila belum ada).",
                  },
                  {
                    key: "storeLocation",
                    label: "Peta Lokasi Toko & Google Maps",
                    desc: "Embed interaktif peta fisik toko beserta alamat dan jam buka.",
                  },
                ].map((s) => {
                  const isActive = settings.homepageConfig?.sections?.[s.key] !== false;
                  return (
                    <div
                      key={s.key}
                      onClick={() => toggleSection(s.key)}
                      className={`p-4 rounded-xl border flex items-center justify-between gap-4 cursor-pointer transition-all select-none ${
                        isActive
                          ? "border-[#d8d8d4] bg-white shadow-xs hover:border-[#b0b0a8]"
                          : "border-[#e5e5e2] bg-[#f9f9f8] opacity-70 hover:opacity-90"
                      }`}
                    >
                      <div className="min-w-0 flex-1 pr-2">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="font-bold text-xs text-[#111413]">{s.label}</span>
                          <Badge
                            variant={isActive ? "success" : "secondary"}
                            className="text-[10px] px-2 py-0.5"
                          >
                            {isActive ? "Tampil" : "Nonaktif"}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-[#525854] leading-snug">{s.desc}</p>
                      </div>
                      <div onClick={(e) => e.stopPropagation()} className="shrink-0 flex items-center">
                        <Switch
                          checked={isActive}
                          onCheckedChange={() => toggleSection(s.key)}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 3: KONTAK & LOKASI TOKO */}
      {activeTab === "contact" && (
        <div className="space-y-6">
          <Card className="border-[#e5e5e2] shadow-sm rounded-2xl overflow-hidden">
            <CardHeader className="p-6 border-b border-[#e5e5e2] bg-[#fcfcfc]">
              <CardTitle className="text-base flex items-center gap-2">
                <Phone size={18} style={{ color: settings.primaryColor }} />
                <span>Kontak Resmi WhatsApp</span>
              </CardTitle>
              <CardDescription>
                Nomor ini digunakan di seluruh tombol WhatsApp toko untuk mengarahkan pembeli langsung ke customer service Anda.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div>
                <Label htmlFor="set-wa" className="text-xs font-bold text-[#111413]">
                  Nomor WhatsApp Toko (Format Internasional: 628...) *
                </Label>
                <Input
                  id="set-wa"
                  type="text"
                  required
                  value={settings.whatsappNumber}
                  onChange={(e) => setSettings({ ...settings, whatsappNumber: e.target.value })}
                  className="font-mono font-bold text-xs h-10 mt-1"
                />
              </div>

              <div>
                <Label htmlFor="set-wa-tpl" className="text-xs font-bold text-[#111413]">
                  Template Pesan WhatsApp Default
                </Label>
                <textarea
                  id="set-wa-tpl"
                  rows={2}
                  value={settings.whatsappDefaultTemplate}
                  onChange={(e) =>
                    setSettings({ ...settings, whatsappDefaultTemplate: e.target.value })
                  }
                  className="shadcn-input text-xs h-auto py-2.5 mt-1"
                />
              </div>
            </CardContent>
          </Card>

          <Card className="border-[#e5e5e2] shadow-sm rounded-2xl overflow-hidden">
            <CardHeader className="p-6 border-b border-[#e5e5e2] bg-[#fcfcfc]">
              <CardTitle className="text-base flex items-center gap-2">
                <MapPin size={18} style={{ color: settings.primaryColor }} />
                <span>Alamat Fisik & Jam Buka</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div>
                <Label htmlFor="set-address" className="text-xs font-bold text-[#111413]">
                  Alamat Lengkap Toko
                </Label>
                <textarea
                  id="set-address"
                  rows={2}
                  value={settings.address}
                  onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                  className="shadcn-input text-xs h-auto py-2.5 mt-1"
                  placeholder="e.g. Jl. PB Sudirman No. 12, Jember"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="set-locale" className="text-xs font-bold text-[#111413]">
                    Bahasa Etalase Toko
                  </Label>
                  <Select
                    id="set-locale"
                    value={settings.locale || "id"}
                    onChange={(e) => {
                      const next = e.target.value;
                      setSettings({
                        ...settings,
                        locale: next,
                        currency: next === "en" && settings.currency === "IDR" ? "USD" : settings.currency || "IDR",
                      });
                    }}
                    className="text-xs h-10 mt-1"
                  >
                    <option value="id">Indonesia (ID)</option>
                    <option value="en">English (EN)</option>
                  </Select>
                  <span className="admin-form-hint">
                    Mengubah teks bawaan etalase (tombol WA, stok, ketersediaan, &amp; SEO).
                  </span>
                </div>
                <div>
                  <Label htmlFor="set-currency" className="text-xs font-bold text-[#111413]">
                    Mata Uang Etalase
                  </Label>
                  <Select
                    id="set-currency"
                    value={settings.currency || "IDR"}
                    onChange={(e) => setSettings({ ...settings, currency: e.target.value })}
                    className="text-xs h-10 mt-1"
                  >
                    {CURRENCY_OPTIONS.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </Select>
                  <span className="admin-form-hint">
                    Format harga di seluruh katalog &amp; pesan WhatsApp produk.
                  </span>
                </div>
              </div>

              <div>
                <Label htmlFor="set-hours" className="text-xs font-bold text-[#111413]">
                  Jam Operasional / Buka Toko
                </Label>
                <Input
                  id="set-hours"
                  type="text"
                  value={settings.openHours}
                  onChange={(e) => setSettings({ ...settings, openHours: e.target.value })}
                  className="text-xs h-10 mt-1"
                  placeholder="e.g. Buka setiap hari: 08.00 – 21.00 WIB"
                />
              </div>

              <div>
                <Label htmlFor="set-maps" className="text-xs font-bold text-[#111413]">
                  Google Maps Embed URL
                </Label>
                <Input
                  id="set-maps"
                  type="text"
                  value={settings.mapsEmbedUrl || ""}
                  onChange={(e) => setSettings({ ...settings, mapsEmbedUrl: e.target.value })}
                  placeholder="https://www.google.com/maps/embed?..."
                  className="font-mono text-xs h-10 mt-1"
                />
                <span className="admin-form-hint">
                  Buka Google Maps → Bagikan → Sematkan peta → Salin link src iframe.
                </span>
              </div>

              <div>
                <Label htmlFor="set-review-url" className="text-xs font-bold text-[#111413]">
                  Link Ulasan Google
                </Label>
                <Input
                  id="set-review-url"
                  type="url"
                  value={settings.googleReviewUrl || ""}
                  onChange={(e) => setSettings({ ...settings, googleReviewUrl: e.target.value })}
                  placeholder="https://g.page/r/.../review"
                  className="font-mono text-xs h-10 mt-1"
                />
                <span className="admin-form-hint">
                  Opsional. Jika diisi, tombol &ldquo;Lihat semua ulasan di Google&rdquo; muncul di bawah testimoni etalase.
                </span>
              </div>
            </CardContent>
          </Card>

          <Card className="border-[#e5e5e2] shadow-sm rounded-2xl overflow-hidden">
            <CardHeader className="p-6 border-b border-[#e5e5e2] bg-[#fcfcfc]">
              <CardTitle className="text-base flex items-center gap-2">
                <Globe size={18} style={{ color: settings.primaryColor }} />
                <span>Media Sosial Resmi</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="set-ig" className="text-xs font-bold text-[#111413]">
                    Akun Instagram
                  </Label>
                  <Input
                    id="set-ig"
                    type="text"
                    value={settings.socialInstagram || ""}
                    onChange={(e) => setSettings({ ...settings, socialInstagram: e.target.value })}
                    placeholder="@plazabitcom"
                    className="text-xs h-10 mt-1"
                  />
                </div>

                <div>
                  <Label htmlFor="set-tiktok" className="text-xs font-bold text-[#111413]">
                    Akun TikTok
                  </Label>
                  <Input
                    id="set-tiktok"
                    type="text"
                    value={settings.socialTiktok || ""}
                    onChange={(e) => setSettings({ ...settings, socialTiktok: e.target.value })}
                    placeholder="@plazabitcom"
                    className="text-xs h-10 mt-1"
                  />
                </div>

                <div>
                  <Label htmlFor="set-fb" className="text-xs font-bold text-[#111413]">
                    Halaman Facebook
                  </Label>
                  <Input
                    id="set-fb"
                    type="text"
                    value={settings.socialFacebook || ""}
                    onChange={(e) => setSettings({ ...settings, socialFacebook: e.target.value })}
                    placeholder="Plaza Bitcom Jember"
                    className="text-xs h-10 mt-1"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB: SEO & ANALITIK */}
      {activeTab === "seo" && <SeoAnalyticsPanel primaryColor={settings.primaryColor} />}

      {/* TAB: KATALOG & STOK */}
      {activeTab === "catalog" && <CatalogStockPanel primaryColor={settings.primaryColor} />}

      {/* TAB 4: KEAMANAN & PASSWORD */}
      {activeTab === "security" && (
        <Card className="border-[#e5e5e2] shadow-sm rounded-2xl overflow-hidden max-w-2xl">
          <CardHeader className="p-6 border-b border-[#e5e5e2] bg-[#fcfcfc]">
            <CardTitle className="text-base flex items-center gap-2">
              <Lock size={18} style={{ color: settings.primaryColor }} />
              <span>Ubah Password Akun Pengelola</span>
            </CardTitle>
            <CardDescription>
              Perbarui kata sandi akun Anda. Bisa juga lewat tombol &quot;Ubah Password&quot; di sidebar.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <ChangePasswordForm endpoint="/api/admin/auth/change-password" submitLabel="Update Password" />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
