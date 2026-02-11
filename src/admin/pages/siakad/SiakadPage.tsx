/**
 * Halaman utama Custom UI SIAKAD di Admin Strapi
 * Tab: Dashboard, KRS (list + approve/reject), Pengajuan KRS
 */

import React, { useState } from 'react';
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
} from '@strapi/design-system';

const API_BASE = '/api/siakad';

export default function SiakadPage() {
  const [activeTab, setActiveTab] = useState(0);
  return (
    <Box padding={6} background="neutral0">
      <Typography variant="alpha" tag="h1">SIAKAD</Typography>
      <Typography variant="epsilon" textColor="neutral600" style={{ marginTop: 4, marginBottom: 16 }}>
        Kartu Rencana Studi &amp; Nilai
      </Typography>
      <Tabs.Root value={String(activeTab)} onValueChange={(v) => setActiveTab(Number(v))}>
        <Tabs.List>
          <Tabs.Trigger value="0">Dashboard</Tabs.Trigger>
          <Tabs.Trigger value="1">Daftar KRS</Tabs.Trigger>
          <Tabs.Trigger value="2">Pengajuan KRS</Tabs.Trigger>
        </Tabs.List>
        <Box paddingTop={4}>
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
  );
}

function DashboardTab() {
  return (
    <Box>
      <Typography variant="beta">Dashboard</Typography>
      <Box paddingTop={2}>
        <Typography>Gunakan tab <strong>Daftar KRS</strong> untuk melihat dan menyetujui/menolak pengajuan KRS.</Typography>
        <Typography>Gunakan tab <strong>Pengajuan KRS</strong> untuk mengajukan KRS (pilih mahasiswa dan mata kuliah, validasi, lalu submit).</Typography>
        <Typography>Data master (Mahasiswa, Dosen, Mata Kuliah, Nilai, Jadwal) dikelola lewat <strong>Content Manager</strong> di menu sebelah kiri.</Typography>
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

  React.useEffect(() => {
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

  return (
    <Box>
      <Typography variant="beta" style={{ marginBottom: 12 }}>Daftar KRS</Typography>
      <Flex gap={2} marginBottom={4}>
        <TextInput
          placeholder="Tahun Akademik (contoh: 2025)"
          value={filters.tahunAkademik}
          onChange={(e: any) => setFilters((f) => ({ ...f, tahunAkademik: e.target.value }))}
        />
        <SingleSelect
          placeholder="Semester"
          value={filters.semester || null}
          onChange={(v) => setFilters((f) => ({ ...f, semester: v === null ? '' : String(v) }))}
        >
          <SingleSelectOption value="ganjil">Ganjil</SingleSelectOption>
          <SingleSelectOption value="genap">Genap</SingleSelectOption>
        </SingleSelect>
        <SingleSelect
          placeholder="Status"
          value={filters.statusKrs || null}
          onChange={(v) => setFilters((f) => ({ ...f, statusKrs: v === null ? '' : String(v) }))}
        >
          <SingleSelectOption value="pending">Pending</SingleSelectOption>
          <SingleSelectOption value="approved">Approved</SingleSelectOption>
          <SingleSelectOption value="rejected">Rejected</SingleSelectOption>
        </SingleSelect>
        <Button onClick={loadKRS}>Filter</Button>
      </Flex>
      {loading ? (
        <Loader />
      ) : (
        <Table colCount={6} rowCount={Math.max(krsList.length, 1)}>
          <Thead>
            <Tr>
              <Th>Mahasiswa</Th>
              <Th>Mata Kuliah</Th>
              <Th>Tahun / Semester</Th>
              <Th>Status</Th>
              <Th>Tanggal Pengajuan</Th>
              <Th>Aksi</Th>
            </Tr>
          </Thead>
          <Tbody>
            {krsList.map((row: any) => (
              <Tr key={row.id}>
                <Td>{display(row.mahasiswa, 'displayName')}</Td>
                <Td>{display(row.matakuliah, 'nama')}</Td>
                <Td>{row.tahunAkademik} / {row.semester}</Td>
                <Td>{row.statusKrs}</Td>
                <Td>{row.tanggalPengajuan ? new Date(row.tanggalPengajuan).toLocaleDateString('id-ID') : '-'}</Td>
                <Td>
                  {row.statusKrs === 'pending' && (
                    <Flex gap={1}>
                      <Button size="S" variant="default" onClick={() => setApproveModal({ id: row.id, dosenId: '' })}>
                        Setujui
                      </Button>
                      <Button size="S" variant="danger" onClick={() => setRejectModal({ id: row.id, dosenId: '', catatan: '' })}>
                        Tolak
                      </Button>
                    </Flex>
                  )}
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      )}
      {krsList.length === 0 && !loading && <Typography style={{ marginTop: 8 }}>Tidak ada data KRS.</Typography>}

      <Modal.Root open={!!approveModal} onOpenChange={(o) => !o && setApproveModal(null)}>
        <Modal.Content>
          <Modal.Header><Typography fontWeight="bold">Setujui KRS</Typography></Modal.Header>
          <Modal.Body>
            <Typography style={{ marginBottom: 8 }}>ID Dosen yang menyetujui (wajib):</Typography>
            <TextInput
              type="number"
              placeholder="ID Dosen"
              value={approveModal?.dosenId ?? ''}
              onChange={(e: any) => setApproveModal((m) => m ? { ...m, dosenId: e.target.value } : null)}
            />
          </Modal.Body>
          <Modal.Footer>
            <Button variant="tertiary" onClick={() => setApproveModal(null)}>Batal</Button>
            <Button onClick={handleApprove} disabled={!approveModal?.dosenId}>Setujui</Button>
          </Modal.Footer>
        </Modal.Content>
      </Modal.Root>

      <Modal.Root open={!!rejectModal} onOpenChange={(o) => !o && setRejectModal(null)}>
        <Modal.Content>
          <Modal.Header><Typography fontWeight="bold">Tolak KRS</Typography></Modal.Header>
          <Modal.Body>
            <Typography style={{ marginBottom: 8 }}>ID Dosen:</Typography>
            <TextInput
              type="number"
              placeholder="ID Dosen"
              value={rejectModal?.dosenId ?? ''}
              onChange={(e: any) => setRejectModal((m) => m ? { ...m, dosenId: e.target.value } : null)}
              style={{ marginBottom: 12 }}
            />
            <Typography style={{ marginBottom: 8 }}>Catatan (wajib):</Typography>
            <Textarea
              placeholder="Alasan penolakan"
              value={rejectModal?.catatan ?? ''}
              onChange={(e: any) => setRejectModal((m) => m ? { ...m, catatan: e.target.value } : null)}
            />
          </Modal.Body>
          <Modal.Footer>
            <Button variant="tertiary" onClick={() => setRejectModal(null)}>Batal</Button>
            <Button variant="danger" onClick={handleReject} disabled={!rejectModal?.catatan?.trim()}>Tolak</Button>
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
      toggleNotification({ type: 'warning', message: 'Isi Mahasiswa ID, Tahun Akademik, Semester, dan minimal 1 Mata Kuliah ID' });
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
    <Box>
      <Typography variant="beta" style={{ marginBottom: 12 }}>Pengajuan KRS</Typography>
      <Box marginBottom={3}>
        <Typography style={{ marginBottom: 4 }}>Mahasiswa ID (wajib)</Typography>
        <TextInput type="number" placeholder="ID Mahasiswa" value={mahasiswaId} onChange={(e: any) => setMahasiswaId(e.target.value)} />
      </Box>
      <Box marginBottom={3}>
        <Typography style={{ marginBottom: 4 }}>Tahun Akademik (contoh: 2025)</Typography>
        <TextInput placeholder="2025" value={tahunAkademik} onChange={(e: any) => setTahunAkademik(e.target.value)} />
      </Box>
      <Box marginBottom={3}>
        <Typography style={{ marginBottom: 4 }}>Semester</Typography>
        <SingleSelect value={semester} onChange={(v) => setSemester((v === null ? 'ganjil' : v) as 'ganjil' | 'genap')}>
          <SingleSelectOption value="ganjil">Ganjil</SingleSelectOption>
          <SingleSelectOption value="genap">Genap</SingleSelectOption>
        </SingleSelect>
      </Box>
      <Box marginBottom={3}>
        <Typography style={{ marginBottom: 4 }}>Mata Kuliah IDs (dipisah koma atau spasi)</Typography>
        <TextInput placeholder="1, 2, 3" value={matakuliahIds} onChange={(e: any) => setMatakuliahIds(e.target.value)} />
      </Box>
      <Flex gap={2}>
        <Button onClick={handleValidate} loading={validating}>Validasi</Button>
        <Button variant="default" onClick={handleSubmit} loading={submitting}>Ajukan KRS</Button>
      </Flex>
      {validationResult && (
        <Box marginTop={4} padding={3} background="neutral100" borderRadius="4px">
          <Typography fontWeight="bold">Hasil Validasi</Typography>
          <Typography>Valid: {validationResult.valid ? 'Ya' : 'Tidak'}</Typography>
          {validationResult.errors?.length > 0 && (
            <Typography textColor="danger600">Error: {validationResult.errors.join('; ')}</Typography>
          )}
          {validationResult.warnings?.length > 0 && (
            <Typography textColor="warning600">Peringatan: {validationResult.warnings.join('; ')}</Typography>
          )}
          {validationResult.summary && (
            <Typography>Total SKS: {validationResult.summary.totalSksAmbil} / Batas: {validationResult.summary.batasSks}</Typography>
          )}
        </Box>
      )}
    </Box>
  );
}
