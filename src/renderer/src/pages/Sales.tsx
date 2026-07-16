import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useTheme } from '../context/ThemeContext';
import { ShoppingCart, Search, Plus, Minus, Trash2, X, CheckCircle, DollarSign, Barcode } from 'lucide-react';
import { useBarcodeScanner } from '../hooks/useBarcodeScanner';
import { logger } from '../utils/logger';
import type { Product } from '../../../shared/types';

interface CartItem {
  product: Product;
  quantity: number;
}

export const Sales: React.FC = () => {
  const { colors } = useTheme();
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [scanFeedback, setScanFeedback] = useState<{ show: boolean; success: boolean; message: string }>({ show: false, success: false, message: '' });
  const searchRef = useRef<HTMLInputElement>(null);

  // Mostrar feedback por 1.5 segundos
  const showFeedback = useCallback((success: boolean, message: string) => {
    setScanFeedback({ show: true, success, message });
    setTimeout(() => setScanFeedback({ show: false, success: false, message: '' }), 1500);
  }, []);

  const addToCart = useCallback((product: Product) => {
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) return prev;
        return prev.map(item => item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...prev, { product, quantity: 1 }];
    });
    setTimeout(() => searchRef.current?.focus(), 100);
  }, []);

  // Escáner de código de barras: busca producto por código y lo agrega al carrito
  useBarcodeScanner({
    onScan: useCallback((code: string) => {
      const product = products.find(p =>
        p.barcode?.toLowerCase() === code.toLowerCase()
      );
      if (product) {
        addToCart(product);
        showFeedback(true, `✓ ${product.name} - $${product.price.toFixed(2)}`);
      } else {
        // Buscar también por nombre exacto
        const byName = products.find(p =>
          p.name.toLowerCase() === code.toLowerCase()
        );
        if (byName) {
          addToCart(byName);
          showFeedback(true, `✓ ${byName.name} - $${byName.price.toFixed(2)}`);
        } else {
          showFeedback(false, `✗ Código no encontrado: ${code}`);
        }
      }
    }, [products, showFeedback, addToCart]),
    inputSelector: '#search-input',
  });
  const [showSuccess, setShowSuccess] = useState(false);
  const [saleId, setSaleId] = useState<number | null>(null);
  const [lastTotal, setLastTotal] = useState(0);
  const [reciboNum, setReciboNum] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try { setProducts(await window.dajhoAPI.products.getAll()); }
      catch (err) { logger.error(err); }
      finally { setLoading(false); }
    };
    load();
  }, []);

  const filtered = useMemo(() =>
    products.filter(p =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.barcode?.includes(search)
    ), [products, search]);

  const updateQty = (productId: number, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.product.id !== productId) return item;
      const newQty = item.quantity + delta;
      if (newQty <= 0) return null;
      if (newQty > item.product.stock) return item;
      return { ...item, quantity: newQty };
    }).filter(Boolean) as CartItem[]);
  };

  const removeFromCart = (productId: number) => {
    setCart(prev => prev.filter(item => item.product.id !== productId));
  };

  const total = useMemo(() =>
    cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [cart]
  );

  const handleCheckout = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      const time = new Date().toLocaleTimeString();
      const result = await window.dajhoAPI.sales.create({
        date: today,
        time,
        payment_method: 'Efectivo',
        status: 'completed',
        items: cart.map(item => ({ product_id: item.product.id, quantity: item.quantity })),
      });
      const saleId = result.data?.saleId ?? 0;
      const rn = result.data?.reciboNum ?? '';
      setLastTotal(total);
      setSaleId(saleId ?? result);
      setReciboNum(rn || '');
      setShowSuccess(true);
      setCart([]);
      setSearch('');
    } catch (err: any) {
      alert('Error al procesar venta: ' + (err.message || 'Desconocido'));
    }
  };

  if (loading) return <div style={{ padding: 24, color: colors.textSecondary }}>Cargando...</div>;

  return (
    <div style={{ display: 'flex', height: 'calc(100vh - 56px)', padding: 16, gap: 16 }}>
      {/* Left: Products */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <div style={{ position: 'relative', marginBottom: 12 }}>
          <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: colors.textMuted }} />
          <input id="search-input" ref={searchRef} value={search} onChange={e => setSearch(e.target.value)} placeholder="Escanea o busca producto..." autoFocus
            style={{ width: '100%', padding: '10px 14px 10px 36px', borderRadius: 8, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
          <Barcode size={16} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', color: colors.textMuted, opacity: 0.5 }} />
        </div>
        {/* Scanner feedback */}
        {scanFeedback.show && (
          <div style={{
            padding: '8px 14px', borderRadius: 8, marginBottom: 8, fontSize: 13, fontWeight: 600,
            background: scanFeedback.success ? '#dcfce7' : '#fef2f2',
            color: scanFeedback.success ? '#16a34a' : '#dc2626',
            animation: 'fadeIn 0.2s ease',
          }}>
            {scanFeedback.message}
          </div>
        )}
        <div style={{ flex: 1, overflow: 'auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 8 }}>
          {filtered.map(p => (
            <div key={p.id} onClick={() => addToCart(p)} style={{
              background: colors.bgCard, borderRadius: 10, padding: 12, cursor: 'pointer',
              border: `1px solid ${colors.border}`, transition: 'all 0.15s',
              opacity: p.stock === 0 ? 0.5 : 1,
            }}>
              <div style={{ color: colors.textHeading, fontWeight: 600, fontSize: 13, marginBottom: 4 }}>{p.name}</div>
              <div style={{ color: colors.accent, fontWeight: 700, fontSize: 16 }}>${p.price.toFixed(2)}</div>
              <div style={{ color: p.stock <= p.min_stock ? colors.danger : colors.textMuted, fontSize: 11, marginTop: 4 }}>
                Stock: {p.stock}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right: Cart */}
      <div style={{ width: 380, background: colors.bgCard, borderRadius: 12, border: `1px solid ${colors.border}`, display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: 16, borderBottom: `1px solid ${colors.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ color: colors.textHeading, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShoppingCart size={18} /> Carrito ({cart.length})
          </h3>
          {cart.length > 0 && (
            <button onClick={() => setCart([])} style={{ background: 'none', border: 'none', color: colors.danger, cursor: 'pointer', fontSize: 12 }}>Vaciar</button>
          )}
        </div>

        <div style={{ flex: 1, overflow: 'auto', padding: 12 }}>
          {cart.length === 0 ? (
            <div style={{ textAlign: 'center', color: colors.textMuted, padding: 40 }}>
              <ShoppingCart size={48} style={{ marginBottom: 12, opacity: 0.3 }} />
              <p>Selecciona productos</p>
            </div>
          ) : (
            cart.map(item => (
              <div key={item.product.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', borderBottom: `1px solid ${colors.borderLight}` }}>
                <div style={{ flex: 1 }}>
                  <div style={{ color: colors.textHeading, fontSize: 13, fontWeight: 500 }}>{item.product.name}</div>
                  <div style={{ color: colors.textMuted, fontSize: 11 }}>${item.product.price.toFixed(2)} c/u</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <button onClick={() => updateQty(item.product.id, -1)} style={{ background: colors.bgTertiary, border: `1px solid ${colors.borderInput}`, borderRadius: 4, padding: '2px 6px', cursor: 'pointer', color: colors.textHeading }}><Minus size={14} /></button>
                  <span style={{ color: colors.textHeading, fontWeight: 600, width: 24, textAlign: 'center' }}>{item.quantity}</span>
                  <button onClick={() => updateQty(item.product.id, 1)} disabled={item.quantity >= item.product.stock} style={{ background: colors.bgTertiary, border: `1px solid ${colors.borderInput}`, borderRadius: 4, padding: '2px 6px', cursor: item.quantity >= item.product.stock ? 'not-allowed' : 'pointer', color: colors.textHeading, opacity: item.quantity >= item.product.stock ? 0.5 : 1 }}><Plus size={14} /></button>
                  <button onClick={() => removeFromCart(item.product.id)} style={{ background: 'none', border: 'none', color: colors.danger, cursor: 'pointer', marginLeft: 4 }}><Trash2 size={14} /></button>
                </div>
              </div>
            ))
          )}
        </div>

        <div style={{ padding: 16, borderTop: `1px solid ${colors.border}` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <span style={{ color: colors.textHeading, fontWeight: 700, fontSize: 16 }}>Total a cobrar</span>
            <span style={{ color: colors.accent, fontWeight: 700, fontSize: 22 }}>${total.toFixed(2)}</span>
          </div>

          <div style={{ marginBottom: 8, color: colors.textMuted, fontSize: 13, textAlign: 'center' }}>
            Solo pago en efectivo
          </div>

          <button onClick={handleCheckout} disabled={cart.length === 0} style={{
            width: '100%', padding: '12px', borderRadius: 8, border: 'none',
            background: cart.length === 0 ? colors.borderInput : colors.accent,
            color: '#fff', fontSize: 15, fontWeight: 700, cursor: cart.length === 0 ? 'not-allowed' : 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
          }}>
            <DollarSign size={18} /> Cobrar ${total.toFixed(2)}
          </button>
        </div>
      </div>

      {/* Success Modal */}
      {showSuccess && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: colors.bgCard, borderRadius: 12, padding: 32, textAlign: 'center', border: `1px solid ${colors.border}` }}>
            <CheckCircle size={48} color={colors.success} style={{ marginBottom: 12 }} />
            <h3 style={{ color: colors.textHeading, marginBottom: 8 }}>¡Venta registrada!</h3>
            <p style={{ color: colors.textSecondary, marginBottom: 4 }}>Venta #{saleId}</p>
            <p style={{ color: colors.textSecondary, marginBottom: 8, fontSize: 13 }}>Recibo generado automáticamente</p>
            {reciboNum && (
              <p style={{ color: colors.textSecondary, marginBottom: 12, fontSize: 13 }}>
                Recibo N°: <strong style={{ color: colors.textHeading }}>{reciboNum}</strong>
              </p>
            )}
            <p style={{ color: colors.accent, fontWeight: 700, fontSize: 20, marginBottom: 20 }}>${lastTotal.toFixed(2)}</p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
              <button onClick={() => setShowSuccess(false)} style={{ padding: '10px 24px', background: colors.buttonPrimary, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
                Nueva Venta
              </button>
              <button onClick={() => { setShowSuccess(false); window.location.hash = '#/historial'; }} style={{ padding: '10px 24px', background: 'transparent', color: colors.buttonPrimary, border: `1px solid ${colors.buttonPrimary}`, borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
                Ver Historial
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
