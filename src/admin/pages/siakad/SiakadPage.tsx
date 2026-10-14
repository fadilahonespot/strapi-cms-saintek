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
  Checkbox,
  ProgressBar,
  Tooltip,
} from '@strapi/design-system';
import {
  User,
  Book,
  Check,
  Clock,
  Briefcase,
  Monitor,
  ArrowRight,
  Plus,
  Cog,
  Search,
  Calendar,
  Cross,
  Download,
} from '@strapi/icons';

const API_BASE = '/api/siakad';

// Simple Pie Chart Component using SVG
function PieChart({ data, title }: { data: { label: string, value: number, color: string }[], title: string }) {
  const total = data.reduce((acc, d) => acc + d.value, 0);
  let currentAngle = 0;

  if (total === 0) return null;

  return (
    <Box padding={5} background="neutral0" shadow="filterShadow" borderRadius="4px" borderStyle="solid" borderWidth="1px" borderColor="neutral150">
      <Typography variant="beta" marginBottom={4} style={{ display: 'block', marginBottom: '16px' }}>{title}</Typography>
      <Flex gap={8} alignItems="center" wrap="wrap">
        <Box padding={2}>
          <svg width="120" height="120" viewBox="0 0 100 100">
            {data.map((d, i) => {
              const percentage = (d.value / total) * 100;
              const x = Math.cos(2 * Math.PI * currentAngle / 100);
              const y = Math.sin(2 * Math.PI * currentAngle / 100);
              currentAngle += percentage;
              const x2 = Math.cos(2 * Math.PI * currentAngle / 100);
              const y2 = Math.sin(2 * Math.PI * currentAngle / 100);

              const largeArcFlag = percentage > 50 ? 1 : 0;
              const pathData = `M 50 50 L ${50 + 40 * x} ${50 + 40 * y} A 40 40 0 ${largeArcFlag} 1 ${50 + 40 * x2} ${50 + 40 * y2} Z`;

              return <path key={i} d={pathData} fill={d.color} stroke="white" strokeWidth="0.5" />;
            })}
            <circle cx="50" cy="50" r="22" fill="white" />
            <text x="50" y="55" fontSize="10" textAnchor="middle" fill="#666" fontWeight="bold">
              {total}
            </text>
          </svg>
        </Box>
        <Flex direction="column" alignItems="flex-start" gap={2}>
          {data.map((d, i) => (
            <Flex key={i} gap={2} alignItems="center">
              <Box width="10px" height="10px" background={d.color} borderRadius="50%" />
              <Typography variant="pi">{d.label}: </Typography>
              <Typography variant="pi" fontWeight="bold">{d.value} ({Math.round((d.value / total) * 100)}%)</Typography>
            </Flex>
          ))}
        </Flex>
      </Flex>
    </Box>
  );
}

