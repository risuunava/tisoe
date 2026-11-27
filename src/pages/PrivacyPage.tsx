import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Card } from '@/components/ui/Card'

export function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <Link
        to="/"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-brand-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" /> Kembali ke Tisoe
      </Link>
      <Card className="space-y-4 text-sm leading-relaxed text-slate-700">
        <h1 className="text-xl font-bold text-slate-900">
          Kebijakan Privasi — Tisoe (tisoe.my.id)
        </h1>
        <p className="text-xs text-slate-500">Terakhir diperbarui: 27 November 2026</p>

        <section className="space-y-1">
          <h2 className="font-semibold text-slate-900">1. Data yang Dikumpulkan</h2>
          <p>
            Tisoe hanya menyimpan data minimal yang diperlukan untuk kegiatan belajar
            mengajar: nama lengkap, NISN/username, nomor absen, kelas, serta hasil
            pengumpulan tugas dan kuis.
          </p>
        </section>

        <section className="space-y-1">
          <h2 className="font-semibold text-slate-900">2. Integrasi Google Drive</h2>
          <p>
            Guru dapat menghubungkan akun Google Drive menggunakan izin{' '}
            <code>drive.file</code>. Tisoe hanya mengakses folder dan file tugas yang
            dibuat melalui aplikasi Tisoe dan tidak membaca file lain di Drive guru.
          </p>
        </section>

        <section className="space-y-1">
          <h2 className="font-semibold text-slate-900">3. Keamanan &amp; Penghapusan Data</h2>
          <p>
            Akses data dibatasi sesuai peran (Admin, Guru, Murid) melalui Row-Level
            Security. Data tidak dibagikan ke pihak ketiga dan dapat diarsipkan atau
            dihapus oleh operator sekolah pada akhir tahun ajaran.
          </p>
        </section>
      </Card>
    </div>
  )
}
