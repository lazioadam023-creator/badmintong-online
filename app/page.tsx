'use client';
import { useEffect, useState } from 'react';
import { supabase, supabaseReady } from '@/lib/supabase';

type Session = { id: string; session_date: string; start_time: string; end_time: string; location: string; capacity: number; price: number; status: string };
type Booking = { id: string; booking_code: string; session_id: string; name: string; whatsapp: string; status: string; amount: number; payment_method: string | null; proof_path: string | null; hold_expires_at: string; created_at: string };
type Setting = {
  qris_image_url: string | null;
  instagram_url: string;
  whatsapp_group_url: string;
  whatsapp_number: string;
};
const rupiah = (n: number) => 'Rp' + Number(n || 0).toLocaleString('id-ID');
const dateText = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' });
export default function Home() {
  const [session, setSession] = useState<Session | null>(null), [bookings, setBookings] = useState<Booking[]>([]), [settings, setSettings] = useState<Setting | null>(null);
  const [name, setName] = useState(''), [wa, setWa] = useState(''), [checkout, setCheckout] = useState<Booking | null>(null), [savedCheckout, setSavedCheckout] = useState<Booking | null>(null), [clockNow, setClockNow] = useState(Date.now());
  const [sender, setSender] = useState(''), [proof, setProof] = useState<File | null>(null);
  const [owner, setOwner] = useState(false), [email, setEmail] = useState(''), [password, setPassword] = useState('');
  const [pending, setPending] = useState<Booking[]>([]), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
  const [ownerSessions, setOwnerSessions] = useState<Session[]>([]);
const [showArchivedSessions, setShowArchivedSessions] = useState(false);
const [savingSession, setSavingSession] = useState(false);
const [sessionDate, setSessionDate] = useState('');
const [sessionStart, setSessionStart] = useState('19:00');
const [sessionEnd, setSessionEnd] = useState('22:00');
const [sessionLocation, setSessionLocation] = useState('GOR Cikeruh');
const [sessionCapacity, setSessionCapacity] = useState('22');
const [sessionPrice, setSessionPrice] = useState('15000');
const [editingSession, setEditingSession] = useState<Session | null>(null);
const [editDate, setEditDate] = useState('');
const [editStart, setEditStart] = useState('19:00');
const [editEnd, setEditEnd] = useState('22:00');
const [editLocation, setEditLocation] = useState('GOR Cikeruh');
const [editCapacity, setEditCapacity] = useState('22');
const [editPrice, setEditPrice] = useState('15000');

const [ownerName, setOwnerName] = useState('');
const [ownerAmount, setOwnerAmount] = useState('15000');
const [addingOwnerBooking, setAddingOwnerBooking] = useState(false);
const [syncingTracker, setSyncingTracker] = useState(false);

  const notify = (s: string) => setMessage(s);
  async function refresh() {
    if (!supabase) {
      notify('Supabase belum tersambung. Periksa .env.local');
      return;
    }

    // Ambil sesi badminton
    const { data: s, error: sessionError } = await supabase
      .from('sessions')
      .select('*')
      .eq('status', 'OPEN')
      .order('session_date')
      .limit(1)
      .maybeSingle();

    if (sessionError) {
  const detail = [
    sessionError.message,
    sessionError.code,
    sessionError.details,
    sessionError.hint
  ].filter(Boolean).join(' | ');

  notify('SESSION ERROR: ' + (detail || 'Detail error tidak tersedia'));
} else {
  setSession(s as Session | null);
}

// Ambil semua sesi untuk Dashboard Owner
const { data: allSessions, error: allSessionsError } = await supabase
  .from('sessions')
  .select('*')
  .order('session_date', { ascending: false })
  .limit(100);

if (allSessionsError) {
  notify('Gagal mengambil daftar sesi: ' + allSessionsError.message);
} else {
  setOwnerSessions((allSessions || []) as Session[]);
}

    // Ambil peserta yang sudah lunas
    const { data: b, error: bookingError } = await supabase
      .from('public_paid_bookings')
      .select('*')
      .order('paid_at');

    if (bookingError) {
      notify(
        'BOOKING: ' +
        [
          bookingError.message,
          bookingError.code,
          bookingError.details,
          bookingError.hint
        ].filter(Boolean).join(' | ')
      );
    } else {
      setBookings((b || []) as Booking[]);
    }

    // Ambil pengaturan pembayaran
    const { data: st, error: settingsError } = await supabase
      .from('settings')
      .select('qris_image_url,instagram_url,whatsapp_group_url,whatsapp_number')
      .limit(1)
      .maybeSingle();

    if (settingsError) {
      notify(
        'SETTINGS: ' +
        [
          settingsError.message,
          settingsError.code,
          settingsError.details,
          settingsError.hint
        ].filter(Boolean).join(' | ')
      );
    } else {
      setSettings(st as Setting | null);
    }
  }

  async function openOwnerSession() {
  if (!supabase) return notify('Supabase belum tersambung.');

  if (!sessionDate) {
    return notify('Pilih tanggal sesi terlebih dahulu.');
  }

  if (Number(sessionCapacity) < 1) {
    return notify('Kuota minimal 1 orang.');
  }

  setSavingSession(true);

  const { error } = await supabase.rpc('owner_open_session', {
    p_session_date: sessionDate,
    p_start_time: sessionStart,
    p_end_time: sessionEnd,
    p_location: sessionLocation.trim(),
    p_capacity: Number(sessionCapacity),
    p_price: Number(sessionPrice),
  });

  setSavingSession(false);

  if (error) {
    return notify('Gagal membuka sesi: ' + error.message);
  }

  notify('Sesi berhasil dibuka!');
  setSessionDate('');
  await refresh();
}

  async function updateOwnerSession(s: Session, status: 'OPEN' | 'CLOSED', capacity = s.capacity) {
    if (!supabase) return notify('Supabase belum tersambung.');
    if (!owner) return notify('Login Owner terlebih dahulu.');
    setSavingSession(true);
    const { error } = await supabase.rpc('owner_update_session', {
      p_session_id: s.id,
      p_status: status,
      p_capacity: capacity,
    });
    setSavingSession(false);
    if (error) return notify('Gagal memperbarui sesi: ' + error.message);
    notify(status === 'OPEN' ? 'Sesi berhasil dibuka.' : 'Sesi berhasil ditutup.');
    await refresh();
  }

  function startEditSession(s: Session) {
    setEditingSession(s);
    setEditDate(s.session_date);
    setEditStart(s.start_time.slice(0, 5));
    setEditEnd(s.end_time.slice(0, 5));
    setEditLocation(s.location);
    setEditCapacity(String(s.capacity));
    setEditPrice(String(s.price));
  }

  async function saveEditedSession() {
    if (!supabase || !editingSession) return;
    if (!editDate || !editLocation.trim()) return notify('Tanggal dan lokasi wajib diisi.');
    if (editStart >= editEnd) return notify('Jam selesai harus setelah jam mulai.');
    if (Number(editCapacity) < 1 || Number(editPrice) < 0) return notify('Kuota atau harga tidak valid.');

    setSavingSession(true);
    const { error } = await supabase.rpc('owner_edit_session', {
      p_session_id: editingSession.id,
      p_session_date: editDate,
      p_start_time: editStart,
      p_end_time: editEnd,
      p_location: editLocation.trim(),
      p_capacity: Number(editCapacity),
      p_price: Number(editPrice),
    });
    setSavingSession(false);
    if (error) return notify('Gagal mengedit sesi: ' + error.message);
    setEditingSession(null);
    notify('Sesi berhasil diperbarui.');
    await refresh();
  }

  async function archiveOwnerSession(s: Session) {
    if (!supabase) return notify('Supabase belum tersambung.');
    if (s.status === 'OPEN') return notify('Tutup sesi terlebih dahulu sebelum mengarsipkan.');
    const confirmed = window.confirm(`Arsipkan sesi ${dateText(s.session_date)}? Riwayat peserta dan pembayaran tetap disimpan.`);
    if (!confirmed) return;
    setSavingSession(true);
    const { error } = await supabase.rpc('owner_archive_session', { p_session_id: s.id });
    setSavingSession(false);
    if (error) return notify('Gagal mengarsipkan sesi: ' + error.message);
    notify('Sesi berhasil diarsipkan.');
    await refresh();
  }

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem('badmintong_checkout');
      if (saved) {
        const parsed = JSON.parse(saved) as Booking;
        if (parsed?.id && parsed?.hold_expires_at && new Date(parsed.hold_expires_at).getTime() > Date.now()) {
          setCheckout(parsed);
          setSavedCheckout(parsed);
        } else {
          sessionStorage.removeItem('badmintong_checkout');
        }
      }
    } catch { sessionStorage.removeItem('badmintong_checkout'); }
    refresh();
    const t = setInterval(() => { refresh(); }, 12000);
    const clock = setInterval(() => setClockNow(Date.now()), 1000);
    return () => { clearInterval(t); clearInterval(clock); };
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let mounted = true;

    async function restoreOwner() {
      const { data } = await supabase!.auth.getSession();
      if (!mounted || !data.session) return;
      const { data: isOwner, error } = await supabase!.rpc('is_owner');
      if (!mounted) return;
      if (error || !isOwner) {
        setOwner(false);
        setPending([]);
        return;
      }
      setOwner(true);
      await loadPending();
    }

    restoreOwner();
    const { data: sub } = supabase.auth.onAuthStateChange((_event, authSession) => {
      if (!mounted) return;
      if (!authSession) {
        setOwner(false);
        setPending([]);
        return;
      }
      // Jalankan setelah callback auth selesai agar tidak mengunci proses auth.
      setTimeout(async () => {
        if (!mounted) return;
        const { data: isOwner, error } = await supabase!.rpc('is_owner');
        if (!mounted) return;
        if (error || !isOwner) {
          setOwner(false);
          setPending([]);
          return;
        }
        setOwner(true);
        await loadPending();
      }, 0);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);
  async function createBooking() {
    if (!supabase) return notify('Supabase belum disambungkan. Isi .env.local dahulu.');
    if (!name.trim() || !wa.trim()) return notify('Isi nama dan WhatsApp.');
    if (!session) return notify('Belum ada sesi yang tersedia.');
    setBusy(true);
    const { data, error } = await supabase.rpc('create_booking_hold', { p_name: name.trim(), p_whatsapp: wa.trim(), p_session_id: session.id });
    setBusy(false);
    if (error) return notify(error.message);
    const b = data as Booking;
    setCheckout(b); setSavedCheckout(b);
    sessionStorage.setItem('badmintong_checkout', JSON.stringify(b));
    notify(b.hold_expires_at && new Date(b.hold_expires_at).getTime() - Date.now() > 4 * 60 * 1000 ? 'Booking aktif sebelumnya ditemukan. Timer dan kode booking dilanjutkan.' : 'Slot berhasil diamankan selama 5 menit.');
  }
  async function sendProof() {
    if (!supabase || !checkout) return;
    if (!sender.trim() || !proof) return notify('Isi nama pengirim dan unggah bukti pembayaran QRIS.');
    if (proof.size > 5 * 1024 * 1024) return notify('Ukuran bukti maksimal 5 MB.');
    setBusy(true);
    const ext = (proof.name.split('.').pop() || 'jpg').toLowerCase(), path = `${checkout.id}/${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await supabase.storage.from('payment-proofs').upload(path, proof, { upsert: false, contentType: proof.type });
    if (upErr) { setBusy(false); return notify(upErr.message) }
    const { error } = await supabase.rpc('submit_payment_proof', { p_booking_id: checkout.id, p_method: 'QRIS', p_sender: sender.trim(), p_proof_path: path });
    setBusy(false);
    if (error) return notify(error.message);
    setCheckout(null); setSavedCheckout(null); sessionStorage.removeItem('badmintong_checkout'); notify('Bukti pembayaran berhasil dikirim. Menunggu verifikasi Owner.'); refresh();
  }
  async function ownerLogin() {
    if (!supabase) return notify('Supabase belum tersambung.');

    const { data: loginData, error: loginError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (loginError) return notify('Login gagal: ' + loginError.message);
    if (!loginData.session) return notify('Sesi login tidak berhasil dibuat. Silakan coba lagi.');

    // Pastikan sesi dan identitas pengguna sudah tersedia sebelum memeriksa role.
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      await supabase.auth.signOut();
      setOwner(false);
      setPending([]);
      return notify('Sesi Owner tidak valid. Silakan login kembali.');
    }

    const { data: isOwner, error: roleError } = await supabase.rpc('is_owner');
    if (roleError || isOwner !== true) {
      await supabase.auth.signOut();
      setOwner(false);
      setPending([]);
      return notify('Akun ini bukan Owner atau hak akses Owner belum tersedia.');
    }

    setOwner(true);
    notify('Login Owner berhasil.');
    await loadPending();
  }

  async function loadPending() {
    if (!supabase) return notify('Supabase belum tersambung.');

    // Jangan membaca tabel privat jika tidak ada sesi login.
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !sessionData.session) {
      setPending([]);
      setOwner(false);
      return notify('Sesi Owner tidak ditemukan. Silakan login kembali.');
    }

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      setPending([]);
      setOwner(false);
      return notify('Autentikasi Owner tidak valid. Silakan login kembali.');
    }

    const { data: isOwner, error: roleError } = await supabase.rpc('is_owner');
    if (roleError || isOwner !== true) {
      setPending([]);
      setOwner(false);
      return notify('Akses ditolak. Login menggunakan akun Owner.');
    }

    const { data, error } = await supabase
      .from('bookings')
      .select('*')
      .eq('status', 'MENUNGGU_VERIFIKASI')
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Gagal memuat pembayaran Owner:', {
        code: error.code,
        message: error.message,
        userId: userData.user.id,
      });
      return notify('Gagal memuat pembayaran: ' + error.message + ' (' + error.code + ')');
    }

    setPending((data || []) as Booking[]);
    notify('Daftar pembayaran yang perlu diverifikasi berhasil diperbarui. HOLD dikelola otomatis selama 5 menit.');
  }

  async function openPayments() {
    await loadPending();
    document.getElementById('owner-pending-payments')?.scrollIntoView({
      behavior: 'smooth',
      block: 'center'
    });
  }
  async function viewProof(path: string) { if (!supabase) return; const { data, error } = await supabase.storage.from('payment-proofs').createSignedUrl(path, 90); if (error) return notify(error.message); window.open(data.signedUrl, '_blank', 'noopener,noreferrer') }
  async function verify(id: string) {
    if (!supabase) return;
    const { error } = await supabase.rpc('owner_verify_booking', { p_booking_id: id });
    if (error) return notify('Gagal verifikasi: ' + error.message);
    notify('Booking dikonfirmasi LUNAS.');
    await loadPending();
    await refresh();
  }
  async function deletePendingBooking(id: string) {
    if (!supabase || !owner) return notify('Login Owner terlebih dahulu.');
    const confirmed = window.confirm('Hapus booking pending ini? Slot akan tersedia kembali.');
    if (!confirmed) return;
    const { error } = await supabase.rpc('owner_delete_pending_booking', { p_booking_id: id });
    if (error) return notify('Gagal menghapus booking: ' + error.message);
    notify('Booking pending berhasil dihapus.');
    await loadPending();
    await refresh();
  }
  async function signOut() { await supabase?.auth.signOut(); setOwner(false) }

async function addOwnerBooking() {
  if (!supabase) return notify('Supabase belum tersambung.');
  if (!owner) return notify('Login Owner terlebih dahulu.');
  if (!session) return notify('Belum ada sesi badminton.');

  const cleanName = ownerName.trim();
  const amount = Number(ownerAmount);

  if (!cleanName) {
  return notify('Nama peserta wajib diisi.');
}

  if (![0, 15000].includes(amount)) {
    return notify('Pilih GRATIS atau Rp15.000.');
  }

  setAddingOwnerBooking(true);

  const { error } = await supabase.rpc('owner_add_booking', {
    p_session_id: session.id,
    p_name: cleanName,
    p_whatsapp: '',
    p_amount: amount
  });

  setAddingOwnerBooking(false);

  if (error) return notify(error.message);

  setOwnerName('');
  setOwnerAmount('15000');

  notify('Peserta berhasil ditambahkan!');
  await refresh();
  await loadPending();
}


  async function syncPaymentTracker() {
    if (!supabase) return notify('Supabase belum tersambung.');
    if (!owner) return notify('Login Owner terlebih dahulu.');
    if (syncingTracker) return;

    setSyncingTracker(true);

    try {
      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();

      if (sessionError || !sessionData.session) {
        throw new Error('Sesi Owner tidak ditemukan. Silakan login kembali.');
      }

      const response = await fetch('/api/payment-tracker-sync', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionData.session.access_token}`,
          'Content-Type': 'application/json',
        },
        cache: 'no-store',
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Sinkronisasi spreadsheet gagal.');
      }

      notify(result.message || 'Spreadsheet BADMINGTONG berhasil diperbarui!');
    } catch (error) {
      console.error('Sinkronisasi Payment Tracker:', error);
      notify(
        error instanceof Error
          ? error.message
          : 'Terjadi kesalahan saat sinkronisasi.'
      );
    } finally {
      setSyncingTracker(false);
    }
  }

  const sessionBookings = session ? bookings.filter((b) => b.session_id === session.id) : [];
  const occupied = sessionBookings.length;
  const available = session ? Math.max(0, session.capacity - occupied) : 0;
  const percent = session && session.capacity > 0 ? Math.min(100, (occupied / session.capacity) * 100) : 0;
  const own = owner;
  if (!supabaseReady) return <main className="page"><header className="top"><div className="brand">BADMINGTONG</div></header><section className="panel setup"><p className="eyebrow">ONLINE SETUP</p><h1>Hubungkan Supabase dulu.</h1><p>Buat project Supabase, jalankan SQL di folder <code>supabase/schema.sql</code>, lalu salin URL dan publishable/anon key ke file <code>.env.local</code>.</p><p>Lihat README untuk panduan tahap demi tahap. Jangan pernah memasukkan service-role key ke browser.</p></section></main>;
  return <main className="page">
    <header className="top">
  <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0, flexWrap: 'wrap' }}>
    <a href="#" aria-label="BADMINGTONG beranda" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, textDecoration: 'none', color: 'inherit' }}>
      <img src="/badmintong-logo.jpeg" alt="Logo BADMINGTONG" style={{ width: 48, height: 48, objectFit: 'contain', borderRadius: 8, background: '#050d12' }} />
      <strong style={{ fontSize: 19, letterSpacing: '.3px' }}>BADMINGTONG</strong>
    </a>
    <nav aria-label="Media sosial BADMINGTONG" style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
      <a href="https://www.instagram.com/badmingtong_/" target="_blank" rel="noreferrer" aria-label="Instagram BADMINGTONG" title="Instagram" style={{ width: 36, height: 36, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #24404a', borderRadius: 10, color: '#E1306C', background: '#10242d' }}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2"/><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor"/></svg>
      </a>
      <a href="https://chat.whatsapp.com/KmzM5nCLeIy1lU3CLkrN2y" target="_blank" rel="noreferrer" aria-label="Grup WhatsApp BADMINGTONG" title="WhatsApp" style={{ width: 36, height: 36, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #24404a', borderRadius: 10, color: '#25D366', background: '#10242d' }}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M20.2 3.8A11.3 11.3 0 0 0 2.4 17.4L1 23l5.8-1.5A11.3 11.3 0 0 0 20.2 3.8ZM12 20.5a9.3 9.3 0 0 1-4.7-1.3l-.3-.2-3.4.9.9-3.3-.2-.3A9.3 9.3 0 1 1 12 20.5Zm5.1-7c-.3-.2-1.7-.8-2-.9s-.5-.2-.7.2-.8.9-.9 1.1-.3.2-.6.1a7.5 7.5 0 0 1-2.2-1.4 8.3 8.3 0 0 1-1.5-1.9c-.2-.3 0-.5.1-.6l.4-.5.3-.5c.1-.2 0-.4 0-.5l-.9-2.1c-.2-.5-.5-.4-.7-.4h-.6c-.2 0-.5.1-.8.4s-1 1-1 2.3 1 2.6 1.2 2.8 2 3.1 4.9 4.3c.7.3 1.2.4 1.6.5.7.2 1.3.1 1.8.1.6-.1 1.7-.7 1.9-1.4s.2-1.2.2-1.4-.2-.3-.5-.4Z"/></svg>
      </a>
    </nav>
  </div>
<div className="top-actions">
  {own ? (
    <>
      <button
        className="ghost"
        onClick={openPayments}
      >
        PESERTA & PEMBAYARAN
      </button>

      <button
        className="ghost"
        onClick={signOut}
      >
        KELUAR OWNER
      </button>
    </>
  ) : (
    <button
      className="ghost"
      onClick={() =>
        document.getElementById('owner-login')?.scrollIntoView({
          behavior: 'smooth'
        })
      }
    >
      OWNER LOGIN
    </button>
  )}
</div>

</header>
    <div className="hero-grid"><section className="panel hero"><p className="eyebrow">BADMINTON THURSDAY</p><h1>Gas main.<br /><span>Slot terbatas.</span></h1><p>Booking pemain untuk sesi badminton. First come, first served — bayar {rupiah(session?.price || 15000)} untuk mengamankan slot.</p><div className="metrics"><div><b>{occupied}</b><small>Sudah booking</small></div><div><b>{available}</b><small>Sisa slot</small></div><div><b>{rupiah(session?.price || 15000)}</b><small>Per pemain</small></div></div></section>
      <section className="panel next"><p className="eyebrow">NEXT SESSION</p><h2>{session ? dateText(session.session_date) : 'Belum ada sesi'}</h2><p>{session ? `${session.start_time.slice(0, 5)}–${session.end_time.slice(0, 5)} · ${session.location}` : 'Owner belum membuat sesi OPEN.'}</p><div className="bar"><i style={{ width: `${percent}%` }} /></div><div className="progress"><span>{occupied} / {session?.capacity || 0} terisi</span><span>{available} slot tersedia</span></div></section></div>
    {!own ? <><section className="panel booking"><h2>Booking pemain</h2><div className="fields"><label>Nama<input value={name} onChange={e => setName(e.target.value)} placeholder="Contoh: Lazio" maxLength={80} /></label><label>WhatsApp<input value={wa} onChange={e => setWa(e.target.value)} placeholder="08xxxxxxxxxx" maxLength={25} /></label></div><button className="primary wide" disabled={busy || !session || available < 1} onClick={createBooking}>{busy ? 'MEMPROSES...' : `BOOKING & LANJUT BAYAR — ${rupiah(session?.price || 15000)}`}</button><p className="hint">Slot diamankan selama 5 menit. Jika halaman tertutup atau tidak sengaja kembali, checkout akan dipulihkan selama waktu hold masih berlaku.</p>{savedCheckout && !checkout ? <button className="ghost wide" onClick={() => setCheckout(savedCheckout)}>LANJUTKAN PEMBAYARAN · {savedCheckout.booking_code}</button> : null}</section></> : null}
    {own ? (
      <section className="panel booking" id="owner-pending-payments">
        <h2>Perlu verifikasi pembayaran</h2>
        <p className="hint">Yang muncul di sini hanya booking yang sudah mengirim bukti QRIS. HOLD yang belum mengirim bukti akan kedaluwarsa otomatis setelah 5 menit dan tidak memerlukan tindakan Owner.</p>
        <button className="ghost wide" onClick={loadPending}>MUAT ULANG DAFTAR PENDING</button>
        {pending.length > 0 ? pending.map(b => (
          <div className="pending" key={b.id}>
            <div>
              <b>{b.name}</b>
              <small>{b.booking_code} · {b.whatsapp || 'Input Owner'} · {rupiah(b.amount)}</small>
              <small>PENDING · BUKTI PEMBAYARAN SUDAH DIKIRIM</small>
              {b.payment_method ? <small>Metode: {b.payment_method}</small> : null}
              {b.proof_path ? (
                <button className="ghost" onClick={() => viewProof(b.proof_path!)}>LIHAT BUKTI</button>
              ) : <small>Bukti pembayaran menunggu pemeriksaan Owner</small>}
            </div>
            <div className="fields">
              <button className="primary" onClick={() => verify(b.id)}>LUNAS</button>
              <button className="ghost" onClick={() => deletePendingBooking(b.id)}>HAPUS</button>
            </div>
          </div>
        )) : (
          <p className="hint">Tidak ada booking yang sedang pending.</p>
        )}
      </section>
    ) : null}
    
<section className="panel participants" id="owner-payments">
  <h2>Daftar pemain & status pembayaran</h2>
  {sessionBookings.length ? sessionBookings.map((b, i) => (
    <div className="player" key={b.id}>
      <span>{i + 1}</span>
      <b>{b.name}</b>
      <em>
        {b.status === 'HOLD' || b.status === 'MENUNGGU_VERIFIKASI'
          ? 'PENDING'
          : b.status === 'GRATIS' && !owner
          ? 'LUNAS'
          : b.status}
      </em>
    </div>
  )) : (
    <p className="hint">
      Belum ada pemain yang terdaftar.
    </p>
  )}
</section>

    <footer>BADMINGTONG · PLAY • CONNECT • REPEAT</footer>
    {own ? null : <section className="owner-login" id="owner-login"><details><summary>Owner login</summary><div className="fields"><label>Email<input value={email} onChange={e => setEmail(e.target.value)} type="email" /></label><label>Password<input value={password} onChange={e => setPassword(e.target.value)} type="password" /></label></div><button className="primary" onClick={ownerLogin}>MASUK OWNER</button></details></section>}
    
{own ? (
  <section className="panel booking">
    <h2>Dashboard Owner</h2>

    <div
      style={{
        margin: '16px 0 26px',
        padding: 18,
        border: '1px solid #24404a',
        borderRadius: 14,
        background: '#10242d',
      }}
    >
      <div style={{ marginBottom: 14 }}>
        <h3 style={{ margin: '0 0 7px' }}>
          Google Sheets Payment Tracker
        </h3>
        <p className="hint">
          Sinkronkan data booking dan pembayaran BADMINGTONG ke spreadsheet secara manual.
        </p>
      </div>

      <button
        type="button"
        className="primary wide"
        disabled={syncingTracker}
        onClick={syncPaymentTracker}
        style={{
          opacity: syncingTracker ? 0.7 : 1,
          cursor: syncingTracker ? 'wait' : 'pointer',
        }}
      >
        {syncingTracker
          ? 'MENYINKRONKAN SPREADSHEET...'
          : '↻ SINKRONISASI SPREADSHEET'}
      </button>

      <p className="hint" style={{ marginTop: 10 }}>
        {syncingTracker
          ? 'Sedang mengirim data ke Google Sheets. Mohon tunggu...'
          : 'Sinkronisasi otomatis tetap berjalan setiap 5 menit.'}
      </p>
    </div>

    <h3>Kelola Sesi</h3>
    <p className="hint">
      Buat sesi mingguan. Member hanya bisa booking ketika sesi berstatus OPEN.
    </p>

    <div className="fields">
      <label>
        Tanggal sesi
        <input type="date" value={sessionDate} onChange={e => setSessionDate(e.target.value)} />
      </label>
      <label>
        Jam mulai
        <input type="time" value={sessionStart} onChange={e => setSessionStart(e.target.value)} />
      </label>
      <label>
        Jam selesai
        <input type="time" value={sessionEnd} onChange={e => setSessionEnd(e.target.value)} />
      </label>
      <label>
        Lokasi
        <input value={sessionLocation} onChange={e => setSessionLocation(e.target.value)} />
      </label>
      <label>
        Kuota awal
        <input type="number" min="1" value={sessionCapacity} onChange={e => setSessionCapacity(e.target.value)} />
      </label>
      <label>
        Harga booking
        <input type="number" min="0" value={sessionPrice} onChange={e => setSessionPrice(e.target.value)} />
      </label>
    </div>
    <button className="primary wide" disabled={savingSession} onClick={openOwnerSession}>
      {savingSession ? 'MENYIMPAN...' : 'BUKA SESI BARU'}
    </button>



<p className="hint">
  Buka, tutup, dan atur kapasitas sesi badminton.
</p>

<div className="fields" style={{ margin: '12px 0' }}>
  <button
    type="button"
    className={showArchivedSessions ? 'ghost' : 'primary'}
    onClick={() => setShowArchivedSessions(false)}
  >
    SESI AKTIF ({ownerSessions.filter(s => s.status !== 'ARCHIVED').length})
  </button>
  <button
    type="button"
    className={showArchivedSessions ? 'primary' : 'ghost'}
    onClick={() => setShowArchivedSessions(true)}
  >
    ARSIP ({ownerSessions.filter(s => s.status === 'ARCHIVED').length})
  </button>
</div>

{ownerSessions.filter(s => showArchivedSessions ? s.status === 'ARCHIVED' : s.status !== 'ARCHIVED').length > 0 ? (
  ownerSessions
    .filter(s => showArchivedSessions ? s.status === 'ARCHIVED' : s.status !== 'ARCHIVED')
    .map((s) => (
    <div className="player" key={s.id}>
      <div>
        <b>
          {new Date(s.session_date + 'T00:00:00').toLocaleDateString(
            'id-ID',
            {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric'
            }
          )}
        </b>
        <p className="hint">
          {s.start_time}–{s.end_time} · {s.location}
        </p>
        <p className="hint">
          Kuota: {s.capacity} orang · Status: {s.status}
        </p>
        <div className="fields">
          {s.status !== 'ARCHIVED' ? (
            <>
              <button
                className="ghost"
                disabled={savingSession}
                onClick={() => updateOwnerSession(s, s.status === 'OPEN' ? 'CLOSED' : 'OPEN')}
              >
                {s.status === 'OPEN' ? 'TUTUP SESI' : 'BUKA KEMBALI'}
              </button>
              <button
                className="ghost"
                disabled={savingSession}
                onClick={() => updateOwnerSession(s, 'OPEN', s.capacity + 2)}
              >
                TAMBAH 2 SLOT
              </button>
              <button className="ghost" disabled={savingSession} onClick={() => startEditSession(s)}>
                EDIT SESI
              </button>
              <button
                className="ghost"
                disabled={savingSession || s.status === 'OPEN'}
                onClick={() => archiveOwnerSession(s)}
              >
                ARSIPKAN
              </button>
            </>
          ) : (
            <span className="hint">Sesi sudah diarsipkan.</span>
          )}
        </div>
      </div>
    </div>
  ))
) : (
  <p className="hint">
    {showArchivedSessions ? 'Belum ada sesi yang diarsipkan.' : 'Belum ada sesi aktif.'}
  </p>
)}

    <h3>Tambah Peserta Manual</h3>

    <div className="fields">
      <label>
        Nama Peserta
        <input
          type="text"
          value={ownerName}
          onChange={e => setOwnerName(e.target.value)}
          placeholder="Masukkan nama peserta"
        />
      </label>

      <label>
        Pembayaran
        <select
          value={ownerAmount}
          onChange={e => setOwnerAmount(e.target.value)}
        >
          <option value="0">GRATIS — Rp0</option>
          <option value="15000">LUNAS — Rp15.000</option>
        </select>
      </label>
    </div>

    <button
      className="primary wide"
      disabled={addingOwnerBooking}
      onClick={addOwnerBooking}
    >
      {addingOwnerBooking ? 'MENAMBAHKAN...' : '+ TAMBAH PESERTA'}
    </button>

    <button
      className="ghost wide"
      onClick={loadPending}
    >
      MUAT ULANG PEMBAYARAN
    </button>
  </section>
) : null}

    {editingSession ? (
      <div className="modal">
        <section className="panel checkout">
          <button className="ghost close" onClick={() => setEditingSession(null)}>TUTUP</button>
          <p className="eyebrow">KELOLA SESI</p>
          <h2>Edit Sesi</h2>
          <div className="fields">
            <label>Tanggal sesi<input type="date" value={editDate} onChange={e => setEditDate(e.target.value)} /></label>
            <label>Jam mulai<input type="time" value={editStart} onChange={e => setEditStart(e.target.value)} /></label>
            <label>Jam selesai<input type="time" value={editEnd} onChange={e => setEditEnd(e.target.value)} /></label>
            <label>Lokasi<input value={editLocation} onChange={e => setEditLocation(e.target.value)} /></label>
            <label>Kuota<input type="number" min="1" value={editCapacity} onChange={e => setEditCapacity(e.target.value)} /></label>
            <label>Harga<input type="number" min="0" value={editPrice} onChange={e => setEditPrice(e.target.value)} /></label>
          </div>
          <button className="primary wide" disabled={savingSession} onClick={saveEditedSession}>
            {savingSession ? 'MENYIMPAN...' : 'SIMPAN PERUBAHAN'}
          </button>
        </section>
      </div>
    ) : null}
    {checkout ? <div className="modal"><section className="panel checkout"><button className="ghost close" onClick={() => setCheckout(null)}>NANTI</button><p className="eyebrow">CHECKOUT · HOLD 5 MENIT</p><h2>{checkout.booking_code}</h2><h1>{rupiah(checkout.amount)}</h1>
  {(() => {
    const remaining = Math.max(0, Math.ceil((new Date(checkout.hold_expires_at).getTime() - clockNow) / 1000));
    const minutes = Math.floor(remaining / 60).toString().padStart(2, '0');
    const seconds = (remaining % 60).toString().padStart(2, '0');
    const ratio = Math.max(0, Math.min(100, remaining / 300 * 100));
    const color = remaining <= 60 ? '#dc4545' : remaining <= 180 ? '#d69a32' : '#16a36a';
    return <div style={{ margin: '14px 0', padding: 14, border: '1px solid #29434c', borderRadius: 12, textAlign: 'center' }}>
      <small className="hint">SISA WAKTU PEMBAYARAN</small>
      <div style={{ fontSize: 34, fontWeight: 800, fontVariantNumeric: 'tabular-nums', color }}>{minutes}:{seconds}</div>
      <div style={{ height: 8, background: '#263940', borderRadius: 99, overflow: 'hidden', marginTop: 8 }}><div style={{ width: `${ratio}%`, height: '100%', background: color, transition: 'width 1s linear' }} /></div>
      <small className="hint">{remaining > 0 ? 'Selesaikan pembayaran sebelum waktu habis.' : 'Waktu booking habis. Silakan booking ulang.'}</small>
    </div>;
  })()}<div className="qris-payment">
  <p className="hint">Scan QRIS BADMINGTONG melalui aplikasi pembayaran atau mobile banking.</p>
  
<img
  src="/qris-badmington.jpg"
  alt="QRIS pembayaran BADMINGTONG"
  style={{
    display: 'block',
    width: '100%',
    maxWidth: 340,
    maxHeight: 420,
    objectFit: 'contain',
    margin: '12px auto',
    borderRadius: 12,
    background: '#fff'
  }}
/>

  <strong style={{ display: 'block', textAlign: 'center' }}>PEMBAYARAN QRIS</strong>
</div>
<input type="hidden" value="QRIS" readOnly /><label>Nama pengirim<input value={sender} onChange={e => setSender(e.target.value)} /></label><label>Bukti pembayaran<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => setProof(e.target.files?.[0] || null)} /></label><button className="primary wide" disabled={busy || new Date(checkout.hold_expires_at).getTime() <= clockNow} onClick={sendProof}>{busy ? 'MENGIRIM...' : 'SAYA SUDAH BAYAR — KIRIM BUKTI'}</button></section></div> : null}
    {message ? <div className="toast" onClick={() => setMessage('')}>{message} ×</div> : null}
  </main>;
}
