import { useState, type ChangeEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Papa from 'papaparse'
import { Download, KeyRound, Printer, Upload } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Layout } from '@/components/Layout'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import type { ClassItem, Profile } from '@/types/database'

interface ParsedRow {
  role: 'guru' | 'murid'
  identifier: string
  nama: string
  no_absen: number | null
  class_id: string | null
  class_name?: string
  valid: boolean
  error?: string
}

interface GeneratedCredential {
  identifier: string
  nama: string
  role: string
  password: string
}

export function UsersImportPage() {
  const qc = useQueryClient()
  const [preview, setPreview] = useState<ParsedRow[]>([])
  const [credentials, setCredentials] = useState<GeneratedCredential[]>([])
  const [importErrors, setImportErrors] = useState<
    Array<{ row: number; identifier: string; message: string }>
  >([])
  const [resetNotice, setResetNotice] = useState<string>('')

  const { data: classes = [] } = useQuery({
    queryKey: ['classes'],
    queryFn: async () => {
      const { data, error } = await supabase.from('classes').select('*').order('nama')
      if (error) throw error
      return data as ClassItem[]
    },
  })

  const { data: users = [] } = useQuery({
    queryKey: ['profiles'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('role')
        .order('nama')
      if (error) throw error
      return data as Profile[]
    },
  })

  function handleCsvFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (res) => {
        const classByName = new Map(
          classes.map((c) => [c.nama.trim().toLowerCase(), c.id])
        )

        const rows: ParsedRow[] = res.data.map((raw) => {
          const roleRaw = (raw.role || 'murid').trim().toLowerCase()
          const role = roleRaw === 'guru' ? 'guru' : 'murid'
          const identifier = (raw.identifier || raw.nisn || raw.username || '').trim()
          const nama = (raw.nama || '').trim()
          const absenRaw = raw.no_absen ? Number(raw.no_absen) : null
          const className = (raw.kelas || '').trim()
          const classId = className
            ? classByName.get(className.toLowerCase()) ?? null
            : null

          let error: string | undefined
          if (!identifier) error = 'NISN/Username kosong'
          else if (!nama) error = 'Nama kosong'
          else if (role === 'murid' && className && !classId)
            error = `Kelas "${className}" belum ada`

          return {
            role,
            identifier,
            nama,
            no_absen: Number.isFinite(absenRaw) ? absenRaw : null,
            class_id: classId,
            class_name: className,
            valid: !error,
            error,
          }
        })
        setPreview(rows)
        setCredentials([])
        setImportErrors([])
      },
    })
  }

  const runImport = useMutation({
    mutationFn: async () => {
      const validRows = preview.filter((r) => r.valid)
      const { data, error } = await supabase.functions.invoke('admin-bulk-import', {
        body: { rows: validRows },
      })
      if (error) throw error
      return data as {
        credentials: GeneratedCredential[]
        errors: Array<{ row: number; identifier: string; message: string }>
      }
    },
    onSuccess: (data) => {
      setCredentials(data.credentials)
      setImportErrors(data.errors)
      setPreview([])
      qc.invalidateQueries({ queryKey: ['profiles'] })
    },
  })

  const resetPassword = useMutation({
    mutationFn: async (user: Profile) => {
      const { data, error } = await supabase.functions.invoke(
        'admin-reset-password',
        { body: { targetUserId: user.id } }
      )
      if (error) throw error
      return { user, password: (data as { password: string }).password }
    },
    onSuccess: ({ user, password }) => {
      setResetNotice(
        `Password baru untuk ${user.nama} (${user.identifier}): ${password}`
      )
    },
  })

  function downloadCredentialsCsv() {
    const csv = Papa.unparse(credentials)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'kredensial-tisoe.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Layout>
      <div className="space-y-5">
        <div className="no-print">
          <h1 className="text-xl font-bold text-slate-900">Pengguna &amp; Impor CSV</h1>
          <p className="text-sm text-slate-500">
            Format kolom CSV: <code>role, identifier, nama, no_absen, kelas</code>
          </p>
        </div>

        {/* Impor CSV */}
        <Card className="no-print space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-900">Impor Massal Akun</h2>
              <p className="text-xs text-slate-500">
                Password awal dibuat acak dan wajib diganti saat login pertama.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800">
              <Upload className="h-4 w-4" />
              Pilih File CSV
              <input
                type="file"
                accept=".csv"
                className="hidden"
                onChange={handleCsvFile}
              />
            </label>
          </div>

          {preview.length > 0 && (
            <div className="space-y-3">
              <div className="max-h-60 overflow-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="p-2">Peran</th>
                      <th className="p-2">NISN / Username</th>
                      <th className="p-2">Nama</th>
                      <th className="p-2">Absen</th>
                      <th className="p-2">Kelas</th>
                      <th className="p-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.map((r, i) => (
                      <tr key={i} className="border-t border-slate-100">
                        <td className="p-2 uppercase">{r.role}</td>
                        <td className="p-2">{r.identifier}</td>
                        <td className="p-2">{r.nama}</td>
                        <td className="p-2">{r.no_absen ?? '-'}</td>
                        <td className="p-2">{r.class_name || '-'}</td>
                        <td className="p-2">
                          {r.valid ? (
                            <span className="text-brand-700">Valid</span>
                          ) : (
                            <span className="text-red-600">{r.error}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Button
                onClick={() => runImport.mutate()}
                disabled={
                  runImport.isPending || preview.every((r) => !r.valid)
                }
              >
                {runImport.isPending
                  ? 'Mengimpor...'
                  : `Proses ${preview.filter((r) => r.valid).length} Baris Valid`}
              </Button>
            </div>
          )}

          {importErrors.length > 0 && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <p className="font-semibold">Sebagian baris gagal diimpor:</p>
              <ul className="mt-1 list-disc pl-4">
                {importErrors.map((err, i) => (
                  <li key={i}>
                    Baris {err.row} ({err.identifier}): {err.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        {/* Hasil Kredensial untuk Dicetak */}
        {credentials.length > 0 && (
          <Card className="space-y-3">
            <div className="no-print flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold text-slate-900">
                Daftar Kredensial ({credentials.length} akun)
              </h2>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={downloadCredentialsCsv}>
                  <Download className="h-4 w-4" /> Unduh CSV
                </Button>
                <Button size="sm" onClick={() => window.print()}>
                  <Printer className="h-4 w-4" /> Cetak
                </Button>
              </div>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50">
                <tr>
                  <th className="p-2">Peran</th>
                  <th className="p-2">NISN / Username</th>
                  <th className="p-2">Nama</th>
                  <th className="p-2">Password Awal</th>
                </tr>
              </thead>
              <tbody>
                {credentials.map((c, i) => (
                  <tr key={i} className="border-t border-slate-100">
                    <td className="p-2 uppercase">{c.role}</td>
                    <td className="p-2 font-mono">{c.identifier}</td>
                    <td className="p-2">{c.nama}</td>
                    <td className="p-2 font-mono font-semibold">{c.password}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}

        {/* Daftar Pengguna & Reset Password */}
        <Card className="no-print space-y-3">
          <h2 className="font-semibold text-slate-900">
            Daftar Akun ({users.length})
          </h2>
          {resetNotice && (
            <div className="rounded-lg border border-brand-600/30 bg-brand-50 p-3 text-sm font-medium text-brand-800">
              {resetNotice}
            </div>
          )}
          <div className="max-h-96 overflow-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="p-2">Peran</th>
                  <th className="p-2">NISN / Username</th>
                  <th className="p-2">Nama</th>
                  <th className="p-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-t border-slate-100">
                    <td className="p-2 text-xs uppercase text-slate-500">{u.role}</td>
                    <td className="p-2 font-mono text-xs">{u.identifier}</td>
                    <td className="p-2">{u.nama}</td>
                    <td className="p-2 text-right">
                      {u.role !== 'admin' && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => resetPassword.mutate(u)}
                          disabled={resetPassword.isPending}
                        >
                          <KeyRound className="h-3.5 w-3.5" /> Reset Password
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </Layout>
  )
}
