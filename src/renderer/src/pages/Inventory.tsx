import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useTheme } from '../context/ThemeContext';
import { logger } from '../utils/logger';
import { Plus, Search, Edit3, Trash2, X, Barcode, Upload, FileSpreadsheet } from 'lucide-react';
import { useBarcodeScanner } from '../hooks/useBarcodeScanner';
import type { Product, ProductInput } from '../../../shared/types';

export const Inventory: React.FC = () => {
  const { colors } = useTheme();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductInput>({ name: '', price: 0, cost: 0, stock: 0, category: '', min_stock: 5 });
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [showImportGuide, setShowImportGuide] = useState(false);
  const [importResult, setImportResult] = useState<{
    show: boolean;
    imported?: number;
    created?: number;
    updated?: number;
    skipped?: number;
    errors?: number;
    details?: { imported: any[]; skipped: any[]; errors: any[] };
    error?: string;
  }>({ show: false });
  const searchRef = useRef<HTMLInputElement>(null);

  // Escáner: busca producto por código de barras
  useBarcodeScanner({
    onScan: (code: string) => {
      const product = products.find(p =>
        p.barcode?.toLowerCase() === code.toLowerCase()
      );
      if (product) {
        setSearch(product.barcode || product.name);
      } else {
        setSearch(code);
      }
    },
    inputSelector: '#inventory-search',
  });

  const load = useCallback(async () => {
    try {
      const [prods, cats] = await Promise.all([
        window.dajhoAPI.products.getAll(),
        window.dajhoAPI.categories.getAll(),
      ]);
      setProducts(prods);
      setCategories(cats.map((c: any) => c.name));
    }
    catch (err) { logger.error(err); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = products.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.barcode?.includes(search) ||
    p.category?.toLowerCase().includes(search.toLowerCase())
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await window.dajhoAPI.products.update(editing.id, form);
      } else {
        await window.dajhoAPI.products.create(form);
      }
      setShowForm(false); setEditing(null);
      setForm({ name: '', price: 0, cost: 0, stock: 0, category: '', min_stock: 5 });
      load();
    } catch (err) { logger.error(err); }
  };

  const handleEdit = (p: Product) => {
    setEditing(p);
    setForm({ name: p.name, price: p.price, cost: p.cost, stock: p.stock, category: p.category, barcode: p.barcode, min_stock: p.min_stock });
    setShowForm(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('¿Desactivar este producto?')) return;
    await window.dajhoAPI.products.delete(id);
    load();
  };

  const handleImportExcel = async () => {
    setShowImportGuide(false);
    setImporting(true);
    try {
      const result = await window.dajhoAPI.products.importExcel();
      if (result.canceled) {
        setImporting(false);
        return;
      }
      if (result.success) {
        setImportResult({
          show: true,
          imported: result.imported,
          created: result.created,
          updated: result.updated,
          skipped: result.skipped,
          errors: result.errors,
          details: result.details,
        });
        load();
      } else {
        setImportResult({ show: true, error: result.error || 'Error al importar' });
      }
    } catch (err: any) {
      setImportResult({ show: true, error: err.message || 'Error al importar' });
    } finally {
      setImporting(false);
    }
  };

  const handleSyncCategories = async () => {
    setSyncing(true);
    try {
      const result = await window.dajhoAPI.products.syncCategories();
      if (result.success) {
        setImportResult({
          show: true,
          imported: result.total,
          created: result.created,
          updated: result.skipped,
        });
        load();
      }
    } catch (err: any) {
      setImportResult({ show: true, error: err.message || 'Error al sincronizar categorías' });
    } finally {
      setSyncing(false);
    }
  };

  if (loading) return <div style={{ padding: 24, color: colors.textSecondary }}>Cargando...</div>;

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: colors.textHeading }}>Inventario</h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => setShowImportGuide(true)}
            style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', background: colors.bgTertiary, color: colors.textHeading, border: `1px solid ${colors.border}`, borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
            <Upload size={16} /> Importar Excel
          </button>
          <button onClick={() => { setEditing(null); setForm({ name: '', price: 0, cost: 0, stock: 0, category: '', min_stock: 5 }); setShowForm(true); }}
            style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', background: colors.buttonPrimary, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
            <Plus size={16} /> Nuevo Producto
          </button>
        </div>
      </div>

      <div style={{ position: 'relative', marginBottom: 16 }}>
        <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: colors.textMuted }} />
        <input id="inventory-search" ref={searchRef} value={search} onChange={e => setSearch(e.target.value)} placeholder="Escanea o busca producto..." style={{ width: '100%', padding: '10px 14px 10px 36px', borderRadius: 8, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
          <Barcode size={16} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', color: colors.textMuted, opacity: 0.5 }} />
      </div>

      {/* Modal guía de columnas Excel */}
      {showImportGuide && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: colors.bgCard, borderRadius: 12, padding: 24, width: 480, border: `1px solid ${colors.border}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ color: colors.textHeading, fontSize: 18, fontWeight: 600 }}>
                <FileSpreadsheet size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />
                Encabezados del Excel
              </h3>
              <button onClick={() => setShowImportGuide(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.textMuted }}><X size={20} /></button>
            </div>

            <p style={{ color: colors.textSecondary, fontSize: 13, marginBottom: 16 }}>
              Tu Excel debe tener una fila con estos encabezados (el orden no importa):
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
              {[
                'Nombre', 'Precio', 'Costo', 'Stock',
                'Categoría', 'Código Barras', 'Stock Mínimo',
              ].map(h => (
                <span key={h} style={{
                  background: h === 'Nombre' ? '#dbeafe' : colors.bgTertiary,
                  color: h === 'Nombre' ? '#1e40af' : colors.textHeading,
                  border: `1px solid ${h === 'Nombre' ? '#93c5fd' : colors.borderLight}`,
                  padding: '6px 14px', borderRadius: 6, fontSize: 13, fontWeight: 600,
                }}>
                  {h}
                  {h === 'Nombre' && <span style={{ color: '#dc2626', marginLeft: 2 }}>*</span>}
                </span>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={handleImportExcel} disabled={importing}
                style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '10px', background: colors.buttonPrimary, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13, opacity: importing ? 0.6 : 1 }}>
                <Upload size={16} /> {importing ? 'Importando...' : 'Seleccionar archivo Excel'}
              </button>
              <button onClick={() => setShowImportGuide(false)}
                style={{ padding: '10px 20px', background: 'transparent', color: colors.textSecondary, border: `1px solid ${colors.border}`, borderRadius: 8, cursor: 'pointer', fontWeight: 500, fontSize: 13 }}>
                Cancelar
              </button>
            </div>

            <div style={{ marginTop: 16, paddingTop: 14, borderTop: `1px solid ${colors.borderLight}`, textAlign: 'center' }}>
              <button onClick={handleSyncCategories} disabled={syncing}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.buttonPrimary, fontWeight: 500, fontSize: 13, textDecoration: 'underline', textUnderlineOffset: 3, opacity: syncing ? 0.6 : 1 }}>
                {syncing ? 'Sincronizando...' : 'Sincronizar categorías de productos existentes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal resultados importación Excel */}
      {importResult.show && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: colors.bgCard, borderRadius: 12, padding: 24, width: 520, border: `1px solid ${colors.border}`, maxHeight: '90vh', overflow: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ color: colors.textHeading, fontSize: 18, fontWeight: 600 }}>
                <FileSpreadsheet size={20} style={{ marginRight: 8, verticalAlign: 'middle' }} />
                Importar Excel
              </h3>
              <button type="button" onClick={() => setImportResult({ show: false })} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.textMuted }}><X size={20} /></button>
            </div>

            {importResult.error ? (
              <div style={{ padding: 16, background: '#fef2f2', borderRadius: 8, color: '#991b1b', marginBottom: 16 }}>
                <strong style={{ display: 'block', marginBottom: 4 }}>Error</strong>
                {importResult.error}
              </div>
            ) : (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20 }}>
                  {[
                    { label: 'Importados', value: importResult.imported, color: '#16a34a' },
                    { label: 'Creados', value: importResult.created, color: '#2563eb' },
                    { label: 'Actualizados', value: importResult.updated, color: '#d97706' },
                    { label: 'Saltados', value: importResult.skipped, color: '#6b7280' },
                    { label: 'Errores', value: importResult.errors, color: '#dc2626' },
                  ].map(s => (
                    <div key={s.label} style={{ textAlign: 'center', padding: '12px 8px', background: colors.bgTertiary, borderRadius: 8 }}>
                      <div style={{ fontSize: 24, fontWeight: 700, color: s.color }}>{s.value ?? 0}</div>
                      <div style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>{s.label}</div>
                    </div>
                  ))}
                </div>

                {/* Detalle de errores */}
                {importResult.details?.errors && importResult.details.errors.length > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <h4 style={{ color: '#dc2626', fontSize: 14, fontWeight: 600, marginBottom: 8 }}>Errores por fila</h4>
                    <div style={{ maxHeight: 200, overflow: 'auto', fontSize: 12 }}>
                      {importResult.details.errors.map((e: any, i: number) => (
                        <div key={i} style={{ padding: '4px 8px', background: '#fef2f2', borderRadius: 4, marginBottom: 4, color: '#991b1b' }}>
                          Fila {e.row}: {e.error}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Detalle de saltados */}
                {importResult.details?.skipped && importResult.details.skipped.length > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <h4 style={{ color: '#6b7280', fontSize: 14, fontWeight: 600, marginBottom: 8 }}>Filas saltadas</h4>
                    <div style={{ maxHeight: 150, overflow: 'auto', fontSize: 12 }}>
                      {importResult.details.skipped.map((s: any, i: number) => (
                        <div key={i} style={{ padding: '4px 8px', background: colors.bgTertiary, borderRadius: 4, marginBottom: 4, color: colors.textSecondary }}>
                          Fila {s.row}: {s.reason}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            <button onClick={() => setImportResult({ show: false })}
              style={{ width: '100%', padding: '10px', background: colors.buttonPrimary, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, marginTop: 8 }}>
              Cerrar
            </button>
          </div>
        </div>
      )}

      {showForm && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <form onSubmit={handleSubmit} style={{ background: colors.bgCard, borderRadius: 12, padding: 24, width: 480, border: `1px solid ${colors.border}`, maxHeight: '90vh', overflow: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ color: colors.textHeading, fontSize: 18, fontWeight: 600 }}>{editing ? 'Editar Producto' : 'Nuevo Producto'}</h3>
              <button type="button" onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.textMuted }}><X size={20} /></button>
            </div>
            {[{ key: 'name', label: 'Nombre*', type: 'text' }, { key: 'price', label: 'Precio*', type: 'number' }, { key: 'cost', label: 'Costo*', type: 'number' }, { key: 'stock', label: 'Stock', type: 'number' }, { key: 'barcode', label: 'Código Barras', type: 'text' }, { key: 'min_stock', label: 'Stock Mínimo', type: 'number' }].map(f => (
              <div key={f.key} style={{ marginBottom: 10 }}>
                <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>{f.label}</label>
                <input type={f.type} value={(form as any)[f.key] ?? ''} onChange={e => setForm({ ...form, [f.key]: f.type === 'number' ? Number(e.target.value) : e.target.value })}
                  required={f.key === 'name' || f.key === 'price'}
                  style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
              </div>
            ))}
            {/* Categoría como selector */}
            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Categoría</label>
              <select value={form.category || ''} onChange={e => setForm({ ...form, category: e.target.value })}
                style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }}>
                <option value="">Seleccionar...</option>
                {categories.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <button type="submit" style={{ width: '100%', padding: '10px', background: colors.buttonPrimary, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, marginTop: 8 }}>
              {editing ? 'Actualizar' : 'Crear Producto'}
            </button>
          </form>
        </div>
      )}

      <div style={{ background: colors.bgCard, borderRadius: 12, border: `1px solid ${colors.border}`, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: colors.bgTertiary }}>
              {['Nombre', 'Categoría', 'Precio', 'Costo', 'Stock', 'Mínimo', 'Acciones'].map(h => (
                <th key={h} style={{ padding: '10px 14px', textAlign: 'left', color: colors.textSecondary, fontSize: 12, fontWeight: 600, textTransform: 'uppercase' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map(p => (
              <tr key={p.id} style={{ borderBottom: `1px solid ${colors.borderLight}` }}>
                <td style={{ padding: '10px 14px', color: colors.textHeading, fontWeight: 500 }}>{p.name}</td>
                <td style={{ padding: '10px 14px' }}>
                  <span style={{ background: '#e0e7ff', color: '#4338ca', padding: '2px 8px', borderRadius: 4, fontSize: 12, fontWeight: 500 }}>{p.category || '-'}</span>
                </td>
                <td style={{ padding: '10px 14px', color: colors.accent, fontWeight: 600 }}>${p.price.toFixed(2)}</td>
                <td style={{ padding: '10px 14px', color: colors.textPrimary }}>${p.cost.toFixed(2)}</td>
                <td style={{ padding: '10px 14px', color: p.stock <= p.min_stock ? colors.danger : colors.textPrimary, fontWeight: p.stock <= p.min_stock ? 600 : 400 }}>
                  {p.stock}
                </td>
                <td style={{ padding: '10px 14px', color: colors.textSecondary }}>{p.min_stock}</td>
                <td style={{ padding: '10px 14px' }}>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button onClick={() => handleEdit(p)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.buttonPrimary }}><Edit3 size={16} /></button>
                    <button onClick={() => handleDelete(p.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.danger }}><Trash2 size={16} /></button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={7} style={{ padding: 24, textAlign: 'center', color: colors.textMuted }}>No hay productos</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
