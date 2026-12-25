import { useState } from 'react'
import { supabase, isSupabaseConfigured } from '../lib/supabase'

export default function LoginPage({ onLogin }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (!isSupabaseConfigured) {
      setError('Konfigurasi Supabase belum diisi. Salin .env.example menjadi .env dan isi URL serta Anon Key.')
      return
    }

    if (!username.trim() || !password.trim()) {
      setError('Username dan kata sandi wajib diisi.')
      return
    }

    setLoading(true)
    try {
      const { data: pengguna, error: errUser } = await supabase
        .from('pengguna')
        .select('id_pengguna, username, kata_sandi_hash, peran')
        .eq('username', username.trim())
        .maybeSingle()

      if (errUser) throw errUser
      if (!pengguna || pengguna.kata_sandi_hash !== password) {
        setError('Username atau kata sandi salah.')
        return
      }

      let profil = null
      if (pengguna.peran === 'Pemilik Kos') {
        const { data: adminData, error: errAdmin } = await supabase
          .from('admin')
          .select('id_admin, nama, telepon, surel')
          .eq('id_pengguna', pengguna.id_pengguna)
          .single()
        if (errAdmin) throw errAdmin
        profil = adminData
      } else {
        const { data: penyewaData, error: errPenyewa } = await supabase
          .from('penyewa')
          .select('id_penyewa, nama, telepon, surel, pekerjaan_atau_status')
          .eq('id_pengguna', pengguna.id_pengguna)
          .single()
        if (errPenyewa) throw errPenyewa
        profil = penyewaData
      }

      onLogin({
        id_pengguna: pengguna.id_pengguna,
        username: pengguna.username,
        peran: pengguna.peran,
        ...profil,
      })
    } catch (err) {
      setError(err.message || 'Gagal terhubung ke server.')
    } finally {
      setLoading(false)
    }
  }

  function fillDemo(uname) {
    setUsername(uname)
    setPassword('password123')
    setError('')
  }

  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="brand">SmartKost</div>
        <div className="brand-sub">Sistem Manajemen Kos Harmoni</div>

        {!isSupabaseConfigured && (
          <div className="alert alert-error">
            File <strong>.env</strong> belum diatur. Isi <code>VITE_SUPABASE_URL</code> dan{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> terlebih dahulu.
          </div>
        )}

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="username">Username</label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Masukkan username"
              autoComplete="username"
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Kata Sandi</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan kata sandi"
              autoComplete="current-password"
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
            {loading ? 'Memeriksa...' : 'Masuk'}
          </button>
        </form>

        <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--muted)', marginBottom: 8 }}>
            Akun uji cepat (kata sandi: <code>password123</code>):
          </div>
          <div className="actions-row">
            <button type="button" className="btn btn-outline btn-sm" onClick={() => fillDemo('pemilik.harmoni')}>
              Pemilik Kos
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => fillDemo('andi.pratama')}>
              Penyewa (Andi)
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => fillDemo('intan.sari')}>
              Calon Penyewa (Intan)
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
