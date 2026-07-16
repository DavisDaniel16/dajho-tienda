import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { LogIn, Eye, EyeOff, AlertCircle } from 'lucide-react';

export const Login: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const { colors } = useTheme();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Ingresa usuario y contraseña');
      return;
    }
    setLoading(true);
    try {
      const result = await login(username, password);
      if (result.success) {
        navigate('/dashboard');
      } else if (result.blocked) {
        setError(result.message || 'Cuenta bloqueada');
      } else {
        setError(result.error || 'Usuario o contraseña incorrectos');
      }
    } catch (err: any) {
      setError(err.message || 'Error al conectar');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'linear-gradient(135deg, #1a1a2e 0%, #2563eb 100%)',
    }}>
      <div style={{
        background: colors.bgCard, borderRadius: 16, padding: 40, width: 400,
        boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
      }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <h1 style={{ fontSize: 28, fontWeight: 800, color: colors.textHeading, letterSpacing: 1 }}>DAJHO</h1>
          <p style={{ color: colors.textSecondary, marginTop: 8, fontSize: 14 }}>Sistema de Gestión de Ventas</p>
        </div>

        <form onSubmit={handleSubmit}>
          {error && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px',
              background: '#fef2f2', borderRadius: 8, marginBottom: 16, color: colors.danger, fontSize: 13,
            }}>
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', marginBottom: 6, color: colors.textPrimary, fontSize: 13, fontWeight: 600 }}>
              Usuario
            </label>
            <input
              type="text" value={username} onChange={e => setUsername(e.target.value)}
              placeholder="Ingresa tu usuario"
              autoFocus
              style={{
                width: '100%', padding: '10px 14px', borderRadius: 8, border: `1px solid ${colors.borderInput}`,
                fontSize: 14, outline: 'none', boxSizing: 'border-box', background: colors.bgInput, color: colors.textHeading,
              }}
              onFocus={e => e.target.style.borderColor = colors.accent}
              onBlur={e => e.target.style.borderColor = colors.borderInput}
            />
          </div>

          <div style={{ marginBottom: 24 }}>
            <label style={{ display: 'block', marginBottom: 6, color: colors.textPrimary, fontSize: 13, fontWeight: 600 }}>
              Contraseña
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type={showPw ? 'text' : 'password'} value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Ingresa tu contraseña"
                style={{
                  width: '100%', padding: '10px 14px', borderRadius: 8, border: `1px solid ${colors.borderInput}`,
                  fontSize: 14, outline: 'none', boxSizing: 'border-box', paddingRight: 40,
                  background: colors.bgInput, color: colors.textHeading,
                }}
                onFocus={e => e.target.style.borderColor = colors.accent}
                onBlur={e => e.target.style.borderColor = colors.borderInput}
              />
              <button type="button" onClick={() => setShowPw(!showPw)} style={{
                position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                background: 'none', border: 'none', cursor: 'pointer', color: '#999',
              }}>
                {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading} style={{
            width: '100%', padding: '12px', borderRadius: 8, border: 'none',
            background: loading ? colors.borderInput : colors.buttonPrimary, color: '#fff',
            fontSize: 15, fontWeight: 600, cursor: loading ? 'not-allowed' : 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
          }}>
            {loading ? 'Ingresando...' : <><LogIn size={18} /> Ingresar</>}
          </button>
        </form>

      </div>
    </div>
  );
};
