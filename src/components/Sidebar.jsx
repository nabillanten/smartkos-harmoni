export default function Sidebar({ user, menus, activeTab, onSelectTab, onLogout, isOpen }) {
  return (
    <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
      <div>
        <div className="brand">SmartKost</div>
        <div className="brand-sub">Kos Harmoni</div>

        <nav className="nav-list">
          {menus.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-btn ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => onSelectTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </div>

      <div className="user-box">
        <div className="user-name">{user.nama}</div>
        <div className="user-role">{user.peran}</div>
        <button type="button" className="btn btn-outline btn-sm" style={{ width: '100%' }} onClick={onLogout}>
          Keluar
        </button>
      </div>
    </aside>
  )
}
