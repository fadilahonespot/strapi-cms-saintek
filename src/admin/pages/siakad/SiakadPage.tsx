/**
 * Halaman utama Custom UI SIAKAD di Admin Strapi
 * Premium Dashboard & KRS Management
 */

import React, { useState, useEffect } from 'react';
import { useFetchClient, useNotification } from '@strapi/strapi/admin';
import {
  Box,
  Typography,
  Tabs,
  Table,
  Thead,
  Tr,
  Th,
  Tbody,
  Td,
  Button,
  TextInput,
  Flex,
  SingleSelect,
  SingleSelectOption,
  Modal,
  Textarea,
  Loader,
  Status,
  Divider,
  Field,
} from '@strapi/design-system';
import {
  User,
  Book,
  Check,
  Clock,
  Briefcase,
  Monitor
} from '@strapi/icons';

const API_BASE = '/api/siakad';

export default function SiakadPage() {
  const [activeTab, setActiveTab] = useState(0);

  return (
    <Box padding={8} background="neutral0">
      <Flex direction="column" alignItems="flex-start" gap={2}>
        <Typography variant="alpha" tag="h1" fontWeight="bold">SIAKAD COMMAND CENTER</Typography>
        <Typography variant="epsilon" textColor="neutral600">
          Pusat Kontrol Akademik &amp; Administrasi Mahasiswa
        </Typography>
      </Flex>

      <Box marginTop={6}>
        <Tabs.Root value={String(activeTab)} onValueChange={(v) => setActiveTab(Number(v))}>
          <Tabs.List>
            <Tabs.Trigger value="0">Dashboard Overview</Tabs.Trigger>
            <Tabs.Trigger value="1">Validasi &amp; Approval KRS</Tabs.Trigger>
            <Tabs.Trigger value="2">Operator Input KRS</Tabs.Trigger>
          </Tabs.List>
          <Box paddingTop={6}>
            <Tabs.Content value="0">
              <DashboardTab />
            </Tabs.Content>
            <Tabs.Content value="1">
              <KRSListTab />
            </Tabs.Content>
            <Tabs.Content value="2">
              <PengajuanKRSTab />
            </Tabs.Content>
          </Box>
        </Tabs.Root>
      </Box>
    </Box>
  );
}

function StatCard({ title, value, icon: Icon, color, subtitle }: any) {
  return (
    <Box
      padding={5}
      shadow="tableShadow"
      background="neutral0"
      borderRadius="4px"
      borderStyle="solid"
      borderWidth="1px"
      borderColor="neutral150"
      height="100%"
    >
      <Flex gap={4} alignItems="center">
        <Box
          padding={3}
          background={`${color}100`}
          borderRadius="50%"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon width="24px" height="24px" color={`${color}600`} />
        </Box>
        <Flex direction="column" alignItems="flex-start">
          <Typography textColor="neutral600" variant="sigma" fontWeight="bold">{title}</Typography>
          <Typography variant="alpha" fontWeight="bold">{value}</Typography>
          {subtitle && <Typography variant="pi" textColor="neutral500">{subtitle}</Typography>}
        </Flex>
      </Flex>
    </Box>
  );
}

