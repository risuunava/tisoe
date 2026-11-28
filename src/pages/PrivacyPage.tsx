import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'

export function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#F3F4F6] px-4 py-8 text-slate-900 font-sans antialiased">
      <div className="mx-auto max-w-2xl">
        <Link
          to="/"
          className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-black"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Tisoe
        </Link>
        <Card className="rounded-md border border-gray-200 bg-white shadow-sm">
          <CardContent className="space-y-4 p-6 text-xs leading-relaxed text-gray-600">
            <h1 className="text-base font-bold text-black">
              Kebijakan Privasi — Tisoe (tisoe.my.id)
            </h1>
            <p className="text-[11px] text-gray-400">Terakhir diperbarui: 27 November 2026</p>

            <section className="space-y-1">
              <h2 className="font-semibold text-black">
                1. Data yang Dikumpulkan
              </h2>
              <p>
                Tisoe hanya menyimpan data minimal yang diperlukan untuk kegiatan
                belajar mengajar: nama lengkap, NISN/username, nomor absen, kelas,
                serta hasil pengumpulan tugas dan kuis.
              </p>
            </section>

            <section className="space-y-1">
              <h2 className="font-semibold text-black">
                2. Integrasi Google Drive
              </h2>
              <p>
                Guru dapat menghubungkan akun Google Drive menggunakan izin{' '}
                <code className="rounded bg-gray-100 px-1 py-0.5 text-black">drive.file</code>. Tisoe hanya mengakses folder dan file
                tugas yang dibuat melalui aplikasi Tisoe dan tidak membaca file
                lain di Drive guru.
              </p>
            </section>

            <section className="space-y-1">
              <h2 className="font-semibold text-black">
                3. Keamanan &amp; Penghapusan Data
              </h2>
              <p>
                Akses data dibatasi sesuai peran (Admin, Guru, Murid) melalui
                Row-Level Security. Data tidak dibagikan ke pihak ketiga dan dapat
                diarsipkan atau dihapus oleh operator sekolah pada akhir tahun
                ajaran.
              </p>
            </section>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
