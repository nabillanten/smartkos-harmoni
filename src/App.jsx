import { useState } from 'react'
import LoginPage from './components/LoginPage'
import Sidebar from './components/Sidebar'
import PenyewaView from './components/PenyewaView'
import PemilikView from './components/PemilikView'

const SESSION_KEY = 'smartkost_user_session'

const MENUS_BY_ROLE = {
  Penyewa: [
    { id: 'kamar', label: 'Daftar Kamar' },
    { id: 'pengajuan', label: 'Status Pengajuan' },
    { id: 'pembayaran', label: 'Riwayat Pembayaran' },
    { id: 'keluhan', label: 'Keluhan' },
  ],
  'Pemilik Kos': [
    { id: 'kamar', label: 'Kelola Kamar' },
    { id: 'pengajuan', label: 'Kelola Pengajuan' },
    { id: 'pembayaran', label: 'Catat Pembayaran' },
    { id: 'keluhan', label: 'Kelola Keluhan' },
  ],
}

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem(SESSION_KEY)
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })

  const [activeTab, setActiveTab] = useState('kamar')
  const [menuOpen, setMenuOpen] = useState(false)

  function handleLogin(userData) {
    setUser(userData)
    setActiveTab('kamar')
    localStorage.setItem(SESSION_KEY, JSON.stringify(userData))
  }

  function handleLogout() {
    setUser(null)
    localStorage.removeItem(SESSION_KEY)
  }

  if (!user) {
    return <LoginPage onLogin={handleLogin} />
  }

  const menus = MENUS_BY_ROLE[user.peran] || []

  return (
    <div className="app-shell">
      <header className="mobile-header">
        <span className="brand" style={{ marginBottom: 0 }}>SmartKost</span>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? 'Tutup Menu' : 'Menu'}
        </button>
      </header>

      <Sidebar
        user={user}
        menus={menus}
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab)
          setMenuOpen(false)
        }}
        onLogout={handleLogout}
        isOpen={menuOpen}
      />

      <main className="main-content">
        {user.peran === 'Pemilik Kos' ? (
          <PemilikView user={user} activeTab={activeTab} />
        ) : (
          <PenyewaView user={user} activeTab={activeTab} />
        )}
      </main>
    </div>
  )
}