function DashboardTab() {
  const { get } = useFetchClient();
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchStats() {
      try {
        const res = await get(`${API_BASE}/dashboard/stats`);
        setStats(res.data?.data);
      } catch (e) {
        console.error('Gagal memuat statistik');
      } finally {
        setLoading(false);
      }
    }
    fetchStats();
  }, []);

  if (loading) return <Loader>Memuat data statistik...</Loader>;

  return (
    <Box>
      <Flex gap={4} wrap="wrap">
        <Box flex="1 1 200px">
          <StatCard
            title="TOTAL MAHASISWA"
            value={stats?.mahasiswa || 0}
            icon={User}
            color="primary"
            subtitle="Mahasiswa Aktif Terdaftar"
          />
        </Box>
        <Box flex="1 1 200px">
          <StatCard
            title="TOTAL DOSEN"
            value={stats?.dosen || 0}
            icon={Briefcase}
            color="success"
            subtitle="Tenaga Pendidik Aktif"
          />
        </Box>
        <Box flex="1 1 200px">
          <StatCard
            title="ANTREAN KRS"
            value={stats?.pendingKRS || 0}
            icon={Clock}
            color="warning"
            subtitle="Menunggu Persetujuan"
          />
        </Box>
        <Box flex="1 1 200px">
          <StatCard
            title="MATA KULIAH"
            value={stats?.matakuliah || 0}
            icon={Book}
            color="secondary"
            subtitle="Kurikulum Berjalan"
          />
        </Box>
      </Flex>

      <Box marginTop={8} padding={6} background="neutral100" borderRadius="4px">
        <Typography variant="beta">Informasi Sistem</Typography>
        <Box marginTop={4}>
          <Typography variant="epsilon">
            Gunakan tab <strong>Validasi &amp; Approval KRS</strong> untuk memproses pengajuan mahasiswa yang berstatus
            <Status variant="warning" size="S" marginInline={1} paddingInline={2}>pending</Status>.
          </Typography>
          <Box marginTop={2}>
            <Typography variant="epsilon">
              Gunakan tab <strong>Operator Input KRS</strong> untuk melakukan pengisian kartu studi secara manual (Operator Mode).
            </Typography>
          </Box>
          <Box marginTop={2}>
            <Typography variant="epsilon">
              Manajemen Data Master (User, Roles, Dokumen) tetap dilakukan melalui menu <strong>Content Manager</strong>.
            </Typography>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}

