/**
 * Plugin Configuration
 * Enable/disable plugins di sini
 */

export default () => ({
  // =============================================
  // Plugin SIAKAD - ENABLED
  // =============================================
  siakad: {
    enabled: true,
    resolve: './dist/src/plugins/siakad',
    config: {
      tahunAkademik: '2025/2026',
      semesterAktif: 2, // 1 = ganjil, 2 = genap
    },
  },
});
