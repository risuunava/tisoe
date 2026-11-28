import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'

export function PrivacyPage() {
  return (
    <div className="web3-dashboard min-h-screen bg-background px-4 py-8 text-foreground">
      <div className="mx-auto max-w-2xl">
        <Link
          to="/"
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Kembali ke Tisoe
        </Link>
        <Card className="rounded-2xl border-0 shadow-primary dark:bg-muted">
          <CardContent className="space-y-4 p-6 text-sm leading-relaxed text-muted-foreground">
            <h1 className="text-xl font-bold text-foreground">
              Kebijakan Privasi — Tisoe (tisoe.my.id)
            </h1>
            <p className="text-xs">Terakhir diperbarui: 27 November 2026</p>

            <section className="space-y-1">
              <h2 className="font-semibold text-foreground">
                1. Data yang Dikumpulkan
              </h2>
              <p>
                Tisoe hanya menyimpan data minimal yang diperlukan untuk kegiatan
                belajar mengajar: nama lengkap, NISN/username, nomor absen, kelas,
                serta hasil pengumpulan tugas dan kuis.
              </p>
            </section>

            <section className="space-y-1">
              <h2 className="font-semibold text-foreground">
                2. Integrasi Google Drive
              </h2>
              <p>
                Guru dapat menghubungkan akun Google Drive menggunakan izin{' '}
                <code>drive.file</code>. Tisoe hanya mengakses folder dan file
                tugas yang dibuat melalui aplikasi Tisoe dan tidak membaca file
                lain di Drive guru.
              </p>
            </section>

            <section className="space-y-1">
              <h2 className="font-semibold text-foreground">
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
