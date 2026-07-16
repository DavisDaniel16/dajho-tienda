import React, { useState, useEffect, useCallback } from 'react';
import { useTheme } from '../context/ThemeContext';
import { logger } from '../utils/logger';
import { Plus, Edit3, Trash2, X, BookOpen } from 'lucide-react';
import type { Category, CategoryInput } from '../../../shared/types';

export const Categories: React.FC = () => {
  const { colors } = useTheme();
  const [categories, setCategories] = useState<Category[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { setCategories(await window.dajhoAPI.categories.getAll()); }
    catch (err) { logger.error(err); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      if (editing) {
        await window.dajhoAPI.categories.update(editing.id, { name: name.trim() });
      } else {
        await window.dajhoAPI.categories.create({ name: name.trim() });
      }
      setShowForm(false); setEditing(null); setName('');
      load();
    } catch (err) { logger.error(err); }
  };

  const handleEdit = (c: Category) => {
    setEditing(c); setName(c.name); setShowForm(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('¿Eliminar esta categoría?')) return;
    await window.dajhoAPI.categories.delete(id);
    load();
  };

  if (loading) return <div style={{ padding: 24, color: colors.textSecondary }}>Cargando...</div>;

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: colors.textHeading }}>Categorías</h1>
        <button onClick={() => { setEditing(null); setName(''); setShowForm(true); }}
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', background: colors.buttonPrimary, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
          <Plus size={16} /> Nueva Categoría
        </button>
      </div>

      {showForm && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <form onSubmit={handleSubmit} style={{ background: colors.bgCard, borderRadius: 12, padding: 24, width: 380, border: `1px solid ${colors.border}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h3 style={{ color: colors.textHeading, fontSize: 18, fontWeight: 600 }}>{editing ? 'Editar Categoría' : 'Nueva Categoría'}</h3>
              <button type="button" onClick={() => setShowForm(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.textMuted }}><X size={20} /></button>
            </div>
            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', marginBottom: 4, color: colors.textSecondary, fontSize: 13, fontWeight: 600 }}>Nombre*</label>
              <input type="text" value={name} onChange={e => setName(e.target.value)} autoFocus required placeholder="Ej: Ropa Deportiva"
                style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: `1px solid ${colors.borderInput}`, fontSize: 14, background: colors.bgInput, color: colors.textHeading, outline: 'none' }} />
            </div>
            <button type="submit" style={{ width: '100%', padding: '10px', background: colors.buttonPrimary, color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
              {editing ? 'Actualizar' : 'Crear'}
            </button>
          </form>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
        {categories.map(c => (
          <div key={c.id} style={{ background: colors.bgCard, borderRadius: 10, padding: '14px 16px', border: `1px solid ${colors.border}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <BookOpen size={18} color={colors.buttonPrimary} />
              <span style={{ color: colors.textHeading, fontWeight: 500 }}>{c.name}</span>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button onClick={() => handleEdit(c)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.buttonPrimary }}><Edit3 size={15} /></button>
              <button onClick={() => handleDelete(c.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.danger }}><Trash2 size={15} /></button>
            </div>
          </div>
        ))}
        {categories.length === 0 && (
          <div style={{ gridColumn: '1/-1', textAlign: 'center', color: colors.textMuted, padding: 40 }}>
            No hay categorías. Crea la primera.
          </div>
        )}
      </div>
    </div>
  );
};
