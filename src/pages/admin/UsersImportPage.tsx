import { useState, type ChangeEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Papa from 'papaparse'
import { Download, KeyRound, Printer, Upload } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Layout } from '@/components/Layout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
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
          else if (role === 'murid' && !className) error = 'Kelas wajib diisi untuk murid'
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
      <div className="space-y-6">
        <div className="no-print">
          <h1 className="text-base font-bold text-foreground">Pengguna &amp; Impor CSV</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Format kolom CSV: <code>role, identifier, nama, no_absen, kelas</code>. Kolom{' '}
            <code>kelas</code> wajib untuk murid dan harus sudah dibuat di Master Data.
          </p>
        </div>

        <Card className="no-print">
          <CardContent className="space-y-4 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xs font-semibold text-foreground">Impor Massal Akun</h2>
                <p className="text-[11px] text-muted-foreground">
                  Password awal dibuat acak dan wajib diganti saat login pertama.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[3px] bg-black px-3 py-1.5 text-xs font-medium text-white hover:bg-gray-800 transition-colors">
                <Upload className="h-3.5 w-3.5" />
                <span>Pilih File CSV</span>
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
                <div className="max-h-60 overflow-auto rounded-[3px] border border-border">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-b border-border hover:bg-transparent">
                        <TableHead className="text-xs">Peran</TableHead>
                        <TableHead className="text-xs">NISN / Username</TableHead>
                        <TableHead className="text-xs">Nama</TableHead>
                        <TableHead className="text-xs">Absen</TableHead>
                        <TableHead className="text-xs">Kelas</TableHead>
                        <TableHead className="text-xs">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {preview.map((r, i) => (
                        <TableRow key={i} className="border-b border-border hover:bg-muted/30">
                          <TableCell className="text-xs uppercase">{r.role}</TableCell>
                          <TableCell className="text-xs font-mono">{r.identifier}</TableCell>
                          <TableCell className="text-xs font-semibold">{r.nama}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">{r.no_absen ?? '-'}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">{r.class_name || '-'}</TableCell>
                          <TableCell className="text-xs">
                            {r.valid ? (
                              <Badge variant="secondary" className="rounded-[2px] font-normal text-[10px] py-0 px-1.5">Valid</Badge>
                            ) : (
                              <span className="text-[11px] text-destructive">{r.error}</span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <Button
                  size="sm"
                  className="rounded-[3px]"
                  onClick={() => runImport.mutate()}
                  disabled={runImport.isPending || preview.every((r) => !r.valid)}
                >
                  {runImport.isPending
                    ? 'Mengimpor...'
                    : `Proses ${preview.filter((r) => r.valid).length} Baris Valid`}
                </Button>
              </div>
            )}

            {importErrors.length > 0 && (
              <div className="rounded-[3px] border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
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
          </CardContent>
        </Card>

        {credentials.length > 0 && (
          <Card>
            <CardHeader className="no-print flex flex-row flex-wrap items-center justify-between gap-2 py-3 px-4 border-b border-border">
              <CardTitle className="text-xs">
                Daftar Kredensial ({credentials.length} akun)
              </CardTitle>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={downloadCredentialsCsv} className="rounded-[2px]">
                  <Download className="h-3.5 w-3.5 mr-1" /> Unduh CSV
                </Button>
                <Button size="sm" onClick={() => window.print()} className="rounded-[2px]">
                  <Printer className="h-3.5 w-3.5 mr-1" /> Cetak
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-border hover:bg-transparent">
                    <TableHead className="text-xs">Peran</TableHead>
                    <TableHead className="text-xs">NISN / Username</TableHead>
                    <TableHead className="text-xs">Nama</TableHead>
                    <TableHead className="text-xs">Password Awal</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {credentials.map((c, i) => (
                    <TableRow key={i} className="border-b border-border hover:bg-muted/30">
                      <TableCell className="text-xs uppercase">{c.role}</TableCell>
                      <TableCell className="text-xs font-mono">{c.identifier}</TableCell>
                      <TableCell className="text-xs font-semibold">{c.nama}</TableCell>
                      <TableCell className="text-xs font-mono font-semibold">{c.password}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        <Card className="no-print">
          <CardHeader className="py-3 px-4 border-b border-border">
            <CardTitle className="text-xs">Daftar Akun Terdaftar ({users.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 p-4">
            {resetNotice && (
              <div className="rounded-[3px] border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800">
                {resetNotice}
              </div>
            )}
            <div className="max-h-96 overflow-auto rounded-[3px] border border-border">
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-border hover:bg-transparent">
                    <TableHead className="text-xs">Peran</TableHead>
                    <TableHead className="text-xs">NISN / Username</TableHead>
                    <TableHead className="text-xs">Nama</TableHead>
                    <TableHead className="text-right text-xs">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((u) => (
                    <TableRow key={u.id} className="border-b border-border hover:bg-muted/30">
                      <TableCell className="text-xs">
                        <Badge variant="secondary" className="rounded-[2px] font-normal uppercase text-[10px] py-0 px-1.5">
                          {u.role}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs">{u.identifier}</TableCell>
                      <TableCell>{u.nama}</TableCell>
                      <TableCell className="text-right">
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
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  )
}
