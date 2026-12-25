import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const formatRupiah = (n) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`

export default function PenyewaView({ user, activeTab }) {
  const [kamar, setKamar] = useState([])
  const [kamarMenungguIds, setKamarMenungguIds] = useState([])
  const [pengajuan, setPengajuan] = useState([])
  const [pembayaran, setPembayaran] = useState([])
  const [keluhan, setKeluhan] = useState([])
  const [sewaAktif, setSewaAktif] = useState([])

  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [notif, setNotif] = useState({ type: '', text: '' })

  // Modal Ajukan Sewa
  const [selectedKamar, setSelectedKamar] = useState(null)
  const [tglMulai, setTglMulai] = useState(new Date().toISOString().slice(0, 10))
  const [durasi, setDurasi] = useState(3)
  const [catatan, setCatatan] = useState('')

  // Form Keluhan
  const [lokasi, setLokasi] = useState('')
  const [deskripsi, setDeskripsi] = useState('')
  const [idKamarKeluhan, setIdKamarKeluhan] = useState('')

  useEffect(() => {
    loadData()
  }, [activeTab, user.id_penyewa])

  async function loadData() {
    setLoading(true)
    try {
      if (activeTab === 'kamar') {
        const [resKamar, resMenunggu] = await Promise.all([
          supabase
            .from('kamar')
            .select('*')
            .eq('status_kamar', 'Tersedia')
            .order('nomor_kamar'),
          supabase
            .from('pengajuan_sewa')
            .select('id_kamar')
            .eq('id_penyewa', user.id_penyewa)
            .eq('status_pengajuan', 'Menunggu'),
        ])
        if (resKamar.error) throw resKamar.error
        if (resMenunggu.error) throw resMenunggu.error

        setKamar(resKamar.data || [])
        setKamarMenungguIds((resMenunggu.data || []).map((p) => p.id_kamar))
      } else if (activeTab === 'pengajuan') {
        const { data, error } = await supabase
          .from('pengajuan_sewa')
          .select('*, kamar(nomor_kamar, tipe_kamar, tarif_bulanan)')
          .eq('id_penyewa', user.id_penyewa)
          .order('id_pengajuan', { ascending: false })
        if (error) throw error
        setPengajuan(data || [])
      } else if (activeTab === 'pembayaran') {
        const { data, error } = await supabase
          .from('pembayaran')
          .select('*, sewa!inner(id_penyewa, kamar(nomor_kamar))')
          .eq('sewa.id_penyewa', user.id_penyewa)
          .order('periode', { ascending: false })
        if (error) throw error
        setPembayaran(data || [])
      } else if (activeTab === 'keluhan') {
        const [resKeluhan, resSewa] = await Promise.all([
          supabase
            .from('keluhan')
            .select('*, kamar(nomor_kamar)')
            .eq('id_penyewa', user.id_penyewa)
            .order('id_keluhan', { ascending: false }),
          supabase
            .from('sewa')
            .select('id_kamar, kamar(nomor_kamar)')
            .eq('id_penyewa', user.id_penyewa)
            .eq('status_sewa', 'Aktif'),
        ])
        if (resKeluhan.error) throw resKeluhan.error
        if (resSewa.error) throw resSewa.error
        setKeluhan(resKeluhan.data || [])
        setSewaAktif(resSewa.data || [])
      }
    } catch (err) {
      setNotif({ type: 'error', text: err.message })
    } finally {
      setLoading(false)
    }
  }

  async function handleAjukanSewa(e) {
    e.preventDefault()
    if (!selectedKamar || submitting) return
    setNotif({ type: '', text: '' })
    setSubmitting(true)

    try {
      // Lapis pengecekan 1: pastikan kamar masih Tersedia sebelum simpan pengajuan
      const { data: cekKamar, error: errCek } = await supabase
        .from('kamar')
        .select('status_kamar')
        .eq('id_kamar', selectedKamar.id_kamar)
        .single()
      if (errCek) throw errCek

      if (cekKamar.status_kamar !== 'Tersedia') {
        setNotif({ type: 'error', text: 'Maaf, kamar ini baru saja terisi.' })
        setSelectedKamar(null)
        loadData()
        return
      }

      // Lapis pengecekan 2: cegah penyewa yang sama mengajukan kamar yang sama jika masih Menunggu
      const { data: cekDuplikat, error: errDup } = await supabase
        .from('pengajuan_sewa')
        .select('id_pengajuan')
        .eq('id_penyewa', user.id_penyewa)
        .eq('id_kamar', selectedKamar.id_kamar)
        .eq('status_pengajuan', 'Menunggu')
        .maybeSingle()
      if (errDup) throw errDup

      if (cekDuplikat) {
        setNotif({
          type: 'error',
          text: `Anda sudah memiliki pengajuan yang masih Menunggu untuk Kamar ${selectedKamar.nomor_kamar}.`,
        })
        setSelectedKamar(null)
        loadData()
        return
      }

      const { error } = await supabase.from('pengajuan_sewa').insert({
        id_penyewa: user.id_penyewa,
        id_kamar: selectedKamar.id_kamar,
        tanggal_mulai_rencana: tglMulai,
        durasi_bulan: Number(durasi),
        catatan: catatan.trim() || null,
      })

      if (error) {
        if (error.code === '23505') {
          throw new Error(
            `Anda sudah memiliki pengajuan yang masih Menunggu untuk Kamar ${selectedKamar.nomor_kamar}.`
          )
        }
        throw error
      }

      setNotif({ type: 'success', text: `Pengajuan sewa Kamar ${selectedKamar.nomor_kamar} berhasil dikirim.` })
      setSelectedKamar(null)
      setCatatan('')
      loadData()
    } catch (err) {
      setNotif({ type: 'error', text: err.message })
    } finally {
      setSubmitting(false)
    }
  }

  async function handleKirimKeluhan(e) {
    e.preventDefault()
    if (!lokasi.trim() || !deskripsi.trim()) {
      setNotif({ type: 'error', text: 'Lokasi dan deskripsi keluhan wajib diisi.' })
      return
    }
    try {
      const { error } = await supabase.from('keluhan').insert({
        id_penyewa: user.id_penyewa,
        id_kamar: idKamarKeluhan ? Number(idKamarKeluhan) : null,
        lokasi: lokasi.trim(),
        deskripsi: deskripsi.trim(),
      })
      if (error) throw error
      setNotif({ type: 'success', text: 'Keluhan berhasil dikirim.' })
      setLokasi('')
      setDeskripsi('')
      setIdKamarKeluhan('')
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
          <h1 className="page-title">Daftar Kamar Tersedia</h1>
          <p className="page-desc">Pilih kamar kosong yang sesuai untuk mengajukan sewa.</p>

          {loading ? (
            <p>Memuat data kamar...</p>
          ) : kamar.length === 0 ? (
            <div className="card">Semua kamar sedang terisi.</div>
          ) : (
            <div className="grid-cards">
              {kamar.map((item) => {
                const sudahDiajukan = kamarMenungguIds.includes(item.id_kamar)
                return (
                  <div key={item.id_kamar} className="room-card">
                    <div>
                      <div className="room-header">
                        <span className="room-num">Kamar {item.nomor_kamar}</span>
                        <span className="badge badge-success">{item.status_kamar}</span>
                      </div>
                      <div className="room-meta" style={{ marginTop: 6 }}>{item.tipe_kamar}</div>
                      <div className="room-price" style={{ margin: '8px 0' }}>
                        {formatRupiah(item.tarif_bulanan)} <span style={{ fontSize: '0.8rem', fontWeight: 400, color: 'var(--muted)' }}>/ bulan</span>
                      </div>
                      <div className="room-meta">{item.keterangan}</div>
                    </div>
                    <button
                      type="button"
                      className={sudahDiajukan ? 'btn btn-outline' : 'btn btn-primary'}
                      disabled={sudahDiajukan}
                      onClick={() => setSelectedKamar(item)}
                    >
                      {sudahDiajukan ? 'Sudah Diajukan' : 'Ajukan Sewa'}
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

      {activeTab === 'pengajuan' && (
        <>
          <h1 className="page-title">Status Pengajuan Sewa</h1>
          <p className="page-desc">Pantau pengajuan sewa kamar yang pernah Anda kirim.</p>
          <div className="card table-wrap">
            {loading ? (
              <p>Memuat data...</p>
            ) : pengajuan.length === 0 ? (
              <p style={{ color: 'var(--muted)' }}>Belum ada pengajuan sewa.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Kamar</th>
                    <th>Tgl Mulai</th>
                    <th>Durasi</th>
                    <th>Catatan</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {pengajuan.map((p) => (
                    <tr key={p.id_pengajuan}>
                      <td>Kamar {p.kamar?.nomor_kamar} ({p.kamar?.tipe_kamar})</td>
                      <td>{p.tanggal_mulai_rencana}</td>
                      <td>{p.durasi_bulan} bulan</td>
                      <td>{p.catatan || '-'}</td>
                      <td><span className={`badge ${badgeStatus(p.status_pengajuan)}`}>{p.status_pengajuan}</span></td>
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
          <h1 className="page-title">Riwayat Pembayaran</h1>
          <p className="page-desc">Daftar pembayaran sewa kamar Anda yang sudah tercatat.</p>
          <div className="card table-wrap">
            {loading ? (
              <p>Memuat data...</p>
            ) : pembayaran.length === 0 ? (
              <p style={{ color: 'var(--muted)' }}>Belum ada riwayat pembayaran.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Periode</th>
                    <th>Kamar</th>
                    <th>Nominal</th>
                    <th>Tanggal Bayar</th>
                    <th>Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  {pembayaran.map((b) => (
                    <tr key={b.id_pembayaran}>
                      <td>{b.periode}</td>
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
          <h1 className="page-title">Keluhan Kerusakan</h1>
          <p className="page-desc">Laporkan kerusakan kamar atau fasilitas bersama.</p>

          <div className="card" style={{ marginBottom: 20 }}>
            <form onSubmit={handleKirimKeluhan}>
              <div className="form-row">
                <div className="form-group">
                  <label>Kamar Terkait (Opsional)</label>
                  <select value={idKamarKeluhan} onChange={(e) => setIdKamarKeluhan(e.target.value)}>
                    <option value="">Area Bersama / Lainnya</option>
                    {sewaAktif.map((s) => (
                      <option key={s.id_kamar} value={s.id_kamar}>
                        Kamar {s.kamar?.nomor_kamar}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Lokasi Kerusakan</label>
                  <input
                    type="text"
                    value={lokasi}
                    onChange={(e) => setLokasi(e.target.value)}
                    placeholder="Contoh: Kamar 101 - Atap"
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Deskripsi Kerusakan</label>
                <textarea
                  rows={3}
                  value={deskripsi}
                  onChange={(e) => setDeskripsi(e.target.value)}
                  placeholder="Jelaskan kondisi kerusakan..."
                />
              </div>
              <button type="submit" className="btn btn-primary">Kirim Keluhan</button>
            </form>
          </div>

          <div className="card table-wrap">
            <h3 style={{ fontSize: '1rem', marginBottom: 12 }}>Daftar Keluhan Anda</h3>
            {loading ? (
              <p>Memuat data...</p>
            ) : keluhan.length === 0 ? (
              <p style={{ color: 'var(--muted)' }}>Belum ada keluhan yang dikirim.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Lokasi</th>
                    <th>Deskripsi</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {keluhan.map((k) => (
                    <tr key={k.id_keluhan}>
                      <td>{k.lokasi}</td>
                      <td>{k.deskripsi}</td>
                      <td><span className={`badge ${badgeStatus(k.status_keluhan)}`}>{k.status_keluhan}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {selectedKamar && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3 style={{ marginBottom: 6 }}>Ajukan Sewa — Kamar {selectedKamar.nomor_kamar}</h3>
            <p className="room-meta" style={{ marginBottom: 16 }}>
              {selectedKamar.tipe_kamar} • {formatRupiah(selectedKamar.tarif_bulanan)} / bulan
            </p>
            <form onSubmit={handleAjukanSewa}>
              <div className="form-group">
                <label>Tanggal Mulai Rencana</label>
                <input
                  type="date"
                  value={tglMulai}
                  onChange={(e) => setTglMulai(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Durasi Sewa (Bulan)</label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={durasi}
                  onChange={(e) => setDurasi(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>Catatan (Opsional)</label>
                <textarea
                  rows={2}
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Contoh: Rencana masuk awal bulan"
                />
              </div>
              <div className="actions-row" style={{ justifyContent: 'flex-end', marginTop: 14 }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={submitting}
                  onClick={() => setSelectedKamar(null)}
                >
                  Batal
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Mengirim...' : 'Kirim Pengajuan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
