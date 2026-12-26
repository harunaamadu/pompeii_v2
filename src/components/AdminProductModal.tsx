import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { Product, ProductCategory } from '../types/store';

interface AdminProductModalProps {
  open: boolean;
  editingProduct: Product | null;
  currentStock: number;
  currentWarehouse: string;
  currentThreshold: number;
  onClose: () => void;
  onSave: (product: Product, initialStock: number) => Promise<void>;
}

const IMAGE_PRESETS = [
  { label: 'Headphones Studio', value: '/src/assets/images/product_obsidian_headphones_1798206487730.jpg' },
  { label: 'Alabaster Lamp', value: '/src/assets/images/product_alabaster_lamp_1798206490391.jpg' },
  { label: 'Espresso Brewer', value: '/src/assets/images/product_espresso_brewer_1798206488827.jpg' },
  { label: 'Mechanical Keyboard', value: '/src/assets/images/product_mechanical_keyboard_1798206491276.jpg' },
  { label: 'Acoustic Speaker', value: '/src/assets/images/product_ceramic_speaker_1798206488994.jpg' },
  { label: 'Hero Collection', value: '/src/assets/images/hero_pompeii_collection_1798206489567.jpg' },
];

export function AdminProductModal({
  open,
  editingProduct,
  currentStock,
  currentWarehouse,
  currentThreshold,
  onClose,
  onSave,
}: AdminProductModalProps) {
  const [name, setName] = useState('');
  const [id, setId] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Audio');
  const [priceDollars, setPriceDollars] = useState('199');
  const [compareAtDollars, setCompareAtDollars] = useState('');
  const [summary, setSummary] = useState('');
  const [material, setMaterial] = useState('');
  const [dimensions, setDimensions] = useState('');
  const [variantsText, setVariantsText] = useState('Obsidian, Warm Silver');
  const [tagsText, setTagsText] = useState('minimal, studio');
  const [imageUrl, setImageUrl] = useState(IMAGE_PRESETS[0].value);
  const [svgKey, setSvgKey] = useState<'' | 'cable-dock' | 'acoustic-stand' | 'studio-tray'>('');
  const [stock, setStock] = useState('10');
  const [threshold, setThreshold] = useState('4');
  const [warehouseCode, setWarehouseCode] = useState('EU-MIL-01');
  const [featured, setFeatured] = useState(false);
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingProduct) {
      setName(editingProduct.name);
      setId(editingProduct.id);
      setSku(editingProduct.sku);
      setCategory(editingProduct.category);
      setPriceDollars((editingProduct.priceCents / 100).toFixed(editingProduct.priceCents % 100 === 0 ? 0 : 2));
      setCompareAtDollars(
        editingProduct.compareAtCents
          ? (editingProduct.compareAtCents / 100).toFixed(editingProduct.compareAtCents % 100 === 0 ? 0 : 2)
          : '',
      );
      setSummary(editingProduct.summary);
      setMaterial(editingProduct.material);
      setDimensions(editingProduct.dimensions);
      setVariantsText(editingProduct.variants.join(', '));
      setTagsText(editingProduct.tags.join(', '));
      setImageUrl(editingProduct.imageUrl ?? '');
      setSvgKey(editingProduct.svgKey ?? '');
      setStock(String(currentStock));
      setThreshold(String(currentThreshold));
      setWarehouseCode(currentWarehouse || 'EU-MIL-01');
      setFeatured(editingProduct.featured);
      setActive(editingProduct.active);
    } else {
      setName('');
      setId('');
      setSku('PMP-NEW-100');
      setCategory('Audio');
      setPriceDollars('199');
      setCompareAtDollars('');
      setSummary('');
      setMaterial('Anodized aluminum');
      setDimensions('180 x 120 x 60 mm');
      setVariantsText('Obsidian, Warm Silver');
      setTagsText('studio, minimal');
      setImageUrl(IMAGE_PRESETS[0].value);
      setSvgKey('');
      setStock('12');
      setThreshold('4');
      setWarehouseCode('EU-MIL-01');
      setFeatured(false);
      setActive(true);
    }
  }, [open, editingProduct, currentStock, currentWarehouse, currentThreshold]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const deriveSlug = (val: string) =>
    val
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanName = name.trim();
    const cleanId = (editingProduct ? editingProduct.id : id.trim() || deriveSlug(cleanName)).toLowerCase();
    const cleanSku = sku.trim().toUpperCase();
    const priceCents = Math.round(Number(priceDollars) * 100);
    const compareAtCents = compareAtDollars.trim()
      ? Math.round(Number(compareAtDollars) * 100)
      : undefined;
    const stockNum = Math.max(0, Math.round(Number(stock) || 0));
    const thresholdNum = Math.max(1, Math.round(Number(threshold) || 4));
    const variants = variantsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 5);
    const tags = tagsText
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 6);

    if (cleanName.length < 2) {
      setError('Product name must be at least 2 characters.');
      return;
    }
    if (!/^[a-z0-9_-]{2,64}$/.test(cleanId)) {
      setError('ID must contain only lowercase letters, numbers, hyphens, or underscores.');
      return;
    }
    if (!/^[A-Z0-9-]{2,32}$/.test(cleanSku)) {
      setError('SKU must be uppercase alphanumeric with hyphens (e.g. PMP-AUD-205).');
      return;
    }
    if (!Number.isFinite(priceCents) || priceCents < 100) {
      setError('Price must be at least $1.00.');
      return;
    }
    if (compareAtCents !== undefined && compareAtCents < priceCents) {
      setError('Compare-at price must be greater than or equal to the selling price.');
      return;
    }
    if (variants.length === 0) {
      setError('Provide at least one finish variant.');
      return;
    }

    const nextProduct: Product = {
      id: cleanId,
      sku: cleanSku,
      name: cleanName,
      category,
      priceCents,
      compareAtCents,
      summary: summary.trim() || 'Architectural edition crafted for everyday performance.',
      material: material.trim() || 'Anodized aluminum',
      dimensions: dimensions.trim() || 'Standard edition',
      imageUrl: imageUrl.trim() || undefined,
      svgKey: svgKey || undefined,
      rating: editingProduct?.rating ?? 4.8,
      reviewCount: editingProduct?.reviewCount ?? 0,
      featured,
      bestSeller: (editingProduct?.reviewCount ?? 0) >= 400,
      active,
      variants,
      tags,
      defaultStock: stockNum,
      warehouseCode: warehouseCode.trim().toUpperCase() || 'EU-MIL-01',
      lowStockThreshold: thresholdNum,
    };

    setSaving(true);
    try {
      await onSave(nextProduct, stockNum);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={editingProduct ? 'Edit product' : 'Add product'}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-[#16181D] border border-[#E5E5E0] dark:border-[#262A33] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E5E5E0] dark:border-[#262A33] flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-[#141517] dark:text-[#F3F4F6]">
              {editingProduct ? `Edit ${editingProduct.name}` : 'Add new product'}
            </h2>
            <p className="text-xs text-[#5E626A] dark:text-[#9CA3AF]">
              Writes directly to Firestore catalog and live inventory ledger.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product modal"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#5E626A] hover:bg-[#F6F6F3] dark:hover:bg-[#232730] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex-1 overflow-y-auto p-6 space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">Product name</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!editingProduct) setId(deriveSlug(e.target.value));
                }}
                placeholder="e.g. Basalt Desk Clock"
                className="w-full h-10 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F6F6F3] dark:bg-[#191C23] text-[#141517] dark:text-[#F3F4F6]"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">Product ID (slug)</span>
              <input
                type="text"
                required
                disabled={Boolean(editingProduct)}
                value={id}
                onChange={(e) => setId(e.target.value)}
                placeholder="basalt-desk-clock"
                className="w-full h-10 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F6F6F3] dark:bg-[#191C23] font-mono text-xs text-[#141517] dark:text-[#F3F4F6] disabled:opacity-60"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">SKU</span>
              <input
                type="text"
                required
                value={sku}
                onChange={(e) => setSku(e.target.value.toUpperCase())}
                placeholder="PMP-AUD-205"
                className="w-full h-10 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F6F6F3] dark:bg-[#191C23] font-mono text-xs text-[#141517] dark:text-[#F3F4F6]"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="w-full h-10 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F6F6F3] dark:bg-[#191C23] text-[#141517] dark:text-[#F3F4F6]"
              >
                <option value="Audio">Audio</option>
                <option value="Lighting">Lighting</option>
                <option value="Kitchen">Kitchen</option>
                <option value="Workspace">Workspace</option>
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">Price (USD)</span>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={priceDollars}
                onChange={(e) => setPriceDollars(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F6F6F3] dark:bg-[#191C23] font-mono tabular-nums text-[#141517] dark:text-[#F3F4F6]"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">Compare-at price (optional)</span>
              <input
                type="number"
                step="0.01"
                min="0"
                value={compareAtDollars}
                onChange={(e) => setCompareAtDollars(e.target.value)}
                placeholder="Original price for deals"
                className="w-full h-10 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F6F6F3] dark:bg-[#191C23] font-mono tabular-nums text-[#141517] dark:text-[#F3F4F6]"
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">Summary</span>
            <textarea
              rows={2}
              maxLength={280}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Concise description shown on product detail views and hero spotlight."
              className="w-full p-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F6F6F3] dark:bg-[#191C23] text-[#141517] dark:text-[#F3F4F6]"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">Material</span>
              <input
                type="text"
                maxLength={120}
                value={material}
                onChange={(e) => setMaterial(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F6F6F3] dark:bg-[#191C23] text-[#141517] dark:text-[#F3F4F6]"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">Dimensions</span>
              <input
                type="text"
                maxLength={80}
                value={dimensions}
                onChange={(e) => setDimensions(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F6F6F3] dark:bg-[#191C23] font-mono text-xs text-[#141517] dark:text-[#F3F4F6]"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">Variants (comma-separated, max 5)</span>
              <input
                type="text"
                value={variantsText}
                onChange={(e) => setVariantsText(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F6F6F3] dark:bg-[#191C23] text-[#141517] dark:text-[#F3F4F6]"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">Tags (comma-separated, max 6)</span>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F6F6F3] dark:bg-[#191C23] text-[#141517] dark:text-[#F3F4F6]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#EFEFEA] dark:border-[#232730]">
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">Stock level</span>
              <input
                type="number"
                min="0"
                max="100000"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F6F6F3] dark:bg-[#191C23] font-mono tabular-nums text-[#141517] dark:text-[#F3F4F6]"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">Low-stock alert</span>
              <input
                type="number"
                min="1"
                max="1000"
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F6F6F3] dark:bg-[#191C23] font-mono tabular-nums text-[#141517] dark:text-[#F3F4F6]"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">Warehouse code</span>
              <input
                type="text"
                value={warehouseCode}
                onChange={(e) => setWarehouseCode(e.target.value.toUpperCase())}
                className="w-full h-10 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F6F6F3] dark:bg-[#191C23] font-mono text-xs text-[#141517] dark:text-[#F3F4F6]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">Image asset</span>
              <select
                value={imageUrl}
                onChange={(e) => {
                  setImageUrl(e.target.value);
                  if (e.target.value) setSvgKey('');
                }}
                className="w-full h-10 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F6F6F3] dark:bg-[#191C23] text-xs text-[#141517] dark:text-[#F3F4F6]"
              >
                <option value="">Use architectural SVG plate</option>
                {IMAGE_PRESETS.map((preset) => (
                  <option key={preset.value} value={preset.value}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-medium text-[#5E626A] dark:text-[#9CA3AF]">Fallback SVG plate</span>
              <select
                value={svgKey}
                onChange={(e) => setSvgKey(e.target.value as typeof svgKey)}
                className="w-full h-10 px-3 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] bg-[#F6F6F3] dark:bg-[#191C23] text-xs text-[#141517] dark:text-[#F3F4F6]"
              >
                <option value="">Default studio plate</option>
                <option value="cable-dock">Thunderbolt Dock</option>
                <option value="acoustic-stand">Acoustic Stand</option>
                <option value="studio-tray">Travertine Tray</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#141517] dark:text-[#F3F4F6] cursor-pointer">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="accent-amber-600 w-4 h-4 rounded"
              />
              Visible on storefront
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#141517] dark:text-[#F3F4F6] cursor-pointer">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="accent-amber-600 w-4 h-4 rounded"
              />
              Featured edition
            </label>
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-700 dark:text-rose-400">
              {error}
            </p>
          )}

          <div className="pt-4 border-t border-[#E5E5E0] dark:border-[#262A33] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-lg border border-[#DCDCD6] dark:border-[#2B303B] text-xs font-medium text-[#141517] dark:text-[#F3F4F6] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white dark:bg-amber-500 dark:text-[#111317] dark:hover:bg-amber-400 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingProduct ? 'Save changes' : 'Create product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
