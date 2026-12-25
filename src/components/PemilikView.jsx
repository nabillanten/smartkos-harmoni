import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const formatRupiah = (n) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`

export default function PemilikView({ user, activeTab }) {
  const [kamar, setKamar] = useState([])
  const [pengajuan, setPengajuan] = useState([])
  const [sewaAktif, setSewaAktif] = useState([])
  const [pembayaran, setPembayaran] = useState([])
  const [keluhan, setKeluhan] = useState([])

  const [loading, setLoading] = useState(false)
  const [notif, setNotif] = useState({ type: '', text: '' })

  // Form catat pembayaran
  const [idSewa, setIdSewa] = useState('')
  const [periode, setPeriode] = useState(new Date().toISOString().slice(0, 7))
  const [nominal, setNominal] = useState('')
  const [tglBayar, setTglBayar] = useState(new Date().toISOString().slice(0, 10))
  const [ketBayar, setKetBayar] = useState('')

  useEffect(() => {
    loadData()
  }, [activeTab])

  async function loadData() {
    setLoading(true)
    try {
      if (activeTab === 'kamar') {
        const { data, error } = await supabase
          .from('kamar')
          .select('*')
          .order('nomor_kamar')
        if (error) throw error
        setKamar(data || [])
      } else if (activeTab === 'pengajuan') {
        const { data, error } = await supabase
          .from('pengajuan_sewa')
          .select('*, penyewa(nama, telepon), kamar(nomor_kamar, status_kamar)')
          .order('id_pengajuan', { ascending: false })
        if (error) throw error
        setPengajuan(data || [])
      } else if (activeTab === 'pembayaran') {
        const [resSewa, resBayar] = await Promise.all([
          supabase
            .from('sewa')
            .select('id_sewa, penyewa(nama), kamar(nomor_kamar, tarif_bulanan)')
            .eq('status_sewa', 'Aktif')
            .order('id_sewa'),
          supabase
            .from('pembayaran')
            .select('*, sewa(penyewa(nama), kamar(nomor_kamar))')
            .order('id_pembayaran', { ascending: false }),
        ])
        if (resSewa.error) throw resSewa.error
        if (resBayar.error) throw resBayar.error
        setSewaAktif(resSewa.data || [])
        setPembayaran(resBayar.data || [])
      } else if (activeTab === 'keluhan') {
        const { data, error } = await supabase
          .from('keluhan')
          .select('*, penyewa(nama)')
          .order('id_keluhan', { ascending: false })
        if (error) throw error
        setKeluhan(data || [])
      }
    } catch (err) {
      setNotif({ type: 'error', text: err.message })
    } finally {
      setLoading(false)
    }
  }

  async function toggleStatusKamar(item) {
    const nextStatus = item.status_kamar === 'Tersedia' ? 'Terisi' : 'Tersedia'
    try {
      const { error } = await supabase
        .from('kamar')
        .update({ status_kamar: nextStatus })
        .eq('id_kamar', item.id_kamar)
      if (error) throw error
      setNotif({ type: 'success', text: `Kamar ${item.nomor_kamar} diubah menjadi ${nextStatus}.` })
      loadData()
    } catch (err) {
      setNotif({ type: 'error', text: err.message })
    }
  }

  async function prosesPengajuan(idPengajuan, aksi) {
    setNotif({ type: '', text: '' })
    try {
      if (aksi === 'Disetujui') {
        // Memanggil RPC PostgreSQL agar pemeriksaan ulang status kamar & update berjalan atomik
        const { error } = await supabase.rpc('setujui_pengajuan_sewa', {
          p_id_pengajuan: idPengajuan,
          p_id_admin: user.id_admin,
        })
        if (error) throw error
        setNotif({ type: 'success', text: 'Pengajuan disetujui dan status kamar diperbarui menjadi Terisi.' })
      } else {
        const { error } = await supabase
          .from('pengajuan_sewa')
          .update({
            status_pengajuan: 'Ditolak',
            id_admin: user.id_admin,
            tanggal_diproses: new Date().toISOString(),
          })
          .eq('id_pengajuan', idPengajuan)
        if (error) throw error
        setNotif({ type: 'success', text: 'Pengajuan sewa ditolak.' })
      }
      loadData()
    } catch (err) {
      setNotif({ type: 'error', text: err.message })
    }
  }

  function handleSelectSewa(val) {
    setIdSewa(val)
    const found = sewaAktif.find((s) => String(s.id_sewa) === String(val))
    if (found?.kamar?.tarif_bulanan) {
      setNominal(String(found.kamar.tarif_bulanan))
    }
  }

  async function handleCatatPembayaran(e) {
    e.preventDefault()
    setNotif({ type: '', text: '' })
    if (!idSewa || !periode || !nominal || !tglBayar) {
      setNotif({ type: 'error', text: 'Lengkapi penyewa, periode, nominal, dan tanggal bayar.' })
      return
    }

    try {
      const { error } = await supabase.from('pembayaran').insert({
        id_sewa: Number(idSewa),
        periode,
        nominal: Number(nominal),
        tanggal_bayar: tglBayar,
        keterangan: ketBayar.trim() || null,
      })

      if (error) {
        if (error.code === '23505') {
          throw new Error(`Pembayaran untuk periode ${periode} pada sewa ini sudah tercatat.`)
        }
        throw error
      }

      setNotif({ type: 'success', text: 'Pembayaran berhasil dicatat.' })
      setKetBayar('')
      loadData()
    } catch (err) {
      setNotif({ type: 'error', text: err.message })
    }
  }

  async function ubahStatusKeluhan(idKeluhan, statusBaru) {
    try {
      const { error } = await supabase
        .from('keluhan')
        .update({
          status_keluhan: statusBaru,
          id_admin: user.id_admin,
          tanggal_diperbarui: new Date().toISOString(),
        })
        .eq('id_keluhan', idKeluhan)
      if (error) throw error
      setNotif({ type: 'success', text: `Status keluhan diperbarui menjadi ${statusBaru}.` })
      loadData()
    } catch (err) {
      setNotif({ type: 'error', text: err.message })
    }
  }

  const badgeStatus = (status) => {
    if (status === 'Disetujui' || status === 'Selesai' || status === 'Tersedia') return 'badge-success'
    if (status === 'Menunggu' || status === 'Diproses') return 'badge-warn'
    if (status === 'Baru') return 'badge-info'
    return 'badge-danger'
  }

  return (
    <div>
      {notif.text && (
        <div className={`alert ${notif.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {notif.text}
        </div>
      )}

      {activeTab === 'kamar' && (
        <>
          <h1 className="page-title">Kelola Kamar</h1>
          <p className="page-desc">Total 20 kamar Kos Harmoni (Tersedia & Terisi).</p>
          <div className="card table-wrap">
            {loading ? (
              <p>Memuat data...</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Nomor</th>
                    <th>Tipe</th>
                    <th>Tarif / Bulan</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {kamar.map((k) => (
                    <tr key={k.id_kamar}>
                      <td><strong>{k.nomor_kamar}</strong></td>
                      <td>{k.tipe_kamar}</td>
                      <td>{formatRupiah(k.tarif_bulanan)}</td>
                      <td><span className={`badge ${badgeStatus(k.status_kamar)}`}>{k.status_kamar}</span></td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => toggleStatusKamar(k)}
                        >
                          Ubah Status
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {activeTab === 'pengajuan' && (
        <>
          <h1 className="page-title">Kelola Pengajuan Sewa</h1>
          <p className="page-desc">Setujui atau tolak pengajuan sewa dari calon penyewa.</p>
          <div className="card table-wrap">
            {loading ? (
              <p>Memuat data...</p>
            ) : pengajuan.length === 0 ? (
              <p style={{ color: 'var(--muted)' }}>Belum ada pengajuan sewa.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Penyewa</th>
                    <th>Kamar</th>
                    <th>Tgl Mulai</th>
                    <th>Durasi</th>
                    <th>Status</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {pengajuan.map((p) => (
                    <tr key={p.id_pengajuan}>
                      <td>{p.penyewa?.nama}</td>
                      <td>Kamar {p.kamar?.nomor_kamar} ({p.kamar?.status_kamar})</td>
                      <td>{p.tanggal_mulai_rencana}</td>
                      <td>{p.durasi_bulan} bln</td>
                      <td><span className={`badge ${badgeStatus(p.status_pengajuan)}`}>{p.status_pengajuan}</span></td>
                      <td>
                        {p.status_pengajuan === 'Menunggu' ? (
                          <div className="actions-row">
                            <button
                              type="button"
                              className="btn btn-success btn-sm"
                              onClick={() => prosesPengajuan(p.id_pengajuan, 'Disetujui')}
                            >
                              Setujui
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => prosesPengajuan(p.id_pengajuan, 'Ditolak')}
                            >
                              Tolak
                            </button>
                          </div>
                        ) : (
                          <span style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>Selesai</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {activeTab === 'pembayaran' && (
        <>
          <h1 className="page-title">Catat Pembayaran Sewa</h1>
          <p className="page-desc">Catat pembayaran bulanan penyewa aktif dan lihat riwayatnya.</p>

          <div className="card">
            <h3 style={{ fontSize: '1rem', marginBottom: 12 }}>Input Pembayaran Baru</h3>
            <form onSubmit={handleCatatPembayaran}>
              <div className="form-grid">
                <div className="form-group">
                  <label>Penyewa & Kamar Aktif</label>
                  <select value={idSewa} onChange={(e) => handleSelectSewa(e.target.value)} required>
                    <option value="">-- Pilih Sewa Aktif --</option>
                    {sewaAktif.map((s) => (
                      <option key={s.id_sewa} value={s.id_sewa}>
                        {s.penyewa?.nama} — Kamar {s.kamar?.nomor_kamar}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Periode (YYYY-MM)</label>
                  <input type="month" value={periode} onChange={(e) => setPeriode(e.target.value)} required />
                </div>
                <div className="form-group">
                  <label>Nominal (Rp)</label>
                  <input type="number" min={1} value={nominal} onChange={(e) => setNominal(e.target.value)} required />
                </div>
                <div className="form-group">
                  <label>Tanggal Bayar</label>
                  <input type="date" value={tglBayar} onChange={(e) => setTglBayar(e.target.value)} required />
                </div>
              </div>
              <div className="form-group">
                <label>Keterangan (Opsional)</label>
                <input
                  type="text"
                  value={ketBayar}
                  onChange={(e) => setKetBayar(e.target.value)}
                  placeholder="Contoh: Transfer BCA"
                />
              </div>
              <button type="submit" className="btn btn-primary">Simpan Pembayaran</button>
            </form>
          </div>

          <div className="card table-wrap">
            <h3 style={{ fontSize: '1rem', marginBottom: 12 }}>Riwayat Pembayaran Masuk</h3>
            {loading ? (
              <p>Memuat data...</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Periode</th>
                    <th>Penyewa</th>
                    <th>Kamar</th>
                    <th>Nominal</th>
                    <th>Tgl Bayar</th>
                    <th>Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  {pembayaran.map((b) => (
                    <tr key={b.id_pembayaran}>
                      <td>{b.periode}</td>
                      <td>{b.sewa?.penyewa?.nama}</td>
                      <td>Kamar {b.sewa?.kamar?.nomor_kamar}</td>
                      <td>{formatRupiah(b.nominal)}</td>
                      <td>{b.tanggal_bayar}</td>
                      <td>{b.keterangan || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {activeTab === 'keluhan' && (
        <>
          <h1 className="page-title">Kelola Keluhan</h1>
          <p className="page-desc">Perbarui status penanganan keluhan dari penyewa.</p>
          <div className="card table-wrap">
            {loading ? (
              <p>Memuat data...</p>
            ) : keluhan.length === 0 ? (
              <p style={{ color: 'var(--muted)' }}>Belum ada keluhan masuk.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Penyewa</th>
                    <th>Lokasi</th>
                    <th>Deskripsi</th>
                    <th>Status</th>
                    <th>Ubah Status</th>
                  </tr>
                </thead>
                <tbody>
                  {keluhan.map((k) => (
                    <tr key={k.id_keluhan}>
                      <td>{k.penyewa?.nama}</td>
                      <td>{k.lokasi}</td>
                      <td>{k.deskripsi}</td>
                      <td><span className={`badge ${badgeStatus(k.status_keluhan)}`}>{k.status_keluhan}</span></td>
                      <td>
                        <select
                          value={k.status_keluhan}
                          onChange={(e) => ubahStatusKeluhan(k.id_keluhan, e.target.value)}
                        >
                          <option value="Baru">Baru</option>
                          <option value="Diproses">Diproses</option>
                          <option value="Selesai">Selesai</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  )
}