export default function SiakadPage() {
  const [activeTab, setActiveTab] = useState(0);
  const [systemConfig, setSystemConfig] = useState<{ tahunAkademik: string, semester: string } | null>(null);
  const [prodiList, setProdiList] = useState<any[]>([]);
  const { get } = useFetchClient();

  // Load system config and prodi list once
  useEffect(() => {
    const init = async () => {
      try {
        const configRes = await get(`${API_BASE}/config/tahun-akademik`);
        setSystemConfig(configRes.data?.data);

        // Gunakan endpoint internal siakad yang sudah diperbaiki
        const prodiRes = await get(`${API_BASE}/nilai/programs`);
        const prodiData = prodiRes.data?.data || prodiRes.data || [];

        // Pastikan mapping field aman (documentId dan name)
        const normalized = (Array.isArray(prodiData) ? prodiData : []).map((p: any) => ({
          documentId: p.documentId || p.id,
          name: p.name || p.nama || '-'
        }));

        setProdiList(normalized);
      } catch (err) {
        console.error('Init SiakadPage error:', err);
      }
    };
    init();
  }, []);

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
            <Tabs.Trigger value="0" onClick={() => setActiveTab(0)}>Dashboard Overview</Tabs.Trigger>
            <Tabs.Trigger value="1" onClick={() => setActiveTab(1)}>Validasi &amp; Approval KRS</Tabs.Trigger>
            <Tabs.Trigger value="2" onClick={() => setActiveTab(2)}>Operator Input KRS</Tabs.Trigger>
            <Tabs.Trigger value="3" onClick={() => setActiveTab(3)}>Monitoring Jadwal</Tabs.Trigger>
            <Tabs.Trigger value="4" onClick={() => setActiveTab(4)}>Monitoring Hasil Nilai</Tabs.Trigger>
          </Tabs.List>
          <Box paddingTop={6}>
            <Tabs.Content value="0">
              <DashboardTab globalConfig={systemConfig} />
            </Tabs.Content>
            <Tabs.Content value="1">
              <KRSListTab globalConfig={systemConfig} />
            </Tabs.Content>
            <Tabs.Content value="2">
              <PengajuanKRSTab globalConfig={systemConfig} />
            </Tabs.Content>
            <Tabs.Content value="3">
              <MonitoringJadwalTab globalConfig={systemConfig} prodiList={prodiList} />
            </Tabs.Content>
            <Tabs.Content value="4">
              <MonitoringNilaiTab globalConfig={systemConfig} prodiList={prodiList} />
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

function DashboardTab({ globalConfig }: { globalConfig: any }) {
  const { get } = useFetchClient();
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResult, setSearchResult] = useState<any>(null);
  const [searching, setSearching] = useState(false);

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    setSearchResult(null);
    try {
      const res = await get(`${API_BASE}/mahasiswa/by-nim/${searchQuery}`);
      setSearchResult(res.data?.data);
    } catch (e) {
      setSearchResult({ error: 'Mahasiswa tidak ditemukan' });
    } finally {
      setSearching(false);
    }
  };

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

  const display = (obj: any, key: string) => {
    const v = obj?.[key];
    if (v && typeof v === 'object' && (v.displayName ?? v.nama ?? v.nim)) return v.displayName ?? v.nama ?? v.nim;
    return v ?? '-';
  };

  return (
    <Box>
      {/* Real-time Academic Context */}
      <Box padding={4} marginBottom={6} background="primary100" borderRadius="4px" borderStyle="solid" borderWidth="1px" borderColor="primary200">
        <Flex justifyContent="space-between">
          <Flex gap={4}>
            <Box padding={2} background="primary200" borderRadius="50%">
              <Calendar width="20px" height="20px" color="primary600" />
            </Box>
            <Flex direction="column" alignItems="flex-start">
              <Typography variant="sigma" textColor="primary700">PERIODE AKTIF SISTEM</Typography>
              <Typography variant="beta" fontWeight="bold" textColor="primary800">
                Tahun Akademik {stats?.currentSemester?.tahunAkademik || globalConfig?.tahunAkademik || '-'} - Semester {(stats?.currentSemester?.semester || globalConfig?.semester || '-').toUpperCase()}
              </Typography>
            </Flex>
          </Flex>
          <Button variant="tertiary" startIcon={<Cog />} onClick={() => window.open('/admin/content-manager/single-types/plugin::siakad.konfigurasi-semester', '_blank')}>
            Konfigurasi Kalender
          </Button>
        </Flex>
      </Box>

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

      <Box marginTop={8} padding={6} background="neutral100" borderRadius="4px" borderStyle="dashed" borderWidth="1px" borderColor="neutral300">
        <Typography variant="beta" style={{ marginBottom: 16 }}>Pencarian Cepat Mahasiswa</Typography>
        <Flex gap={4} alignItems="flex-end">
          <Box flex="1">
            <Field.Root>
              <Field.Label>Masukkan NIM Mahasiswa</Field.Label>
              <TextInput
                placeholder="Contoh: 1121001"
                value={searchQuery}
                onChange={(e: any) => setSearchQuery(e.target.value)}
                startAction={<Search />}
                onKeyDown={(e: any) => e.key === 'Enter' && handleSearch()}
              />
            </Field.Root>
          </Box>
          <Button onClick={handleSearch} loading={searching} startIcon={<Search />}>Cari Profil</Button>
        </Flex>

        {searchResult && (
          <Box marginTop={6} padding={4} background="neutral0" borderRadius="4px" shadow="tableShadow">
            {searchResult.error ? (
              <Typography textColor="danger600">{searchResult.error}</Typography>
            ) : (
              <Flex justifyContent="space-between">
                <Flex gap={6}>
                  <Box padding={4} background="primary100" borderRadius="4px">
                    <User width="32px" height="32px" color="primary600" />
                  </Box>
                  <Flex direction="column" alignItems="flex-start" gap={1}>
                    <Typography variant="beta" fontWeight="bold">{searchResult.displayName}</Typography>
                    <Typography variant="pi" textColor="neutral600">NIM: {searchResult.nim} | Prodi: {display(searchResult.program, 'name')}</Typography>
                    <Flex gap={2} marginTop={1}>
                      <Status variant="success" size="S">Semester {searchResult.semesterAktif}</Status>
                      <Status variant="secondary" size="S">IPK: {searchResult.ipk || '0.00'}</Status>
                    </Flex>
                  </Flex>
                </Flex>
                <Button variant="tertiary" endIcon={<ArrowRight />} onClick={() => window.open(`/admin/content-manager/collection-types/plugin::siakad.mahasiswa/${searchResult.documentId}`, '_blank')}>
                  Lihat Detail Lengkap
                </Button>
              </Flex>
            )}
          </Box>
        )}
      </Box>

      {/* Strategic Oversight: EWS & Grade Compliance - Compact Redesign */}
      <Box marginTop={8}>
        <Flex gap={6} alignItems="stretch" wrap="wrap">
          {/* EWS Section - Compact Table */}
          <Box flex="1 1 500px">
            <Box padding={4} background="neutral0" borderRadius="4px" borderStyle="solid" borderWidth="1px" borderColor="danger200" height="100%" shadow="filterShadow">
              <Flex gap={2} marginBottom={4} alignItems="center">
                <Box padding={1} background="danger100" borderRadius="4px">
                  <Cross color="danger600" width="16px" height="16px" />
                </Box>
                <Typography variant="delta" fontWeight="bold" textColor="danger700">Early Warning: Mahasiswa Berisiko (IPK &lt; 2.0)</Typography>
              </Flex>

              <Box maxHeight="320px" style={{ overflowY: 'auto' }}>
                {stats?.highRiskStudents?.length > 0 ? (
                  <Table colCount={3} rowCount={stats.highRiskStudents.length}>
                    <Thead>
                      <Tr>
                        <Th><Typography variant="pi" fontWeight="bold" textColor="neutral600">Nama / NIM</Typography></Th>
                        <Th><Typography variant="pi" fontWeight="bold" textColor="neutral600">IPK</Typography></Th>
                        <Th><Typography variant="pi" fontWeight="bold" textColor="neutral600">Aksi</Typography></Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {stats.highRiskStudents.map((m: any) => (
                        <Tr key={m.id}>
                          <Td>
                            <Typography variant="pi" fontWeight="bold" style={{ display: 'block' }}>{m.nama || m.displayName}</Typography>
                            <Typography variant="pi" textColor="neutral500">{m.nim}</Typography>
                          </Td>
                          <Td>
                            <Typography variant="pi" fontWeight="bold" textColor="danger600">{m.ipk}</Typography>
                          </Td>
                          <Td>
                            <Button size="S" variant="tertiary" onClick={() => window.open(`/admin/content-manager/collection-types/plugin::siakad.mahasiswa/${m.documentId}`, '_blank')}>
                              Follow Up
                            </Button>
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                ) : (
                  <Box padding={4} style={{ textAlign: 'center' }}>
                    <Typography variant="pi" textColor="neutral500">Tidak ada mahasiswa dengan risiko akademik.</Typography>
                  </Box>
                )}
              </Box>
            </Box>
          </Box>

          {/* Grade Tracking Section - Compact Table */}
          <Box flex="1 1 500px">
            <Box padding={4} background="neutral0" borderRadius="4px" borderStyle="solid" borderWidth="1px" borderColor="warning200" height="100%" shadow="filterShadow">
              <Flex gap={2} marginBottom={4} alignItems="center">
                <Box padding={1} background="warning100" borderRadius="4px">
                  <Clock color="warning600" width="16px" height="16px" />
                </Box>
                <Typography variant="delta" fontWeight="bold" textColor="warning700">Tagihan Nilai: Dosen Belum Entry</Typography>
              </Flex>

              <Box maxHeight="320px" style={{ overflowY: 'auto' }}>
                {stats?.missingGradesClasses?.length > 0 ? (
                  <Table colCount={3} rowCount={stats.missingGradesClasses.length}>
                    <Thead>
                      <Tr>
                        <Th><Typography variant="pi" fontWeight="bold" textColor="neutral600">Matakuliah / Dosen</Typography></Th>
                        <Th><Typography variant="pi" fontWeight="bold" textColor="neutral600">Mhs</Typography></Th>
                        <Th><Typography variant="pi" fontWeight="bold" textColor="neutral600">Status</Typography></Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {stats.missingGradesClasses.map((j: any) => (
                        <Tr key={j.id}>
                          <Td>
                            <Typography variant="pi" fontWeight="bold" style={{ display: 'block' }}>{j.matakuliah?.nama}</Typography>
                            <Typography variant="pi" textColor="neutral500">{j.dosen?.nama?.split(' ')[0]}</Typography>
                          </Td>
                          <Td>
                            <Typography variant="pi" fontWeight="bold">{j.studentCount}</Typography>
                          </Td>
                          <Td>
                            <Status variant="warning" size="S">PENDING</Status>
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                ) : (
                  <Box padding={4} style={{ textAlign: 'center' }}>
                    <Typography variant="pi" textColor="neutral500">Semua dosen sudah mengisi nilai.</Typography>
                  </Box>
                )}
              </Box>
            </Box>
          </Box>
        </Flex>
      </Box>

      {stats && stats.krsProgress && (
        <Box marginTop={8}>
          <PieChart
            title="Analisis Progres Pengisian KRS (Semester Aktif)"
            data={[
              { label: 'Sudah KRS', value: stats.krsProgress.sudahKrs, color: '#27ae60' },
              { label: 'Sedang Antre', value: stats.krsProgress.sedangAntre, color: '#f39c12' },
              { label: 'Belum Mengajukan', value: stats.krsProgress.belumMengajukan, color: '#e74c3c' },
            ]}
          />
        </Box>
      )}

      <Flex gap={6} marginTop={8} alignItems="stretch" wrap="wrap">
        {/* Recent Activity Section */}
        <Box flex="2 1 500px">
          <Box padding={6} background="neutral0" shadow="filterShadow" borderRadius="4px" borderStyle="solid" borderWidth="1px" borderColor="neutral150">
            <Flex justifyContent="space-between" marginBottom={4}>
              <Typography variant="beta">Aktivitas KRS Terbaru</Typography>
              <Button variant="ghost" endIcon={<ArrowRight />}>Lihat Semua</Button>
            </Flex>
            <Table colCount={3} rowCount={5}>
              <Thead>
                <Tr>
                  <Th><Typography variant="sigma">Waktu</Typography></Th>
                  <Th><Typography variant="sigma">Mahasiswa</Typography></Th>
                  <Th><Typography variant="sigma">Mata Kuliah</Typography></Th>
                  <Th><Typography variant="sigma">Status</Typography></Th>
                </Tr>
              </Thead>
              <Tbody>
                {stats?.recentKRS?.map((krs: any) => (
                  <Tr key={krs.id}>
                    <Td><Typography variant="pi" textColor="neutral600">{new Date(krs.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Typography></Td>
                    <Td><Typography fontWeight="bold">{display(krs.mahasiswa, 'displayName')}</Typography></Td>
                    <Td><Typography variant="pi">{display(krs.matakuliah, 'nama')}</Typography></Td>
                    <Td>
                      <Status variant={krs.statusKrs === 'approved' ? 'success' : krs.statusKrs === 'rejected' ? 'danger' : 'warning'} size="S">
                        <Typography>{krs.statusKrs}</Typography>
                      </Status>
                    </Td>
                  </Tr>
                ))}
                {(!stats?.recentKRS || stats?.recentKRS.length === 0) && (
                  <Tr>
                    <Td colSpan={4} style={{ textAlign: 'center', padding: '20px' }}>
                      <Typography textColor="neutral500">Belum ada aktivitas terbaru.</Typography>
                    </Td>
                  </Tr>
                )}
              </Tbody>
            </Table>
          </Box>
        </Box>

        {/* Quick Links Section */}
        <Box flex="1 1 300px">
          <Box padding={6} background="neutral100" borderRadius="4px" height="100%">
            <Typography variant="beta" style={{ marginBottom: 16 }}>Navigasi Cepat</Typography>
            <Flex direction="column" gap={3} alignItems="stretch">
              <QuickLinkButton
                label="Manajemen Mahasiswa"
                icon={User}
                onClick={() => window.open('/admin/content-manager/collection-types/plugin::siakad.mahasiswa', '_blank')}
              />
              <QuickLinkButton
                label="Input Matakuliah Baru"
                icon={Plus}
                onClick={() => window.open('/admin/content-manager/collection-types/plugin::siakad.matakuliah/create', '_blank')}
              />
              <QuickLinkButton
                label="Jadwal Perkuliahan"
                icon={Monitor}
                onClick={() => window.open('/admin/content-manager/collection-types/plugin::siakad.jadwal', '_blank')}
              />
              <QuickLinkButton
                label="Pengaturan Institusi"
                icon={Cog}
                onClick={() => window.open('/admin/content-manager/single-types/plugin::siakad.siakad-pengaturan', '_blank')}
              />
            </Flex>

            <Box marginTop={6}>
              <Typography variant="pi" fontWeight="bold" textColor="neutral600">BANTUAN OPERATOR</Typography>
              <Box marginTop={2}>
                <Typography variant="pi" textColor="neutral600">
                  Gunakan menu ini untuk memantau status akademik secara real-time. Jika ada kendala pada kalender, silakan hubungi Administrator Sistem.
                </Typography>
              </Box>
            </Box>
          </Box>
        </Box>
      </Flex>
    </Box>
  );
}

function QuickLinkButton({ label, icon: Icon, onClick }: any) {
  return (
    <Button
      variant="secondary"
      fullWidth
      style={{ justifyContent: 'flex-start', padding: '12px' }}
      onClick={onClick}
      startIcon={<Icon />}
    >
      {label}
    </Button>
  );
}

function KRSListTab({ globalConfig }: { globalConfig: any }) {
  const { get, post } = useFetchClient();
  const { toggleNotification } = useNotification();
  const [krsList, setKrsList] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({
    tahunAkademik: globalConfig?.tahunAkademik || '',
    semester: globalConfig?.semester || '',
    statusKrs: 'pending'
  });
  const [approveModal, setApproveModal] = useState<{ id: number | number[]; dosenId: string } | null>(null);
  const [rejectModal, setRejectModal] = useState<{ id: number | number[]; dosenId: string; catatan: string } | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Sync academic info from global config
  useEffect(() => {
    if (globalConfig) {
      setFilters(prev => ({
        ...prev,
        tahunAkademik: prev.tahunAkademik || globalConfig.tahunAkademik,
        semester: prev.semester || globalConfig.semester
      }));
    }
  }, [globalConfig]);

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
  }, [filters.tahunAkademik, filters.semester, filters.statusKrs]);

  const handleApprove = async () => {
    if (!approveModal) return;
    try {
      if (Array.isArray(approveModal.id)) {
        await post(`${API_BASE}/krs/bulk-approve`, { krsIds: approveModal.id, dosenId: approveModal.dosenId });
        toggleNotification({ type: 'success', message: 'KRS massal berhasil disetujui' });
      } else {
        await post(`${API_BASE}/krs/${approveModal.id}/approve`, { dosenId: approveModal.dosenId });
        toggleNotification({ type: 'success', message: 'KRS disetujui' });
      }
      setApproveModal(null);
      setSelectedIds([]);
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
      if (Array.isArray(rejectModal.id)) {
        await post(`${API_BASE}/krs/bulk-reject`, {
          krsIds: rejectModal.id,
          dosenId: rejectModal.dosenId,
          catatan: rejectModal.catatan,
        });
        toggleNotification({ type: 'success', message: 'KRS massal berhasil ditolak' });
      } else {
        await post(`${API_BASE}/krs/${rejectModal.id}/reject`, {
          dosenId: rejectModal.dosenId,
          catatan: rejectModal.catatan,
        });
        toggleNotification({ type: 'success', message: 'KRS ditolak' });
      }
      setRejectModal(null);
      setSelectedIds([]);
      loadKRS();
    } catch (e: any) {
      toggleNotification({ type: 'danger', message: e?.message || 'Gagal menolak' });
    }
  };

  const toggleSelectAll = () => {
    const pendingItems = krsList.filter(item => item.statusKrs === 'pending');
    if (selectedIds.length === pendingItems.length && pendingItems.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(pendingItems.map(item => item.id));
    }
  };

  const toggleSelect = (id: number) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleExportCSV = () => {
    if (krsList.length === 0) return;

    const headers = ['Mahasiswa', 'NIM', 'Mata Kuliah', 'Kode', 'SKS', 'Semester', 'Tahun', 'Status', 'Tanggal Pengajuan', 'Disetujui Oleh', 'Tanggal Approval'];
    const rows = krsList.map(item => [
      item.mahasiswa?.displayName || '-',
      item.mahasiswa?.nim || '-',
      item.matakuliah?.nama || '-',
      item.matakuliah?.kode || '-',
      item.matakuliah?.sks || '-',
      item.semester || '-',
      item.tahunAkademik || '-',
      item.statusKrs || '-',
      item.tanggalPengajuan ? new Date(item.tanggalPengajuan).toLocaleDateString() : '-',
      item.approvedBy?.nama || '-',
      item.tanggalApproval ? new Date(item.tanggalApproval).toLocaleDateString() : '-'
    ]);

    const csvContent = [headers, ...rows].map(e => e.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `Laporan_KRS_${filters.tahunAkademik.replace('/', '-')}_${filters.semester}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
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
        <Flex gap={2} alignItems="center">
          <Typography variant="beta">Daftar Pengajuan KRS</Typography>
          {selectedIds.length > 0 && (
            <Flex gap={2} marginLeft={4} background="primary100" padding={2} borderRadius="4px">
              <Typography variant="pi" fontWeight="bold" textColor="primary700">{selectedIds.length} Terpilih</Typography>
              <Button size="S" variant="success-light" startIcon={<Check />} onClick={() => setApproveModal({ id: selectedIds, dosenId: '' })}>
                Approve Masal
              </Button>
              <Button size="S" variant="danger-light" startIcon={<Cross />} onClick={() => setRejectModal({ id: selectedIds, dosenId: '', catatan: '' })}>
                Reject Masal
              </Button>
              <Button size="S" variant="tertiary" onClick={() => setSelectedIds([])}>Batal</Button>
            </Flex>
          )}
        </Flex>
        <Flex gap={2}>
          <Button onClick={handleExportCSV} variant="tertiary" startIcon={<Download />} disabled={krsList.length === 0}>
            Export Laporan (CSV)
          </Button>
          <Button onClick={loadKRS} variant="secondary" startIcon={<Monitor />}>Refresh Data</Button>
        </Flex>
      </Flex>

      <Flex gap={2} marginBottom={6} background="neutral100" padding={4} borderRadius="4px">
        <Box style={{ width: '200px' }}>
          <Field.Root>
            <Field.Label>Tahun Akademik</Field.Label>
            <SingleSelect value={filters.tahunAkademik} onValueChange={(v) => setFilters(f => ({ ...f, tahunAkademik: v }))}>
              <SingleSelectOption value="2024/2025">2024/2025</SingleSelectOption>
              <SingleSelectOption value="2025/2026">2025/2026</SingleSelectOption>
              <SingleSelectOption value="2026/2027">2026/2027</SingleSelectOption>
            </SingleSelect>
          </Field.Root>
        </Box>
        <Box style={{ width: '150px' }}>
          <Field.Root>
            <Field.Label>Semester</Field.Label>
            <SingleSelect
              value={filters.semester}
              onValueChange={(v: any) => setFilters((f: any) => ({ ...f, semester: v }))}
            >
              <SingleSelectOption value="ganjil">Ganjil</SingleSelectOption>
              <SingleSelectOption value="genap">Genap</SingleSelectOption>
            </SingleSelect>
          </Field.Root>
        </Box>
        <Field.Root>
          <Field.Label>Status Approval</Field.Label>
          <SingleSelect value={filters.statusKrs} onValueChange={(v) => setFilters(prev => ({ ...prev, statusKrs: v }))}>
            <SingleSelectOption value="pending">Pending</SingleSelectOption>
            <SingleSelectOption value="approved">Approved</SingleSelectOption>
            <SingleSelectOption value="rejected">Rejected</SingleSelectOption>
          </SingleSelect>
        </Field.Root>
      </Flex>

      {loading ? (
        <Loader />
      ) : (
        <Table colCount={9} rowCount={Math.max(krsList.length, 1)}>
          <Thead>
            <Tr>
              <Th>
                <Checkbox
                  aria-label="Select all entries"
                  checked={krsList.length > 0 && krsList.filter(item => item.statusKrs === 'pending').every(item => selectedIds.includes(item.id)) && krsList.filter(item => item.statusKrs === 'pending').length > 0}
                  onCheckedChange={toggleSelectAll}
                />
              </Th>
              <Th><Typography variant="sigma">Mahasiswa</Typography></Th>
              <Th><Typography variant="sigma">Mata Kuliah</Typography></Th>
              <Th><Typography variant="sigma">Tahun / Semester</Typography></Th>
              <Th><Typography variant="sigma">Status</Typography></Th>
              <Th><Typography variant="sigma">Tanggal Pengajuan</Typography></Th>
              <Th><Typography variant="sigma">Disetujui Oleh</Typography></Th>
              <Th><Typography variant="sigma">Waktu</Typography></Th>
              <Th><Typography variant="sigma">Aksi</Typography></Th>
            </Tr>
          </Thead>
          <Tbody>
            {krsList.map((row: any) => (
              <Tr key={row.id}>
                <Td>
                  <Checkbox
                    aria-label={`Select entry ${row.id}`}
                    checked={selectedIds.includes(row.id)}
                    onCheckedChange={() => toggleSelect(row.id)}
                    disabled={row.statusKrs !== 'pending'}
                  />
                </Td>
                <Td><Typography textColor="neutral800">{display(row.mahasiswa, 'displayName')}</Typography></Td>
                <Td><Typography textColor="neutral800">{display(row.matakuliah, 'nama')}</Typography></Td>
                <Td><Typography textColor="neutral800">{row.tahunAkademik} / {row.semester}</Typography></Td>
                <Td>
                  <Status variant={getStatusVariant(row.statusKrs)} size="S">
                    <Typography>{row.statusKrs?.toUpperCase()}</Typography>
                  </Status>
                </Td>
                <Td><Typography textColor="neutral800">{row.tanggalPengajuan ? new Date(row.tanggalPengajuan).toLocaleDateString('id-ID') : '-'}</Typography></Td>
                <Td><Typography textColor="neutral800">{row.approvedBy?.nama || '-'}</Typography></Td>
                <Td><Typography textColor="neutral800" variant="pi">{row.tanggalApproval ? new Date(row.tanggalApproval).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' }) : '-'}</Typography></Td>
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
        <Box padding={8} background="neutral100" style={{ textAlign: 'center', padding: '20px' }}>
          <Typography textColor="neutral600">Tidak ada pengajuan KRS yang ditemukan untuk filter ini.</Typography>
        </Box>
      )}

      <Modal.Root open={!!approveModal} onOpenChange={(o) => !o && setApproveModal(null)}>
        <Modal.Content>
          <Modal.Header><Typography fontWeight="bold">Konfirmasi Persetujuan KRS</Typography></Modal.Header>
          <Modal.Body>
            <Box padding={2}>
              <Field.Root>
                <Field.Label>NIDN Dosen Pembimbing</Field.Label>
                <TextInput
                  placeholder="Masukkan NIDN Dosen"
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
                  <Field.Label>NIDN Dosen Pembimbing</Field.Label>
                  <TextInput
                    placeholder="Masukkan NIDN Dosen"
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

function PengajuanKRSTab({ globalConfig }: { globalConfig: any }) {
  const { get, post } = useFetchClient();
  const { toggleNotification } = useNotification();
  const [mahasiswaNim, setMahasiswaNim] = useState('');
  const [tahunAkademik, setTahunAkademik] = useState(globalConfig?.tahunAkademik || '');
  const [semester, setSemester] = useState<'ganjil' | 'genap'>(globalConfig?.semester || 'ganjil');
  const [matakuliahKodes, setMatakuliahKodes] = useState('');
  const [validating, setValidating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [validationResult, setValidationResult] = useState<any>(null);

  const [studentPreview, setStudentPreview] = useState<any>(null);
  const [subjectsPreview, setSubjectsPreview] = useState<any[]>([]);

  // Sync with global config
  useEffect(() => {
    if (globalConfig) {
      if (!tahunAkademik) setTahunAkademik(globalConfig.tahunAkademik);
      if (!semester) setSemester(globalConfig.semester);
    }
  }, [globalConfig]);

  // Fetch student preview when NIM changes
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (mahasiswaNim.length >= 3) {
        try {
          const res = await get(`${API_BASE}/mahasiswa/by-nim/${mahasiswaNim}`);
          setStudentPreview(res.data?.data);
        } catch (e) {
          setStudentPreview({ error: true });
        }
      } else {
        setStudentPreview(null);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [mahasiswaNim]);

  // Fetch subjects preview when Kodes change
  useEffect(() => {
    const timer = setTimeout(async () => {
      const kodes = matakuliahKodes.split(/[\s,]+/).map(s => s.trim()).filter(Boolean);
      if (kodes.length > 0) {
        try {
          const res = await get(`${API_BASE}/matakuliah/by-codes?codes=${kodes.join(',')}`);
          setSubjectsPreview(res.data?.data || []);
        } catch (e) {
          setSubjectsPreview([]);
        }
      } else {
        setSubjectsPreview([]);
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [matakuliahKodes]);



  const handleValidate = async () => {
    const kodes = matakuliahKodes.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
    if (!mahasiswaNim || kodes.length === 0 || !tahunAkademik || !semester) {
      toggleNotification({ type: 'warning', message: 'Lengkapi NIM, Kode MK, Tahun, dan Semester' });
      return;
    }
    setValidating(true);
    setValidationResult(null);
    try {
      const res = await post(`${API_BASE}/krs/validate`, {
        mahasiswaId: mahasiswaNim,
        jadwalIds: kodes,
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
    const kodes = matakuliahKodes.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
    if (!mahasiswaNim || kodes.length === 0 || !tahunAkademik || !semester) {
      toggleNotification({ type: 'warning', message: 'Lengkapi semua field' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await post(`${API_BASE}/krs/ajukan`, {
        mahasiswaId: mahasiswaNim,
        jadwalIds: kodes,
        tahunAkademik,
        semester,
      });
      const data = res.data?.data;
      if (data?.success) {
        toggleNotification({ type: 'success', message: `KRS berhasil diajukan (${data.krsEntries?.length ?? 0} mata kuliah)` });
        setMatakuliahKodes('');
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
            <Field.Label>NIM Mahasiswa</Field.Label>
            <TextInput
              placeholder="Masukkan NIM Mahasiswa"
              value={mahasiswaNim}
              onChange={(e: any) => setMahasiswaNim(e.target.value)}
            />
            {studentPreview && !studentPreview.error && (
              <Box marginTop={2} padding={2} background="success100" borderRadius="4px">
                <Typography variant="pi" fontWeight="bold" textColor="success700">Mahasiswa: {studentPreview.displayName} ({studentPreview.program?.name || '-'})</Typography>
              </Box>
            )}
            {studentPreview?.error && (
              <Box marginTop={2} padding={2} background="danger100" borderRadius="4px">
                <Typography variant="pi" textColor="danger700">NIM tidak ditemukan</Typography>
              </Box>
            )}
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
            <Field.Label>Kode Mata Kuliah</Field.Label>
            <TextInput
              placeholder="Masukkan kode mata kuliah, pisahkan dengan koma (contoh: TIF101, TIF102)"
              value={matakuliahKodes}
              onChange={(e: any) => setMatakuliahKodes(e.target.value)}
            />
            {subjectsPreview.length > 0 && (
              <Box marginTop={2} padding={3} background="neutral100" borderRadius="4px" borderStyle="solid" borderWidth="1px" borderColor="neutral200">
                <Typography variant="sigma" textColor="neutral600">PREVIEW MATA KULIAH:</Typography>
                <Flex gap={2} wrap="wrap" marginTop={1}>
                  {subjectsPreview.map((mk: any) => (
                    <Box key={mk.id} padding={2} background="neutral0" borderRadius="4px" shadow="filterShadow">
                      <Typography variant="pi" fontWeight="bold">{mk.kode}</Typography>
                      <Typography variant="pi"> - {mk.nama} ({mk.sks} SKS)</Typography>
                    </Box>
                  ))}
                </Flex>
                <Box marginTop={2}>
                  <Typography variant="pi" fontWeight="bold" textColor="primary600">Total: {subjectsPreview.reduce((sum, mk) => sum + (mk.sks || 0), 0)} SKS</Typography>
                </Box>
              </Box>
            )}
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

function MonitoringJadwalTab({ globalConfig, prodiList }: { globalConfig: any, prodiList: any[] }) {
  const { get } = useFetchClient();
  const [loading, setLoading] = useState(true);
  const [jadwalList, setJadwalList] = useState<any[]>([]);
  const [tahunAkademik, setTahunAkademik] = useState(globalConfig?.tahunAkademik || '');
  const [semester, setSemester] = useState(globalConfig?.semester || '');
  const [viewMode, setViewMode] = useState('week'); // Real-world: Weekly is more actionable for monitoring
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  // Real-world filters
  const [prodiFilter, setProdiFilter] = useState('');
  const [roomFilter, setRoomFilter] = useState('');

  const [academicPeriod, setAcademicPeriod] = useState<{ start: Date, end: Date } | null>(null);

  const [currentTime, setCurrentTime] = useState(new Date());

  // Update clock every minute for "LIVE" monitoring
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const fetchJadwal = async () => {
    setLoading(true);
    try {
      const res = await get(`${API_BASE}/jadwal`, {
        params: {
          tahunAkademik: tahunAkademik || undefined,
          semester: semester || undefined,
        },
      });
      setJadwalList(res.data.data || []);
    } catch (err) {
      console.error('Fetch jadwal error:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchPeriodInfo = async () => {
    if (!tahunAkademik || !semester) return;
    try {
      const res = await get(`${API_BASE}/config/deadline-nilai`, {
        params: { tahunAkademik, semester }
      });
      if (res.data?.data?.tanggalMulai) {
        setAcademicPeriod({
          start: new Date(res.data.data.tanggalMulai),
          end: new Date(res.data.data.tanggalAkhir)
        });
      }
    } catch (err) {
      console.error('Period fetch failed:', err);
    }
  };

  useEffect(() => {
    if (tahunAkademik && semester) {
      fetchJadwal();
      fetchPeriodInfo();
    }
  }, [tahunAkademik, semester, globalConfig]); // Include globalConfig to re-fetch if it changes later

  const days = ['senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu', 'minggu'];

  return (
    <Box>
      <Box padding={4} background="neutral100" borderRadius="4px" marginBottom={6}>
        <Flex gap={4} wrap="wrap">
          <Box style={{ width: '150px' }}>
            <Field.Root>
              <Field.Label>View Mode</Field.Label>
              <SingleSelect value={viewMode} onValueChange={setViewMode}>
                <SingleSelectOption value="week">Weekly View</SingleSelectOption>
                <SingleSelectOption value="month">Monthly View</SingleSelectOption>
              </SingleSelect>
            </Field.Root>
          </Box>
          <Box style={{ width: '180px' }}>
            <Field.Root>
              <Field.Label>Tahun Akademik</Field.Label>
              <SingleSelect value={tahunAkademik} onValueChange={setTahunAkademik}>
                <SingleSelectOption value="2024/2025">2024/2025</SingleSelectOption>
                <SingleSelectOption value="2025/2026">2025/2026</SingleSelectOption>
                <SingleSelectOption value="2026/2027">2026/2027</SingleSelectOption>
              </SingleSelect>
            </Field.Root>
          </Box>
          <Box style={{ width: '150px' }}>
            <Field.Root>
              <Field.Label>Semester</Field.Label>
              <SingleSelect value={semester} onValueChange={setSemester}>
                <SingleSelectOption value="ganjil">Ganjil</SingleSelectOption>
                <SingleSelectOption value="genap">Genap</SingleSelectOption>
              </SingleSelect>
            </Field.Root>
          </Box>

          <Box style={{ width: '220px' }}>
            <Field.Root>
              <Field.Label>Filter Program Studi</Field.Label>
              <SingleSelect value={prodiFilter} onValueChange={setProdiFilter}>
                <SingleSelectOption value="">Semua Program Studi</SingleSelectOption>
                {prodiList.map(p => (
                  <SingleSelectOption key={p.documentId} value={p.documentId}>{p.name}</SingleSelectOption>
                ))}
              </SingleSelect>
            </Field.Root>
          </Box>

          <Box style={{ width: '180px' }}>
            <Field.Root>
              <Field.Label>Filter Ruangan</Field.Label>
              <SingleSelect value={roomFilter} onValueChange={setRoomFilter}>
                <SingleSelectOption value="">Semua Ruangan</SingleSelectOption>
                {Array.from(new Set(jadwalList.map(j => j.ruangan).filter(Boolean))).map(r => (
                  <SingleSelectOption key={r} value={r}>{r}</SingleSelectOption>
                ))}
              </SingleSelect>
            </Field.Root>
          </Box>

          {viewMode === 'month' && (
            <>
              <Box style={{ width: '150px' }}>
                <Field.Root>
                  <Field.Label>Bulan</Field.Label>
                  <SingleSelect value={String(selectedMonth)} onValueChange={(v) => setSelectedMonth(Number(v))}>
                    {['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'].map((m, i) => (
                      <SingleSelectOption key={i} value={String(i)}>{m}</SingleSelectOption>
                    ))}
                  </SingleSelect>
                </Field.Root>
              </Box>
              <Box style={{ width: '120px' }}>
                <Field.Root>
                  <Field.Label>Tahun</Field.Label>
                  <SingleSelect value={String(selectedYear)} onValueChange={(v) => setSelectedYear(Number(v))}>
                    {[2024, 2025, 2026, 2027].map(y => (
                      <SingleSelectOption key={y} value={String(y)}>{y}</SingleSelectOption>
                    ))}
                  </SingleSelect>
                </Field.Root>
              </Box>
            </>
          )}
        </Flex>
      </Box>

      {loading ? (
        <Loader />
      ) : viewMode === 'week' ? (
        <Box display="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px' }}>
          {days.map((day) => {
            const sessions = jadwalList
              .filter((j: any) => {
                const matchDay = j.hari?.toLowerCase() === day;
                const matchProdi = !prodiFilter || j.matakuliah?.program?.documentId === prodiFilter;
                const matchRoom = !roomFilter || j.ruangan === roomFilter;
                return matchDay && matchProdi && matchRoom;
              })
              .sort((a: any, b: any) => (a.jamMulai || '').localeCompare(b.jamMulai || ''));

            const isToday = day === dayNameMap[currentTime.getDay()];

            return (
              <Box key={day} padding={4} background={isToday ? "primary100" : "neutral0"} shadow="filterShadow" borderRadius="4px" borderStyle="solid" borderWidth={isToday ? "2px" : "1px"} borderColor={isToday ? "primary400" : "neutral150"}>
                <Flex justifyContent="space-between" alignItems="center" marginBottom={4} style={{ borderBottom: '2px solid #f0f0f0', paddingBottom: '8px' }}>
                  <Flex gap={2} alignItems="center">
                    <Typography variant="beta" fontWeight="bold" textColor={isToday ? "primary700" : "primary600"} style={{ textTransform: 'capitalize' }}>
                      {day}
                    </Typography>
                    {sessions.length > 0 && (
                      <Box paddingLeft={2} paddingRight={2} background="neutral150" borderRadius="10px">
                        <Typography variant="pi" fontWeight="bold" style={{ fontSize: '10px' }}>{sessions.length} Sesi</Typography>
                      </Box>
                    )}
                  </Flex>
                  {isToday && <Status variant="success" size="S">HARI INI</Status>}
                </Flex>

                <Flex direction="column" gap={4} alignItems="stretch">
                  {sessions.length > 0 ? (
                    sessions.map((j: any) => {
                      const isNow = isToday && isClassCurrentlyRunning(j.jamMulai, j.jamSelesai, currentTime);
                      const hasConflict = j.conflicts && j.conflicts.length > 0;
                      const prodiName =
                        j.matakuliah?.program?.name ||
                        prodiList?.find((p) => p.documentId === j.matakuliah?.program?.documentId || p.id === j.matakuliah?.program?.id)?.name;

                      return (
                        <Box key={j.id} padding={3} background="neutral0" borderRadius="4px" borderStyle="solid" borderWidth={isNow ? "2px" : "1px"} borderColor={isNow ? "success500" : "neutral200"} shadow={isNow ? "tableShadow" : "none"}>
                          <Flex justifyContent="space-between" alignItems="flex-start" gap={2}>
                            <Typography fontWeight="bold" textColor="neutral800">{j.matakuliah?.nama}</Typography>
                            {hasConflict && (
                              <Tooltip description={j.conflicts.join(', ')}>
                                <Cross color="danger600" width="16" />
                              </Tooltip>
                            )}
                          </Flex>

                          {/* Program Studi */}
                          {prodiName && (
                            <Box marginTop={1} marginBottom={1}>
                              <Box
                                paddingTop={0.5}
                                paddingBottom={0.5}
                                paddingLeft={2}
                                paddingRight={2}
                                background="primary100"
                                borderRadius="4px"
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                              >
                                <Briefcase width="10" height="10" color="primary700" />
                                <Typography variant="pi" fontWeight="bold" textColor="primary700" style={{ fontSize: '10px' }}>
                                  {prodiName}
                                </Typography>
                              </Box>
                            </Box>
                          )}

                          <Typography variant="pi" textColor="neutral600" style={{ display: 'block', margin: '4px 0' }}>
                            <Flex gap={1} alignItems="center">
                              <User width="12" /> {j.dosen?.nama || 'N/A'}
                            </Flex>
                          </Typography>

                          <Flex justifyContent="space-between" marginTop={2} alignItems="center">
                            <Box>
                              <Status variant="secondary" size="S">Kelas {j.kelas}</Status>
                              <Typography variant="pi" textColor="neutral500" style={{ marginLeft: '8px' }}>{j.ruangan || 'TBA'}</Typography>
                            </Box>
                            <Typography variant="pi" fontWeight="bold" textColor={isNow ? "success700" : "neutral700"}>
                              {j.jamMulai?.substring(0, 5)} - {j.jamSelesai?.substring(0, 5)}
                            </Typography>
                          </Flex>

                          {/* Capacity Bar */}
                          <Box marginTop={3}>
                            <Flex justifyContent="space-between" marginBottom={1}>
                              <Typography variant="pi" style={{ fontSize: '10px' }}>Kapasitas Terisi:</Typography>
                              <Typography variant="pi" fontWeight="bold" style={{ fontSize: '10px' }}>{j.terisi || 0}/{j.kapasitas || 40}</Typography>
                            </Flex>
                            <ProgressBar value={j.utilization} size="S" variant={j.utilization > 90 ? "danger" : j.utilization > 70 ? "warning" : "primary"} />
                          </Box>

                          {isNow && (
                            <Box marginTop={3} padding={1} background="success100" borderRadius="2px" style={{ textAlign: 'center' }}>
                              <Typography variant="pi" fontWeight="bold" textColor="success700">● SEDANG BERLANGSUNG</Typography>
                            </Box>
                          )}
                        </Box>
                      );
                    })
                  ) : (
                    <Box padding={4} style={{ textAlign: 'center' }}>
                      <Typography variant="pi" textColor="neutral400 italic">Tidak ada jadwal</Typography>
                    </Box>
                  )}
                </Flex>
              </Box>
            );
          })}
        </Box>
      ) : (
        <Box background="neutral0" padding={4} shadow="filterShadow" borderRadius="4px" borderStyle="solid" borderWidth="1px" borderColor="neutral150">
          <Box display="grid" style={{ gridTemplateColumns: 'repeat(7, 1fr)', gap: '1px', background: '#e0e0e0', border: '1px solid #e0e0e0' }}>
            {['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'].map(d => (
              <Box key={d} padding={2} background="neutral100" style={{ textAlign: 'center' }}>
                <Typography variant="pi" fontWeight="bold">{d}</Typography>
              </Box>
            ))}
            {(() => {
              const firstDay = new Date(selectedYear, selectedMonth, 1).getDay();
              const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
              const cells = [];

              // Empty cells before 1st
              for (let i = 0; i < firstDay; i++) {
                cells.push(<Box key={`empty-${i}`} background="neutral0" height="120px" />);
              }

              const dayNameMap: any = {
                0: 'minggu', 1: 'senin', 2: 'selasa', 3: 'rabu', 4: 'kamis', 5: 'jumat', 6: 'sabtu'
              };

              for (let d = 1; d <= daysInMonth; d++) {
                const date = new Date(selectedYear, selectedMonth, d);
                const dayName = dayNameMap[date.getDay()];

                // Strict check: Is this date within the official semester range?
                const isWithinSemester = academicPeriod
                  ? (date >= academicPeriod.start && date <= academicPeriod.end)
                  : true;

                // Only show sessions if within semester boundaries
                const daySessions = isWithinSemester
                  ? jadwalList
                    .filter((j: any) => {
                      const matchDay = j.hari?.toLowerCase() === dayName;
                      const matchProdi = !prodiFilter || j.matakuliah?.program?.documentId === prodiFilter;
                      const matchRoom = !roomFilter || j.ruangan === roomFilter;
                      return matchDay && matchProdi && matchRoom;
                    })
                    .sort((a: any, b: any) => (a.jamMulai || '').localeCompare(b.jamMulai || ''))
                  : [];

                const isToday = new Date().toDateString() === date.toDateString();

                cells.push(
                  <Box key={d} background={isWithinSemester ? "neutral0" : "neutral100"} height="130px" padding={2} style={{
                    position: 'relative',
                    border: isToday ? '2px solid #4945ff' : 'none',
                    overflowY: 'auto',
                    opacity: isWithinSemester ? 1 : 0.6
                  }}>
                    <Flex justifyContent="space-between" alignItems="center">
                      <Typography variant="pi" fontWeight="bold" textColor={isToday ? "primary600" : "neutral600"}>
                        {d}
                      </Typography>
                      {!isWithinSemester && (
                        <Typography variant="pi" style={{ fontSize: '7px' }} textColor="neutral500">Masa Libur</Typography>
                      )}
                    </Flex>
                    <Flex direction="column" gap={1} marginTop={1} alignItems="stretch">
                      {daySessions.slice(0, 4).map((j: any) => {
                        const hasConflict = j.conflicts && j.conflicts.length > 0;
                        const prodiName =
                          j.matakuliah?.program?.name ||
                          prodiList?.find((p) => p.documentId === j.matakuliah?.program?.documentId || p.id === j.matakuliah?.program?.id)?.name;

                        return (
                          <Box
                            key={j.id}
                            padding={1}
                            background={hasConflict ? "danger100" : "primary100"}
                            borderRadius="2px"
                            borderStyle="solid"
                            borderWidth="1px"
                            borderColor={hasConflict ? "danger200" : "primary200"}
                            title={`${j.matakuliah?.nama}\nProdi: ${prodiName || '-'}\nJam: ${j.jamMulai?.substring(0, 5)}\nDosen: ${j.dosen?.nama}\n${hasConflict ? '⚠️ KONFLIK: ' + j.conflicts.join(', ') : ''}`}
                          >
                            <Flex justifyContent="space-between" alignItems="center">
                              <Typography style={{ fontSize: '8px', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', display: 'block', flex: 1 }} fontWeight="bold">
                                {j.jamMulai?.substring(0, 5)} {j.matakuliah?.nama}
                              </Typography>
                              {hasConflict && <Cross color="danger600" width="8" />}
                            </Flex>
                            {prodiName && (
                              <Typography style={{ fontSize: '7px', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', display: 'block', color: '#4945ff', fontWeight: 600 }}>
                                🎓 {prodiName}
                              </Typography>
                            )}
                            <Typography style={{ fontSize: '7px', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', display: 'block', opacity: 0.8 }}>
                              {j.ruangan} • {j.terisi}/{j.kapasitas}
                            </Typography>
                          </Box>
                        );
                      })}
                      {daySessions.length > 4 && (
                        <Typography variant="pi" style={{ fontSize: '8px', textAlign: 'center', color: '#4945ff', fontWeight: 'bold' }}>
                          +{daySessions.length - 4} Sesi Lagi
                        </Typography>
                      )}
                    </Flex>
                  </Box>
                );
              }
              return cells;
            })()}
          </Box>
        </Box>
      )}
    </Box>
  );
}

// Helpers for real-world monitoring
function isClassCurrentlyRunning(start: string, end: string, now: Date) {
  const [sH, sM] = start.split(':').map(Number);
  const [eH, eM] = end.split(':').map(Number);
  const currentH = now.getHours();
  const currentM = now.getMinutes();

  const startTime = sH * 60 + sM;
  const endTime = eH * 60 + eM;
  const currentTime = currentH * 60 + currentM;

  return currentTime >= startTime && currentTime <= endTime;
}

const dayNameMap: any = {
  0: 'minggu', 1: 'senin', 2: 'selasa', 3: 'rabu', 4: 'kamis', 5: 'jumat', 6: 'sabtu'
};

function MonitoringNilaiTab({ globalConfig, prodiList }: { globalConfig: any, prodiList: any[] }) {
  const { get } = useFetchClient();
  const [loading, setLoading] = useState(true);
  const [nilaiList, setNilaiList] = useState([]);
  const [filters, setFilters] = useState({
    tahunAkademik: globalConfig?.tahunAkademik || '',
    semester: globalConfig?.semester || '',
    prodiId: '',
    statusNilai: '', // Semua
    searchNim: '',
    searchGrade: ''
  });

  const [loadingProgress, setLoadingProgress] = useState(false);
  const [progressList, setProgressList] = useState([]);
  const [showProgressModal, setShowProgressModal] = useState(false);

  const { toggleNotification } = useNotification();

  const fetchProgress = async () => {
    setShowProgressModal(true);
    setLoadingProgress(true);
    try {
      const params = new URLSearchParams();
      params.set('tahunAkademik', filters.tahunAkademik);
      params.set('semester', filters.semester);
      if (filters.prodiId) params.set('prodiId', filters.prodiId);

      const res = await get(`${API_BASE}/nilai/grading-progress?${params.toString()}`);
      setProgressList(res.data?.data || []);
    } catch (err: any) {
      console.error('Fetch progress error:', err);
      toggleNotification({
        type: 'warning',
        message: 'Gagal memuat progres: ' + (err.message || 'Cek koneksi/server'),
      });
    } finally {
      setLoadingProgress(false);
    }
  };

  const handleExportCSV = () => {
    if (nilaiList.length === 0) return;
    const headers = ['Mahasiswa', 'NIM', 'Mata Kuliah', 'Kode MK', 'Tugas', 'UTS', 'UAS', 'Nilai Akhir', 'Grade', 'Status'];
    const rows = nilaiList.map((n: any) => [
      n.mahasiswa?.displayName || n.mahasiswa?.nama || '-',
      n.mahasiswa?.nim || '-',
      n.matakuliah?.nama || '-',
      n.matakuliah?.kode || '-',
      n.nilaiTugas ?? '-',
      n.nilaiUts ?? '-',
      n.nilaiUas ?? '-',
      n.nilaiAkhir ?? '-',
      n.grade || '-',
      n.statusNilai || '-'
    ]);

    const csvContent = [headers, ...rows].map(e => e.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', `Laporan_Nilai_${filters.tahunAkademik.replace('/', '-')}_${filters.semester}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const fetchNilai = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.tahunAkademik) params.set('tahunAkademik', filters.tahunAkademik);
      if (filters.semester) params.set('semester', filters.semester);
      if (filters.prodiId) params.set('prodiId', filters.prodiId);
      if (filters.statusNilai) params.set('statusNilai', filters.statusNilai);
      if (filters.searchNim) params.set('nim', filters.searchNim);

      const res = await get(`${API_BASE}/nilai?${params.toString()}`);
      setNilaiList(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch (err) {
      console.error('Fetch nilai error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNilai();
  }, [filters.tahunAkademik, filters.semester, filters.prodiId, filters.statusNilai, filters.searchNim, globalConfig]);

  const handlePrintTranscript = async (mahasiswaId: string) => {
    try {
      const res = await get(`${API_BASE}/nilai/transkrip/${mahasiswaId}`);
      const data = res.data?.data;
      if (!data) return;

      const printWindow = window.open('', '_blank');
      if (!printWindow) return;

      const student = data.mahasiswa || {};
      const transcriptHtml = `
        <html>
          <head>
            <title>TRANSKRIP NILAI - ${student.nim}</title>
            <style>
              body { font-family: 'Arial', sans-serif; padding: 40px; color: #333; }
              .header { text-align: center; border-bottom: 3px double #000; padding-bottom: 20px; margin-bottom: 30px; }
              .title { font-size: 24px; font-weight: bold; margin: 10px 0; }
              .info-table { width: 100%; margin-bottom: 30px; }
              .info-table td { padding: 5px; }
              .grade-table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
              .grade-table th, .grade-table td { border: 1px solid #333; padding: 8px; text-align: left; }
              .grade-table th { background: #f0f0f0; }
              .semester-title { background: #e9ecef; font-weight: bold; }
              .footer { margin-top: 50px; text-align: right; }
              .stats { margin-top: 20px; font-weight: bold; font-size: 16px; }
              @media print { .no-print { display: none; } }
            </style>
          </head>
          <body>
            <div class="header">
              <div class="title">TRANSKRIP NILAI AKADEMIK</div>
              <div>UNIVERSITAS SAINTEK</div>
            </div>
            <table class="info-table">
              <tr>
                <td width="150">Nama Mahasiswa</td><td>: ${student.displayName || student.nama}</td>
                <td width="150">Program Studi</td><td>: ${student.program?.name || '-'}</td>
              </tr>
              <tr>
                <td>NIM</td><td>: ${student.nim}</td>
                <td>Angkatan</td><td>: ${student.nim?.substring(0, 4) || '-'}</td>
              </tr>
            </table>

            <table class="grade-table">
              <thead>
                <tr>
                  <th width="40">No</th>
                  <th width="100">Kode</th>
                  <th>Mata Kuliah</th>
                  <th width="50">SKS</th>
                  <th width="50">Grade</th>
                  <th width="50">Bobot</th>
                </tr>
              </thead>
              <tbody>
                ${Object.entries(data.perSemester).map(([period, items]: [string, any]) => `
                  <tr><td colspan="6" class="semester-title">Periode: ${period.replace('-', ' - ')}</td></tr>
                  ${items.map((n: any, idx: number) => `
                    <tr>
                      <td>${idx + 1}</td>
                      <td>${n.matakuliah?.kode || '-'}</td>
                      <td>${n.matakuliah?.nama || '-'}</td>
                      <td>${n.matakuliah?.sks || 0}</td>
                      <td>${n.grade || '-'}</td>
                      <td>${n.bobot || 0}</td>
                    </tr>
                  `).join('')}
                `).join('')}
              </tbody>
            </table>

            <div class="stats">
              <div>Total SKS Kumulatif : ${data.totalSks}</div>
              <div>Indeks Prestasi Kumulatif (IPK) : ${data.ipk}</div>
            </div>

            <div class="footer">
              <p>Dicetak pada: ${new Date().toLocaleDateString('id-ID', { dateStyle: 'long' })}</p>
              <br><br><br>
              <p>__________________________</p>
              <p>Bagian Administrasi Akademik</p>
            </div>
            
            <script>window.print();</script>
          </body>
        </html>
      `;
      printWindow.document.write(transcriptHtml);
      printWindow.document.close();
    } catch (e) {
      console.error('Print transcript failed:', e);
    }
  };

  // Sync with global config
  useEffect(() => {
    if (globalConfig?.tahunAkademik && !filters.tahunAkademik) {
      setFilters(prev => ({
        ...prev,
        tahunAkademik: globalConfig.tahunAkademik,
        semester: globalConfig.semester || prev.semester
      }));
    }
  }, [globalConfig]);

  const selectedProdiName = prodiList.find(p => p.documentId === filters.prodiId)?.name || 'Semua Program Studi';

  return (
    <Box>
      <Box padding={4} background="neutral100" borderRadius="4px" marginBottom={6}>
        <Flex gap={4} wrap="wrap">
          <Box style={{ width: '200px' }}>
            <Field.Root>
              <Field.Label>Tahun Akademik</Field.Label>
              <SingleSelect value={filters.tahunAkademik} onValueChange={(v) => setFilters(f => ({ ...f, tahunAkademik: v }))}>
                <SingleSelectOption value="2024/2025">2024/2025</SingleSelectOption>
                <SingleSelectOption value="2025/2026">2025/2026</SingleSelectOption>
                <SingleSelectOption value="2026/2027">2026/2027</SingleSelectOption>
              </SingleSelect>
            </Field.Root>
          </Box>
          <Box style={{ width: '150px' }}>
            <Field.Root>
              <Field.Label>Semester</Field.Label>
              <SingleSelect value={filters.semester} onValueChange={(v) => setFilters(f => ({ ...f, semester: v }))}>
                <SingleSelectOption value="ganjil">Ganjil</SingleSelectOption>
                <SingleSelectOption value="genap">Genap</SingleSelectOption>
              </SingleSelect>
            </Field.Root>
          </Box>
          <Box style={{ width: '250px' }}>
            <Field.Root>
              <Field.Label>Program Studi</Field.Label>
              <SingleSelect value={filters.prodiId} onValueChange={(v) => setFilters(f => ({ ...f, prodiId: v }))}>
                <SingleSelectOption value="">Semua Program Studi</SingleSelectOption>
                {prodiList.map((p: any) => (
                  <SingleSelectOption key={p.documentId} value={p.documentId}>{p.name}</SingleSelectOption>
                ))}
              </SingleSelect>
            </Field.Root>
          </Box>
          <Box style={{ width: '150px' }}>
            <Field.Root>
              <Field.Label>Filter Grade</Field.Label>
              <SingleSelect value={filters.searchGrade} onValueChange={(v) => setFilters(f => ({ ...f, searchGrade: v }))}>
                <SingleSelectOption value="">Semua Grade</SingleSelectOption>
                {['A', 'A_MINUS', 'B_PLUS', 'B', 'B_MINUS', 'C_PLUS', 'C', 'C_MINUS', 'D', 'E'].map(g => (
                  <SingleSelectOption key={g} value={g}>{g.replace('_MINUS', '-').replace('_PLUS', '+')}</SingleSelectOption>
                ))}
              </SingleSelect>
            </Field.Root>
          </Box>
          <Box style={{ width: '250px' }}>
            <Field.Root>
              <Field.Label>Cari NIM Mahasiswa</Field.Label>
              <TextInput
                placeholder="Ketik NIM..."
                value={filters.searchNim}
                onChange={(e: any) => setFilters(f => ({ ...f, searchNim: e.target.value }))}
                startAction={<Search />}
              />
            </Field.Root>
          </Box>
          <Box paddingTop={6}>
            <Flex gap={2}>
              <Button variant="secondary" startIcon={<Download />} onClick={handleExportCSV}>Export Laporan</Button>
              <Button variant="tertiary" startIcon={<Search />} onClick={fetchProgress}>Monitoring Progres Kelas</Button>
            </Flex>
          </Box>
        </Flex>
      </Box>

      {/* Progress Recap Modal */}
      <Modal.Root open={showProgressModal} onOpenChange={setShowProgressModal}>
        <Modal.Content>
          <Modal.Header>
            <Flex direction="column" alignItems="flex-start">
              <Typography variant="beta" fontWeight="bold">Progres Pengisian Nilai Per Kelas</Typography>
              <Typography variant="pi" textColor="neutral600">
                {selectedProdiName} | Periode: {filters.tahunAkademik} - {filters.semester.toUpperCase()}
              </Typography>
            </Flex>
          </Modal.Header>
          <Modal.Body>
            <Box padding={4}>
              {loadingProgress ? <Loader /> : (
                <Flex direction="column" gap={4} alignItems="stretch">
                  {progressList.length > 0 ? progressList.map((p: any) => (
                    <Box key={p.id} padding={3} background="neutral100" borderRadius="4px" borderStyle="solid" borderWidth="1px" borderColor="neutral200">
                      <Flex justifyContent="space-between" marginBottom={2}>
                        <Box>
                          <Typography fontWeight="bold" textColor="neutral800">{p.matakuliah}</Typography>
                          <Typography variant="pi" textColor="neutral600" style={{ display: 'block' }}>Dosen: {p.dosen || '-'}</Typography>
                        </Box>
                        <Typography variant="pi" fontWeight="bold">Kelas {p.kelas}</Typography>
                      </Flex>
                      <Box background="neutral200" height="8px" borderRadius="4px" style={{ position: 'relative', overflow: 'hidden' }}>
                        <Box
                          background={p.isComplete ? "success600" : "primary600"}
                          height="100%"
                          style={{ width: `${p.progress}%`, transition: 'width 0.5s ease' }}
                        />
                      </Box>
                      <Flex justifyContent="space-between" marginTop={1}>
                        <Typography variant="pi" textColor="neutral600">{p.graded} / {p.totalEnrolled} Mahasiswa</Typography>
                        <Typography variant="pi" fontWeight="bold" textColor={p.isComplete ? "success700" : "primary700"}>{p.progress}% Dikunci</Typography>
                      </Flex>
                    </Box>
                  )) : (
                    <Typography textColor="neutral600">Tidak ada jadwal kuliah aktif ditemukan.</Typography>
                  )}
                </Flex>
              )}
            </Box>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="tertiary" onClick={() => setShowProgressModal(false)}>Tutup</Button>
          </Modal.Footer>
        </Modal.Content>
      </Modal.Root>

      {/* Overview Analytics Header */}
      {!loading && nilaiList.length > 0 && (
        <Box padding={4} background="primary100" borderRadius="4px" marginBottom={6} borderStyle="solid" borderWidth="1px" borderColor="primary200">
          <Flex justifyContent="space-between" alignItems="center">
            <Flex gap={8}>
              <Box>
                <Typography variant="pi" fontWeight="bold" textColor="neutral600">Entry Finalization</Typography>
                <Typography variant="beta" fontWeight="bold" style={{ display: 'block' }}>
                  {Math.round((nilaiList.filter((n: any) => n.statusNilai === 'final').length / nilaiList.length) * 100)}%
                </Typography>
              </Box>
              <Box>
                <Typography variant="pi" fontWeight="bold" textColor="neutral600">Distribution</Typography>
                <Flex gap={2} marginTop={1}>
                  {['A', 'B', 'C', 'D', 'E'].map(g => {
                    const count = nilaiList.filter((n: any) => n.grade?.startsWith(g)).length;
                    return (
                      <Box key={g} padding={1} paddingLeft={2} paddingRight={2} background="neutral0" borderRadius="2px" borderStyle="solid" borderWidth="1px" borderColor="neutral200">
                        <Typography variant="pi" fontWeight="bold">{g}: {count}</Typography>
                      </Box>
                    );
                  })}
                </Flex>
              </Box>
            </Flex>
            <Box>
              <Typography variant="pi" textColor="neutral600">Total Records: <b>{nilaiList.length}</b></Typography>
            </Box>
          </Flex>
        </Box>
      )}

      {loading ? <Loader /> : (
        <Table colCount={9} rowCount={nilaiList.length}>
          <Thead>
            <Tr>
              <Th><Typography variant="sigma">Mahasiswa</Typography></Th>
              <Th><Typography variant="sigma">Mata Kuliah</Typography></Th>
              <Th><Typography variant="sigma">Tugas</Typography></Th>
              <Th><Typography variant="sigma">UTS</Typography></Th>
              <Th><Typography variant="sigma">UAS</Typography></Th>
              <Th><Typography variant="sigma">Akhir</Typography></Th>
              <Th><Typography variant="sigma">Grade</Typography></Th>
              <Th><Typography variant="sigma">Status</Typography></Th>
              <Th><Typography variant="sigma">Aksi</Typography></Th>
            </Tr>
          </Thead>
          <Tbody>
            {nilaiList
              .filter((n: any) => !filters.searchGrade || n.grade === filters.searchGrade)
              .map((n: any) => {
                const isCritical = n.grade === 'E' || n.grade === 'D';
                return (
                  <Tr key={n.id} style={isCritical ? { backgroundColor: '#fff5f5' } : {}}>
                    <Td>
                      <Typography fontWeight="bold" textColor="neutral800">{n.mahasiswa?.displayName || n.mahasiswa?.nama || '-'}</Typography>
                      <Typography variant="pi" textColor="neutral500" style={{ display: 'block' }}>NIM: {n.mahasiswa?.nim || '-'}</Typography>
                    </Td>
                    <Td>
                      <Typography textColor="neutral800">{n.matakuliah?.nama || '-'}</Typography>
                      <Typography variant="pi" textColor="neutral500" style={{ display: 'block' }}>{n.matakuliah?.kode || '-'}</Typography>
                    </Td>
                    <Td><Typography textColor="neutral800">{n.nilaiTugas ?? '-'}</Typography></Td>
                    <Td><Typography textColor="neutral800">{n.nilaiUts ?? '-'}</Typography></Td>
                    <Td><Typography textColor="neutral800">{n.nilaiUas ?? '-'}</Typography></Td>
                    <Td><Typography fontWeight="bold" textColor="primary600">{n.nilaiAkhir ?? '-'}</Typography></Td>
                    <Td>
                      <Box padding={1} paddingLeft={2} paddingRight={2} background={isCritical ? 'danger100' : 'success100'} borderRadius="4px" style={{ display: 'inline-block' }}>
                        <Typography fontWeight="bold" textColor={isCritical ? 'danger700' : 'success700'}>{n.grade || '-'}</Typography>
                      </Box>
                    </Td>
                    <Td>
                      <Status variant={n.statusNilai === 'final' ? 'success' : 'warning'}>
                        <Typography>{n.statusNilai?.toUpperCase()}</Typography>
                      </Status>
                    </Td>
                    <Td>
                      <Button
                        size="S"
                        variant="tertiary"
                        startIcon={<Download />}
                        onClick={() => handlePrintTranscript(n.mahasiswa?.id)}
                      >
                        Cetak Transkrip
                      </Button>
                    </Td>
                  </Tr>
                );
              })}
          </Tbody>
        </Table>
      )}
      {nilaiList.length === 0 && !loading && (
        <Box padding={8} background="neutral100" style={{ textAlign: 'center' }}>
          <Typography textColor="neutral600">Belum ada data nilai yang masuk untuk periode ini.</Typography>
        </Box>
      )}
    </Box>
  );
}