function KRSListTab() {
  const { get, post } = useFetchClient();
  const { toggleNotification } = useNotification();
  const [krsList, setKrsList] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({ tahunAkademik: '', semester: '', statusKrs: '' });
  const [approveModal, setApproveModal] = useState<{ id: number; dosenId: string } | null>(null);
  const [rejectModal, setRejectModal] = useState<{ id: number; dosenId: string; catatan: string } | null>(null);

  const loadKRS = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.tahunAkademik) params.set('tahunAkademik', filters.tahunAkademik);
      if (filters.semester) params.set('semester', filters.semester);
      if (filters.statusKrs) params.set('statusKrs', filters.statusKrs);
      const res = await get(`${API_BASE}/krs?${params.toString()}`);
      setKrsList(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch (e: any) {
      toggleNotification({ type: 'danger', message: e?.message || 'Gagal memuat KRS' });
      setKrsList([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadKRS();
  }, []);

  const handleApprove = async () => {
    if (!approveModal) return;
    try {
      await post(`${API_BASE}/krs/${approveModal.id}/approve`, { dosenId: Number(approveModal.dosenId) });
      toggleNotification({ type: 'success', message: 'KRS disetujui' });
      setApproveModal(null);
      loadKRS();
    } catch (e: any) {
      toggleNotification({ type: 'danger', message: e?.message || 'Gagal menyetujui' });
    }
  };

  const handleReject = async () => {
    if (!rejectModal || !rejectModal.catatan?.trim()) {
      toggleNotification({ type: 'warning', message: 'Catatan wajib diisi' });
      return;
    }
    try {
      await post(`${API_BASE}/krs/${rejectModal.id}/reject`, {
        dosenId: Number(rejectModal.dosenId),
        catatan: rejectModal.catatan,
      });
      toggleNotification({ type: 'success', message: 'KRS ditolak' });
      setRejectModal(null);
      loadKRS();
    } catch (e: any) {
      toggleNotification({ type: 'danger', message: e?.message || 'Gagal menolak' });
    }
  };

  const display = (obj: any, key: string) => {
    const v = obj?.[key];
    if (v && typeof v === 'object' && (v.displayName ?? v.nama ?? v.nim)) return v.displayName ?? v.nama ?? v.nim;
    return v ?? '-';
  };

  const getStatusVariant = (status: string) => {
    switch (status) {
      case 'approved': return 'success';
      case 'rejected': return 'danger';
      case 'pending': return 'warning';
      default: return 'neutral';
    }
  };

  return (
    <Box>
      <Flex justifyContent="space-between" alignItems="center" marginBottom={4}>
        <Typography variant="beta">Daftar Pengajuan KRS</Typography>
        <Button onClick={loadKRS} variant="secondary" startIcon={<Monitor />}>Refresh Data</Button>
      </Flex>

      <Flex gap={2} marginBottom={6} background="neutral100" padding={4} borderRadius="4px">
        <Field.Root>
          <Field.Label>Tahun Akademik</Field.Label>
          <TextInput
            placeholder="Tahun Akademik (contoh: 2024/2025)"
            value={filters.tahunAkademik}
            onChange={(e: any) => setFilters((f) => ({ ...f, tahunAkademik: e.target.value }))}
          />
        </Field.Root>
        <Field.Root>
          <Field.Label>Semester</Field.Label>
          <SingleSelect
            placeholder="Pilih Semester"
            value={filters.semester || null}
            onChange={(v: any) => setFilters((f: any) => ({ ...f, semester: v === null ? '' : String(v) }))}
          >
            <SingleSelectOption value="ganjil">Ganjil</SingleSelectOption>
            <SingleSelectOption value="genap">Genap</SingleSelectOption>
          </SingleSelect>
        </Field.Root>
        <Field.Root>
          <Field.Label>Status Approval</Field.Label>
          <SingleSelect
            placeholder="Pilih Status"
            value={filters.statusKrs || null}
            onChange={(v: any) => setFilters((f: any) => ({ ...f, statusKrs: v === null ? '' : String(v) }))}
          >
            <SingleSelectOption value="pending">Pending</SingleSelectOption>
            <SingleSelectOption value="approved">Approved</SingleSelectOption>
            <SingleSelectOption value="rejected">Rejected</SingleSelectOption>
          </SingleSelect>
        </Field.Root>
        <Box paddingTop={6}>
          <Button onClick={loadKRS} variant="default">Terapkan Filter</Button>
        </Box>
      </Flex>

      {loading ? (
        <Loader />
      ) : (
        <Table colCount={6} rowCount={Math.max(krsList.length, 1)}>
          <Thead>
            <Tr>
              <Th><Typography variant="sigma">Mahasiswa</Typography></Th>
              <Th><Typography variant="sigma">Mata Kuliah</Typography></Th>
              <Th><Typography variant="sigma">Tahun / Semester</Typography></Th>
              <Th><Typography variant="sigma">Status</Typography></Th>
              <Th><Typography variant="sigma">Tanggal Pengajuan</Typography></Th>
              <Th><Typography variant="sigma">Aksi</Typography></Th>
            </Tr>
          </Thead>
          <Tbody>
            {krsList.map((row: any) => (
              <Tr key={row.id}>
                <Td><Typography textColor="neutral800">{display(row.mahasiswa, 'displayName')}</Typography></Td>
                <Td><Typography textColor="neutral800">{display(row.matakuliah, 'nama')}</Typography></Td>
                <Td><Typography textColor="neutral800">{row.tahunAkademik} / {row.semester}</Typography></Td>
                <Td>
                  <Status variant={getStatusVariant(row.statusKrs)} size="S">
                    <Typography>{row.statusKrs?.toUpperCase()}</Typography>
                  </Status>
                </Td>
                <Td><Typography textColor="neutral800">{row.tanggalPengajuan ? new Date(row.tanggalPengajuan).toLocaleDateString('id-ID') : '-'}</Typography></Td>
                <Td>
                  {row.statusKrs === 'pending' && (
                    <Flex gap={2}>
                      <Button size="S" variant="success-light" startIcon={<Check />} onClick={() => setApproveModal({ id: row.id, dosenId: '' })}>
                        Approve
                      </Button>
                      <Button size="S" variant="danger-light" onClick={() => setRejectModal({ id: row.id, dosenId: '', catatan: '' })}>
                        Reject
                      </Button>
                    </Flex>
                  )}
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      )}
      {krsList.length === 0 && !loading && (
        <Box padding={8} background="neutral100" style={{ display: 'flex', justifyContent: 'center' }}>
          <Typography textColor="neutral600">Tidak ada pengajuan KRS yang ditemukan untuk filter ini.</Typography>
        </Box>
      )}

      <Modal.Root open={!!approveModal} onOpenChange={(o) => !o && setApproveModal(null)}>
        <Modal.Content>
          <Modal.Header><Typography fontWeight="bold">Konfirmasi Persetujuan KRS</Typography></Modal.Header>
          <Modal.Body>
            <Box padding={2}>
              <Field.Root>
                <Field.Label>ID Dosen Pembimbing</Field.Label>
                <TextInput
                  type="number"
                  placeholder="Database ID Dosen"
                  value={approveModal?.dosenId ?? ''}
                  onChange={(e: any) => setApproveModal((m) => m ? { ...m, dosenId: e.target.value } : null)}
                />
              </Field.Root>
            </Box>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="tertiary" onClick={() => setApproveModal(null)}>Batal</Button>
            <Button onClick={handleApprove} disabled={!approveModal?.dosenId} startIcon={<Check />}>Setujui Sekarang</Button>
          </Modal.Footer>
        </Modal.Content>
      </Modal.Root>

      <Modal.Root open={!!rejectModal} onOpenChange={(o) => !o && setRejectModal(null)}>
        <Modal.Content>
          <Modal.Header><Typography fontWeight="bold">Penolakan Pengajuan KRS</Typography></Modal.Header>
          <Modal.Body>
            <Box padding={2}>
              <Box marginBottom={4}>
                <Field.Root>
                  <Field.Label>ID Dosen Pembimbing</Field.Label>
                  <TextInput
                    type="number"
                    placeholder="ID Dosen"
                    value={rejectModal?.dosenId ?? ''}
                    onChange={(e: any) => setRejectModal((m) => m ? { ...m, dosenId: e.target.value } : null)}
                  />
                </Field.Root>
              </Box>
              <Field.Root required>
                <Field.Label>Alasan Penolakan (Catatan Mahasiswa)</Field.Label>
                <Textarea
                  placeholder="Contoh: SKS melampaui batas atau prasyarat belum terpenuhi"
                  value={rejectModal?.catatan ?? ''}
                  onChange={(e: any) => setRejectModal((m) => m ? { ...m, catatan: e.target.value } : null)}
                />
              </Field.Root>
            </Box>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="tertiary" onClick={() => setRejectModal(null)}>Batal</Button>
            <Button variant="danger" onClick={handleReject} disabled={!rejectModal?.catatan?.trim()}>Kirim Penolakan</Button>
          </Modal.Footer>
        </Modal.Content>
      </Modal.Root>
    </Box>
  );
}

function PengajuanKRSTab() {
  const { post } = useFetchClient();
  const { toggleNotification } = useNotification();
  const [mahasiswaId, setMahasiswaId] = useState('');
  const [tahunAkademik, setTahunAkademik] = useState('');
  const [semester, setSemester] = useState<'ganjil' | 'genap'>('ganjil');
  const [matakuliahIds, setMatakuliahIds] = useState('');
  const [validating, setValidating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [validationResult, setValidationResult] = useState<any>(null);

  const handleValidate = async () => {
    const ids = matakuliahIds.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
    if (!mahasiswaId || ids.length === 0 || !tahunAkademik || !semester) {
      toggleNotification({ type: 'warning', message: 'Lengkapi Mahasiswa ID, Tahun, Semester, dan MK IDs' });
      return;
    }
    setValidating(true);
    setValidationResult(null);
    try {
      const res = await post(`${API_BASE}/krs/validate`, {
        mahasiswaId: Number(mahasiswaId),
        matakuliahIds: ids.map(Number),
        tahunAkademik,
        semester,
      });
      setValidationResult(res.data?.data);
    } catch (e: any) {
      toggleNotification({ type: 'danger', message: e?.message || 'Validasi gagal' });
    } finally {
      setValidating(false);
    }
  };

  const handleSubmit = async () => {
    const ids = matakuliahIds.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
    if (!mahasiswaId || ids.length === 0 || !tahunAkademik || !semester) {
      toggleNotification({ type: 'warning', message: 'Lengkapi semua field' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await post(`${API_BASE}/krs/ajukan`, {
        mahasiswaId: Number(mahasiswaId),
        matakuliahIds: ids.map(Number),
        tahunAkademik,
        semester,
      });
      const data = res.data?.data;
      if (data?.success) {
        toggleNotification({ type: 'success', message: `KRS berhasil diajukan (${data.krsEntries?.length ?? 0} mata kuliah)` });
        setMatakuliahIds('');
        setValidationResult(null);
      } else {
        toggleNotification({ type: 'danger', message: (data?.errors || ['Gagal']).join(', ') });
      }
    } catch (e: any) {
      toggleNotification({ type: 'danger', message: e?.message || 'Pengajuan gagal' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box padding={6} shadow="filterShadow" background="neutral0" borderRadius="4px">
      <Typography variant="beta" style={{ marginBottom: 24 }}>Form Operator: Pengajuan KRS Manual</Typography>

      <Flex gap={5} wrap="wrap">
        <Box flex="1 1 45%">
          <Field.Root required>
            <Field.Label>ID Mahasiswa</Field.Label>
            <TextInput
              placeholder="Masukkan ID Database"
              type="number"
              value={mahasiswaId}
              onChange={(e: any) => setMahasiswaId(e.target.value)}
            />
          </Field.Root>
        </Box>
        <Box flex="1 1 20%">
          <Field.Root required>
            <Field.Label>Tahun Akademik</Field.Label>
            <TextInput
              placeholder="Contoh: 2024/2025"
              value={tahunAkademik}
              onChange={(e: any) => setTahunAkademik(e.target.value)}
            />
          </Field.Root>
        </Box>
        <Box flex="1 1 20%">
          <Field.Root>
            <Field.Label>Semester</Field.Label>
            <SingleSelect
              value={semester}
              onChange={(v: any) => setSemester((v === null ? 'ganjil' : v) as 'ganjil' | 'genap')}
            >
              <SingleSelectOption value="ganjil">Ganjil</SingleSelectOption>
              <SingleSelectOption value="genap">Genap</SingleSelectOption>
            </SingleSelect>
          </Field.Root>
        </Box>
        <Box flex="1 1 100%">
          <Field.Root required>
            <Field.Label>Mata Kuliah IDs</Field.Label>
            <TextInput
              placeholder="Masukkan ID mata kuliah, pisahkan dengan koma (contoh: 4, 12, 18)"
              value={matakuliahIds}
              onChange={(e: any) => setMatakuliahIds(e.target.value)}
            />
          </Field.Root>
        </Box>
      </Flex>

      <Flex gap={3} marginTop={6}>
        <Button onClick={handleValidate} loading={validating} variant="secondary" startIcon={<Monitor />}>Cek Validasi</Button>
        <Button onClick={handleSubmit} loading={submitting} startIcon={<Check />}>Simpan KRS</Button>
      </Flex>

      {validationResult && (
        <Box marginTop={6} padding={5} background={validationResult.valid ? "success100" : "danger100"} borderRadius="4px" borderStyle="solid" borderWidth="1px" borderColor={validationResult.valid ? "success200" : "danger200"}>
          <Flex gap={2} direction="column" alignItems="flex-start">
            <Typography variant="delta" fontWeight="bold" textColor={validationResult.valid ? "success600" : "danger600"}>
              {validationResult.valid ? "VALIDASI BERHASIL" : "VALIDASI GAGAL"}
            </Typography>
            <Divider />
            <Box marginTop={2}>
              {validationResult.errors?.length > 0 && (
                <Box marginBottom={2}>
                  <Typography fontWeight="bold" textColor="danger700">Errors:</Typography>
                  {validationResult.errors.map((err: string, i: number) => (
                    <Typography key={i} tag="p" textColor="danger600">- {err}</Typography>
                  ))}
                </Box>
              )}
              {validationResult.summary && (
                <Box>
                  <Typography variant="epsilon">Ringkasan Beban Studi:</Typography>
                  <Typography variant="beta" fontWeight="bold">
                    {validationResult.summary.totalSksAmbil} / {validationResult.summary.batasSks} SKS
                  </Typography>
                </Box>
              )}
            </Box>
          </Flex>
        </Box>
      )}
    </Box>
  );
}
