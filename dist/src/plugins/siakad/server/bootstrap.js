"use strict";
/**
 * Plugin Bootstrap
 * Dipanggil saat Strapi selesai loading
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = async ({ strapi }) => {
    var _a, _b, _c, _d;
    // Bootstrap logic untuk plugin SIAKAD
    strapi.log.info('[SIAKAD] Plugin bootstrapped successfully');
    /*
    // Berikan permission upload ke role Dosen dan Mahasiswa
    // Membuat permission upload jika belum ada, kemudian memberikannya ke role
    try {
      await new Promise((resolve) => setTimeout(resolve, 2000)); // Tunggu users-permissions plugin siap
  
      const permissionService = strapi.plugin('users-permissions').service('permission');
      const roleService = strapi.plugin('users-permissions').service('role');
      const rolesToGrant = ['Dosen', 'Mahasiswa'];
  
      // Action untuk upload permission
      const uploadAction = 'plugin::upload.upload';
  
      // Cari permission upload yang sudah ada
      let uploadPermission = await strapi.db.query('plugin::users-permissions.permission').findOne({
        where: { action: uploadAction },
      });
  
      if (!uploadPermission) {
        // Jika permission belum ada, coba buat menggunakan service
        try {
          // Coba buat permission untuk setiap role yang akan diberikan
          // Permission akan dibuat otomatis saat di-assign ke role
          strapi.log.info(`[SIAKAD] Permission ${uploadAction} belum ada, akan dibuat saat di-assign ke role`);
        } catch (createErr: unknown) {
          const createErrorMsg = createErr instanceof Error ? createErr.message : String(createErr);
          strapi.log.warn(`[SIAKAD] Error saat mencari permission ${uploadAction}: ${createErrorMsg}`);
        }
      }
  
      // Berikan permission ke setiap role
      for (const roleName of rolesToGrant) {
        try {
          const role = await roleService.findOne({ name: roleName });
          if (!role) {
            strapi.log.warn(`[SIAKAD] Role ${roleName} tidak ditemukan. Pastikan role sudah dibuat di admin panel.`);
            continue;
          }
  
          // Dapatkan role dengan permissions yang sudah di-populate
          const roleWithPerms = await strapi.db.query('plugin::users-permissions.role').findOne({
            where: { id: role.id },
            populate: ['permissions'],
          });
  
          if (!roleWithPerms) {
            strapi.log.warn(`[SIAKAD] Tidak dapat mengambil data role ${roleName}`);
            continue;
          }
  
          // Cek apakah role sudah punya permission ini
          const hasPermission = roleWithPerms.permissions?.some(
            (p: any) => p.id === uploadPermission.id
          );
  
          if (!hasPermission) {
            // Jika permission belum ada, buat dulu untuk role ini
            if (!uploadPermission) {
              try {
                // Buat permission baru langsung di database untuk role ini
                const newPermission = await strapi.db.query('plugin::users-permissions.permission').create({
                  data: {
                    action: uploadAction,
                    role: role.id,
                  },
                });
                uploadPermission = newPermission;
                strapi.log.info(`[SIAKAD] Permission ${uploadAction} dibuat untuk role ${roleName}`);
              } catch (createErr: unknown) {
                const createErrorMsg = createErr instanceof Error ? createErr.message : String(createErr);
                strapi.log.warn(`[SIAKAD] Gagal membuat permission untuk role ${roleName}: ${createErrorMsg}`);
                // Coba alternatif: buat permission tanpa role dulu, lalu assign
                try {
                  const permWithoutRole = await strapi.db.query('plugin::users-permissions.permission').create({
                    data: {
                      action: uploadAction,
                    },
                  });
                  uploadPermission = permWithoutRole;
                  // Lalu assign ke role
                  const currentPermissionIds = roleWithPerms.permissions.map((p: any) => p.id);
                  const updatedPermissionIds = [...currentPermissionIds, uploadPermission.id];
                  await roleService.update({ id: role.id }, {
                    permissions: updatedPermissionIds,
                  });
                  strapi.log.info(`[SIAKAD] Permission ${uploadAction} dibuat dan diberikan ke role ${roleName}`);
                } catch (altErr: unknown) {
                  strapi.log.error(`[SIAKAD] Gagal membuat permission dengan alternatif: ${altErr instanceof Error ? altErr.message : String(altErr)}`);
                  continue;
                }
              }
            } else {
              // Permission sudah ada, tambahkan ke role
              const currentPermissionIds = roleWithPerms.permissions.map((p: any) => p.id);
              const updatedPermissionIds = [...currentPermissionIds, uploadPermission.id];
  
              // Update role dengan permission baru menggunakan service
              await roleService.update({ id: role.id }, {
                permissions: updatedPermissionIds,
              });
            }
  
            strapi.log.info(`[SIAKAD] Permission upload (${uploadAction}) diberikan ke role ${roleName}`);
          } else {
            strapi.log.debug(`[SIAKAD] Role ${roleName} sudah memiliki permission upload`);
          }
        } catch (err: unknown) {
          const errorMsg = err instanceof Error ? err.message : String(err);
          strapi.log.warn(`[SIAKAD] Error saat memberikan permission upload ke role ${roleName}: ${errorMsg}`);
        }
      }
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      strapi.log.warn(`[SIAKAD] Error saat konfigurasi upload permissions: ${errorMsg}`);
    }
    */
    // Konfigurasi mainField untuk semua relasi yang menggunakan Mahasiswa atau Dosen
    try {
        const contentTypeService = strapi.plugin('content-manager').service('content-types');
        // Tunggu sedikit untuk memastikan Content Manager sudah siap
        await new Promise((resolve) => setTimeout(resolve, 1000));
        // Daftar content types dan field yang perlu dikonfigurasi (dropdown pakai displayName)
        const relationsToConfigure = [
            // Form Mahasiswa: dropdown Dosen (dosenWali)
            { contentType: 'plugin::siakad.mahasiswa', field: 'dosenWali', mainField: 'displayName' },
            // Form Dosen: dropdown/list Mahasiswa (mahasiswaWali)
            { contentType: 'plugin::siakad.dosen', field: 'mahasiswaWali', mainField: 'displayName' },
            // KRS, Nilai, Jadwal, Mata Kuliah
            { contentType: 'plugin::siakad.krs', field: 'mahasiswa', mainField: 'displayName' },
            { contentType: 'plugin::siakad.krs', field: 'approvedBy', mainField: 'displayName' },
            { contentType: 'plugin::siakad.krs', field: 'matakuliah', mainField: 'displayName' },
            { contentType: 'plugin::siakad.krs', field: 'jadwal', mainField: 'displayName' },
            { contentType: 'plugin::siakad.nilai', field: 'mahasiswa', mainField: 'displayName' },
            { contentType: 'plugin::siakad.nilai', field: 'matakuliah', mainField: 'displayName' },
            { contentType: 'plugin::siakad.matakuliah', field: 'dosenPengampu', mainField: 'displayName' },
            { contentType: 'plugin::siakad.matakuliah', field: 'prerequisite', mainField: 'displayName' },
            { contentType: 'plugin::siakad.jadwal', field: 'dosen', mainField: 'displayName' },
            { contentType: 'plugin::siakad.jadwal', field: 'matakuliah', mainField: 'displayName' },
        ];
        for (const { contentType, field, mainField } of relationsToConfigure) {
            try {
                const config = await contentTypeService.findConfiguration({ uid: contentType });
                if (config) {
                    const updatedConfig = {
                        ...config,
                        metadatas: {
                            ...config.metadatas,
                            [field]: {
                                ...(((_a = config.metadatas) === null || _a === void 0 ? void 0 : _a[field]) || {}),
                                edit: {
                                    ...(((_c = (_b = config.metadatas) === null || _b === void 0 ? void 0 : _b[field]) === null || _c === void 0 ? void 0 : _c.edit) || {}),
                                    mainField,
                                },
                            },
                        },
                    };
                    await contentTypeService.updateConfiguration({ uid: contentType }, updatedConfig);
                    strapi.log.info(`[SIAKAD] Konfigurasi mainField untuk ${contentType}.${field} berhasil diupdate (${mainField}).`);
                }
            }
            catch (err) {
                const errorMsg = err instanceof Error ? err.message : String(err);
                strapi.log.warn(`[SIAKAD] Error saat konfigurasi ${contentType}.${field}: ${errorMsg}`);
            }
        }
    }
    catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        strapi.log.warn(`[SIAKAD] Error saat konfigurasi mainField: ${errorMsg}`);
    }
    // Update existing Jadwal displayNames if empty
    try {
        strapi.log.info('[SIAKAD] Memulai sinkronisasi displayName Jadwal...');
        const jadwals = await strapi.db.query('plugin::siakad.jadwal').findMany({
            populate: ['matakuliah']
        });
        if (jadwals && jadwals.length > 0) {
            strapi.log.info(`[SIAKAD] Memeriksa ${jadwals.length} Jadwal...`);
            const toUpdate = jadwals.filter((j) => {
                strapi.log.info(`[SIAKAD] ID ${j.id} displayName: "${j.displayName}"`);
                return !j.displayName || j.displayName === '-' || j.displayName === '' || j.displayName === 'undefined';
            });
            if (toUpdate.length > 0) {
                strapi.log.info(`[SIAKAD] Menemukan ${toUpdate.length} Jadwal yang perlu diupdate.`);
                for (const j of toUpdate) {
                    const mkName = ((_d = j.matakuliah) === null || _d === void 0 ? void 0 : _d.nama) || 'Unknown MK';
                    const hariLabel = j.hari ? (String(j.hari).charAt(0).toUpperCase() + String(j.hari).slice(1)) : 'Unknown Hari';
                    const kelasLabel = j.kelas || 'A';
                    const jam = (j.jamMulai && j.jamSelesai) ? `${j.jamMulai}-${j.jamSelesai}` : 'No Time';
                    const displayName = `${mkName} - ${kelasLabel} | ${hariLabel}, ${jam}`;
                    await strapi.db.query('plugin::siakad.jadwal').update({
                        where: { id: j.id },
                        data: { displayName }
                    });
                    strapi.log.info(`[SIAKAD] OK -> ID ${j.id}: ${displayName}`);
                }
                strapi.log.info(`[SIAKAD] Selesai sinkronisasi ${toUpdate.length} Jadwal.`);
            }
            else {
                strapi.log.info('[SIAKAD] Semua displayName Jadwal sudah terisi.');
            }
        }
    }
    catch (err) {
        strapi.log.warn(`[SIAKAD] Error saat migrasi displayName Jadwal: ${err.message}`);
    }
    // Nilai: nilaiAkhir, grade, bobot tetap editable di CM agar script real-time bisa update state.
    // Lock input pakai readOnly di script (nilai-realtime.tsx) supaya user tidak bisa edit.
    // Sembunyikan field displayName di form (terisi otomatis) dipindahkan ke konfigurasi manual di UI 
    // untuk mencegah error 400 Bad Request saat simpan layout view.
    /*
    try {
      const cmService = strapi.plugin('content-manager').service('content-types');
      const displayNameHiddenContentTypes = [
        'plugin::siakad.mahasiswa',
        'plugin::siakad.dosen',
        'plugin::siakad.matakuliah',
        'plugin::siakad.jadwal',
      ];
  
      for (const contentType of displayNameHiddenContentTypes) {
        try {
          const config = await cmService.findConfiguration({ uid: contentType });
          if (config) {
            const updatedConfig = {
              ...config,
              metadatas: {
                ...config.metadatas,
                displayName: {
                  ...(config.metadatas?.displayName || {}),
                  edit: {
                    ...(config.metadatas?.displayName?.edit || {}),
                    visible: false,
                    editable: false,
                  },
                  list: {
                    ...(config.metadatas?.displayName?.list || {}),
                    visible: false,
                  },
                },
              },
            };
            await cmService.updateConfiguration({ uid: contentType }, updatedConfig);
            strapi.log.info(`[SIAKAD] Field displayName disembunyikan di form untuk ${contentType}.`);
          }
        } catch (err: unknown) {
          const errorMsg = err instanceof Error ? err.message : String(err);
          strapi.log.warn(`[SIAKAD] Error saat sembunyikan displayName untuk ${contentType}: ${errorMsg}`);
        }
      }
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      strapi.log.warn(`[SIAKAD] Error saat konfigurasi displayName hidden: ${errorMsg}`);
    }
    */
    /*
    // List view KRS: tambahkan createdAt dan tahunAkademik ke kolom yang ditampilkan
    try {
      const cmService = strapi.plugin('content-manager').service('content-types');
      const config = await cmService.findConfiguration({ uid: 'plugin::siakad.krs' });
      if (config?.layouts?.list && Array.isArray(config.layouts.list)) {
        const list = config.layouts.list as string[];
        const toAdd = ['tahunAkademik', 'createdAt'].filter((f) => !list.includes(f));
        if (toAdd.length > 0) {
          const updatedConfig = {
            ...config,
            layouts: {
              ...config.layouts,
              list: [...list, ...toAdd],
            },
          };
          await cmService.updateConfiguration({ uid: 'plugin::siakad.krs' }, updatedConfig);
          strapi.log.info(`[SIAKAD] Kolom ${toAdd.join(', ')} ditambahkan ke list view KRS.`);
        }
      }
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      strapi.log.warn(`[SIAKAD] Error saat konfigurasi list view KRS: ${errorMsg}`);
    }
    */
    /*
    // List view Mata Kuliah: tambahkan semester dan program (jurusan) ke kolom yang ditampilkan
    try {
      const cmService = strapi.plugin('content-manager').service('content-types');
      const config = await cmService.findConfiguration({ uid: 'plugin::siakad.matakuliah' });
      let list = (config?.layouts?.list && Array.isArray(config.layouts.list)) ? (config.layouts.list as string[]) : [];
      if (list.length === 0) {
        list = ['kode', 'nama', 'sks', 'semester', 'program'];
      }
      const toAdd: string[] = [];
      if (!list.includes('semester')) toAdd.push('semester');
      if (!list.includes('program')) toAdd.push('program');
      if (toAdd.length > 0) {
        const sksIndex = list.indexOf('sks');
        const insertIndex = sksIndex >= 0 ? sksIndex + 1 : list.indexOf('nama') >= 0 ? list.indexOf('nama') + 1 : list.length;
        const newList = [...list.slice(0, insertIndex), ...toAdd.filter((f) => !list.includes(f)), ...list.slice(insertIndex)];
        const updatedConfig = {
          ...config,
          layouts: {
            ...(config?.layouts || {}),
            list: newList,
          },
        };
        await cmService.updateConfiguration({ uid: 'plugin::siakad.matakuliah' }, updatedConfig);
        strapi.log.info(`[SIAKAD] Kolom ${toAdd.join(', ')} ditambahkan ke list view Mata Kuliah.`);
      }
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      strapi.log.warn(`[SIAKAD] Error saat konfigurasi list view Mata Kuliah: ${errorMsg}`);
    }
    */
    // Register middleware untuk memastikan Content Manager API selalu populate relasi KRS
    try {
        strapi.server.use(async (ctx, next) => {
            var _a, _b, _c, _d, _e, _f, _g;
            // Hanya untuk Content Manager API yang mengambil KRS
            const url = ctx.request.url || '';
            const isContentManagerKRS = url.includes('/content-manager/collection-types/plugin::siakad.krs') ||
                url.includes('/content-manager/relations/plugin::siakad.krs');
            // Tangkap endpoint relations untuk KRS: matakuliah, jadwal, mahasiswa, approvedBy
            const relationsMatch = url.match(/\/content-manager\/relations\/plugin::siakad\.krs\/([^\/\?]+)\/(matakuliah|jadwal|mahasiswa|approvedBy)/);
            const isRelationsForKRS = !!relationsMatch;
            // Skip untuk relations endpoint yang mengambil list relasi dengan query (bukan single relation)
            const isRelationsListEndpoint = url.includes('/content-manager/relations/plugin::siakad.krs/') &&
                url.includes('?') &&
                (url.includes('id=') || url.includes('_q=')) &&
                !isRelationsForKRS;
            if (isContentManagerKRS && ctx.method === 'GET' && !isRelationsListEndpoint) {
                // Selalu panggil next() dulu agar request diproses oleh Content Manager
                await next();
                // Handle relations endpoint: selalu isi dari DB (meski CM return 404/body kosong)
                if (isRelationsForKRS && relationsMatch) {
                    const krsDocumentId = relationsMatch[1];
                    const relationType = relationsMatch[2];
                    try {
                        let krs = await strapi.db.query('plugin::siakad.krs').findOne({
                            where: { documentId: krsDocumentId },
                            populate: [relationType],
                        });
                        if (!krs) {
                            krs = await strapi.db.query('plugin::siakad.krs').findOne({
                                where: { documentId: krsDocumentId },
                            });
                        }
                        let relationData = krs ? krs[relationType] : null;
                        const fkColMap = {
                            matakuliah: 'matakuliah_id',
                            jadwal: 'jadwal_id',
                            mahasiswa: 'mahasiswa_id',
                            approvedBy: 'approved_by_id',
                        };
                        const col = fkColMap[relationType] || `${relationType}_id`;
                        const targetUidMap = {
                            matakuliah: 'plugin::siakad.matakuliah',
                            jadwal: 'plugin::siakad.jadwal',
                            mahasiswa: 'plugin::siakad.mahasiswa',
                            approvedBy: 'plugin::siakad.dosen',
                        };
                        const targetUid = targetUidMap[relationType] || `plugin::siakad.${relationType}`;
                        const krsId = krs ? krs.id : null;
                        // Selalu coba baca FK dari raw query (paling andal), pakai krs.id
                        if (krsId) {
                            try {
                                const raw = await strapi.db.connection.raw(`SELECT matakuliah_id, jadwal_id, mahasiswa_id, approved_by_id FROM siakad_krs WHERE id = ? LIMIT 1`, [krsId]);
                                const row = (_b = (_a = raw === null || raw === void 0 ? void 0 : raw[0]) === null || _a === void 0 ? void 0 : _a[0]) !== null && _b !== void 0 ? _b : raw === null || raw === void 0 ? void 0 : raw[0];
                                const colCamel = relationType === 'approvedBy' ? 'approvedById' : relationType + 'Id';
                                const fk = (_c = row === null || row === void 0 ? void 0 : row[col]) !== null && _c !== void 0 ? _c : row === null || row === void 0 ? void 0 : row[colCamel];
                                if (fk != null) {
                                    const relEntity = await strapi.db.query(targetUid).findOne({
                                        where: { id: Number(fk) },
                                    });
                                    if (relEntity)
                                        relationData = relEntity;
                                }
                            }
                            catch (rawErr) {
                                strapi.log.debug(`[SIAKAD Middleware] Raw FK query failed for ${relationType}:`, rawErr.message);
                            }
                        }
                        if (relationData) {
                            const toResultItem = async (entity) => {
                                if (!entity || typeof entity !== 'object')
                                    return entity;
                                const e = entity;
                                if (e.displayName) {
                                    return {
                                        id: e.id,
                                        documentId: e.documentId,
                                        displayName: e.displayName,
                                        ...(e.publishedAt !== undefined && { publishedAt: e.publishedAt }),
                                        ...(e.updatedAt !== undefined && { updatedAt: e.updatedAt }),
                                    };
                                }
                                const fullEntity = await strapi.db.query(targetUid).findOne({
                                    where: { id: e.id },
                                });
                                if (fullEntity) {
                                    const fe = fullEntity;
                                    if (relationType === 'matakuliah') {
                                        const displayName = fe.displayName ||
                                            (fe.kode && fe.nama ? `${fe.kode} - ${fe.nama}` : fe.nama || fe.kode || String(fe.id));
                                        return {
                                            id: fe.id,
                                            documentId: fe.documentId,
                                            displayName,
                                            ...(fe.publishedAt !== undefined && { publishedAt: fe.publishedAt }),
                                            ...(fe.updatedAt !== undefined && { updatedAt: fe.updatedAt }),
                                        };
                                    }
                                    if (relationType === 'jadwal') {
                                        let displayName = fe.displayName;
                                        if (!displayName || String(displayName).trim() === '') {
                                            const parts = [];
                                            if (fe.hari)
                                                parts.push(String(fe.hari).charAt(0).toUpperCase() + String(fe.hari).slice(1));
                                            if (fe.jamMulai != null && fe.jamSelesai != null)
                                                parts.push(`${fe.jamMulai}-${fe.jamSelesai}`);
                                            if (fe.ruangan)
                                                parts.push(`R. ${fe.ruangan}`);
                                            if (fe.kelas)
                                                parts.push(`Kelas ${fe.kelas}`);
                                            displayName = parts.length > 0 ? parts.join(' | ') : `Jadwal #${fe.id}`;
                                        }
                                        return {
                                            id: fe.id,
                                            documentId: fe.documentId,
                                            displayName: String(displayName),
                                            ...(fe.publishedAt !== undefined && { publishedAt: fe.publishedAt }),
                                            ...(fe.updatedAt !== undefined && { updatedAt: fe.updatedAt }),
                                        };
                                    }
                                    // Mahasiswa: displayName atau NIM - Nama
                                    if (relationType === 'mahasiswa') {
                                        const displayName = fe.displayName ||
                                            (fe.nim && fe.nama ? `${fe.nim} - ${fe.nama}` : fe.nama || fe.nim || String(fe.id));
                                        return {
                                            id: fe.id,
                                            documentId: fe.documentId,
                                            displayName,
                                            ...(fe.publishedAt !== undefined && { publishedAt: fe.publishedAt }),
                                            ...(fe.updatedAt !== undefined && { updatedAt: fe.updatedAt }),
                                        };
                                    }
                                    // ApprovedBy (dosen): displayName atau NIDN - Nama
                                    if (relationType === 'approvedBy') {
                                        const displayName = fe.displayName ||
                                            (fe.nidn && fe.nama ? `${fe.nidn} - ${fe.nama}` : fe.nama || fe.nidn || String(fe.id));
                                        return {
                                            id: fe.id,
                                            documentId: fe.documentId,
                                            displayName,
                                            ...(fe.publishedAt !== undefined && { publishedAt: fe.publishedAt }),
                                            ...(fe.updatedAt !== undefined && { updatedAt: fe.updatedAt }),
                                        };
                                    }
                                    return {
                                        id: fe.id,
                                        documentId: fe.documentId,
                                        displayName: fe.displayName || fe.nama || String(fe.id),
                                        ...(fe.publishedAt !== undefined && { publishedAt: fe.publishedAt }),
                                        ...(fe.updatedAt !== undefined && { updatedAt: fe.updatedAt }),
                                    };
                                }
                                return {
                                    id: e.id,
                                    documentId: e.documentId,
                                    displayName: e.displayName || e.nama || String(e.id),
                                    ...(e.publishedAt !== undefined && { publishedAt: e.publishedAt }),
                                    ...(e.updatedAt !== undefined && { updatedAt: e.updatedAt }),
                                };
                            };
                            let formattedRelation = null;
                            if (Array.isArray(relationData)) {
                                formattedRelation = await Promise.all(relationData.map((item) => typeof item === 'object' && item.id ? toResultItem(item) : Promise.resolve({ id: item })));
                            }
                            else {
                                if (typeof relationData === 'object' && relationData.id) {
                                    formattedRelation = await toResultItem(relationData);
                                }
                                else {
                                    const relEntity = await strapi.db.query(`plugin::siakad.${relationType}`).findOne({
                                        where: { id: relationData },
                                    });
                                    if (relEntity)
                                        formattedRelation = await toResultItem(relEntity);
                                }
                            }
                            if (formattedRelation) {
                                const responseData = Array.isArray(formattedRelation) ? formattedRelation : [formattedRelation];
                                // Content Manager relations API expect { results, pagination } (bukan data + meta)
                                ctx.body = {
                                    pagination: {
                                        page: 1,
                                        pageSize: responseData.length,
                                        pageCount: 1,
                                        total: responseData.length,
                                    },
                                    results: responseData,
                                };
                                ctx.status = 200;
                                strapi.log.info(`[SIAKAD Middleware] Populated ${relationType} for KRS ${krsDocumentId} (id=${krsId})`);
                            }
                        }
                        else {
                            strapi.log.warn(`[SIAKAD Middleware] No ${relationType} for KRS ${krsDocumentId} (krsId=${krsId})`);
                        }
                    }
                    catch (err) {
                        strapi.log.warn(`[SIAKAD Middleware] Error populating ${relationType} for KRS ${krsDocumentId}:`, err.message);
                    }
                    return;
                }
                // Jangan modifikasi response lain jika status bukan 2xx
                if (ctx.status >= 300) {
                    return;
                }
                strapi.log.info(`[SIAKAD Middleware] Intercepting Content Manager response for: ${url}`);
                // Intercept response setelah Content Manager selesai
                // Strapi 5 list pakai ctx.body.results; single entry pakai ctx.body.data
                const hasList = Array.isArray((_d = ctx.body) === null || _d === void 0 ? void 0 : _d.results) || Array.isArray((_e = ctx.body) === null || _e === void 0 ? void 0 : _e.data);
                const hasSingle = ((_f = ctx.body) === null || _f === void 0 ? void 0 : _f.data) && !Array.isArray(ctx.body.data);
                if (hasList || hasSingle) {
                    // Jika response adalah single KRS entry (object, bukan array)
                    if (hasSingle) {
                        const entry = ctx.body.data;
                        const krsId = entry.id;
                        const krsDocumentId = entry.documentId;
                        if (krsId || krsDocumentId) {
                            try {
                                // Di Strapi 5, lebih baik gunakan documentId untuk query
                                let populated = null;
                                if (krsDocumentId) {
                                    populated = await strapi.db.query('plugin::siakad.krs').findOne({
                                        where: { documentId: krsDocumentId },
                                        populate: ['matakuliah', 'jadwal', 'mahasiswa', 'approvedBy'],
                                    });
                                }
                                if (!populated && krsId) {
                                    populated = await strapi.db.query('plugin::siakad.krs').findOne({
                                        where: { id: krsId },
                                        populate: ['matakuliah', 'jadwal', 'mahasiswa', 'approvedBy'],
                                    });
                                }
                                // Jika populate kosong tapi KRS ada, baca FK langsung dari DB (Strapi kadang tidak populate dari FK)
                                if (populated && (!populated.matakuliah || !populated.jadwal)) {
                                    try {
                                        const raw = await strapi.db.connection.raw(`SELECT matakuliah_id, jadwal_id FROM siakad_krs WHERE id = ? OR document_id = ? LIMIT 1`, [populated.id, krsDocumentId]);
                                        const row = ((_g = raw === null || raw === void 0 ? void 0 : raw[0]) === null || _g === void 0 ? void 0 : _g[0]) || (raw === null || raw === void 0 ? void 0 : raw[0]);
                                        if (row) {
                                            const mkId = row.matakuliah_id != null ? Number(row.matakuliah_id) : null;
                                            const jdId = row.jadwal_id != null ? Number(row.jadwal_id) : null;
                                            if (mkId && !populated.matakuliah) {
                                                const mk = await strapi.db.query('plugin::siakad.matakuliah').findOne({
                                                    where: { id: mkId },
                                                });
                                                if (mk)
                                                    populated.matakuliah = mk;
                                            }
                                            if (jdId && !populated.jadwal) {
                                                const jd = await strapi.db.query('plugin::siakad.jadwal').findOne({
                                                    where: { id: jdId },
                                                });
                                                if (jd)
                                                    populated.jadwal = jd;
                                            }
                                        }
                                    }
                                    catch (_) { }
                                }
                                strapi.log.debug(`[SIAKAD Middleware] Query result for KRS ${krsId || krsDocumentId}:`, {
                                    found: !!populated,
                                    hasMatakuliah: !!(populated === null || populated === void 0 ? void 0 : populated.matakuliah),
                                    hasJadwal: !!(populated === null || populated === void 0 ? void 0 : populated.jadwal),
                                });
                                if (populated) {
                                    // Extract relasi dari populated data
                                    let matakuliahRel = entry.matakuliah;
                                    let jadwalRel = entry.jadwal;
                                    if (populated.matakuliah) {
                                        if (typeof populated.matakuliah === 'object') {
                                            matakuliahRel = {
                                                id: populated.matakuliah.id,
                                                documentId: populated.matakuliah.documentId,
                                            };
                                        }
                                        else {
                                            // Jika hanya ID number, query untuk mendapatkan documentId
                                            const mk = await strapi.db.query('plugin::siakad.matakuliah').findOne({
                                                where: { id: populated.matakuliah },
                                            });
                                            if (mk) {
                                                matakuliahRel = {
                                                    id: mk.id,
                                                    documentId: mk.documentId,
                                                };
                                            }
                                        }
                                    }
                                    if (populated.jadwal) {
                                        if (typeof populated.jadwal === 'object') {
                                            jadwalRel = {
                                                id: populated.jadwal.id,
                                                documentId: populated.jadwal.documentId,
                                            };
                                        }
                                        else {
                                            // Jika hanya ID number, query untuk mendapatkan documentId
                                            const jd = await strapi.db.query('plugin::siakad.jadwal').findOne({
                                                where: { id: populated.jadwal },
                                            });
                                            if (jd) {
                                                jadwalRel = {
                                                    id: jd.id,
                                                    documentId: jd.documentId,
                                                };
                                            }
                                        }
                                    }
                                    // Merge populated data ke response
                                    // Pastikan format sesuai dengan yang diharapkan Content Manager
                                    const updatedEntry = {
                                        ...entry,
                                    };
                                    // Set matakuliah - prioritaskan dari populated jika entry kosong
                                    if (!entry.matakuliah && matakuliahRel) {
                                        updatedEntry.matakuliah = matakuliahRel;
                                    }
                                    else if (entry.matakuliah) {
                                        // Jika entry sudah punya, tetap gunakan tapi pastikan format benar
                                        updatedEntry.matakuliah = entry.matakuliah;
                                    }
                                    else if (populated.matakuliah) {
                                        // Fallback ke populated jika entry tidak punya
                                        const mk = populated.matakuliah;
                                        if (typeof mk === 'object') {
                                            updatedEntry.matakuliah = {
                                                id: mk.id,
                                                documentId: mk.documentId,
                                            };
                                        }
                                        else {
                                            // Query untuk mendapatkan documentId
                                            const mkFull = await strapi.db.query('plugin::siakad.matakuliah').findOne({
                                                where: { id: mk },
                                            });
                                            if (mkFull) {
                                                updatedEntry.matakuliah = {
                                                    id: mkFull.id,
                                                    documentId: mkFull.documentId,
                                                };
                                            }
                                        }
                                    }
                                    // Set jadwal - prioritaskan dari populated jika entry kosong
                                    if (!entry.jadwal && jadwalRel) {
                                        updatedEntry.jadwal = jadwalRel;
                                    }
                                    else if (entry.jadwal) {
                                        // Jika entry sudah punya, tetap gunakan tapi pastikan format benar
                                        updatedEntry.jadwal = entry.jadwal;
                                    }
                                    else if (populated.jadwal) {
                                        // Fallback ke populated jika entry tidak punya
                                        const jd = populated.jadwal;
                                        if (typeof jd === 'object') {
                                            updatedEntry.jadwal = {
                                                id: jd.id,
                                                documentId: jd.documentId,
                                            };
                                        }
                                        else {
                                            // Query untuk mendapatkan documentId
                                            const jdFull = await strapi.db.query('plugin::siakad.jadwal').findOne({
                                                where: { id: jd },
                                            });
                                            if (jdFull) {
                                                updatedEntry.jadwal = {
                                                    id: jdFull.id,
                                                    documentId: jdFull.documentId,
                                                };
                                            }
                                        }
                                    }
                                    // Set mahasiswa dan approvedBy jika belum ada
                                    if (!updatedEntry.mahasiswa && populated.mahasiswa) {
                                        updatedEntry.mahasiswa = populated.mahasiswa;
                                    }
                                    if (!updatedEntry.approvedBy && populated.approvedBy) {
                                        updatedEntry.approvedBy = populated.approvedBy;
                                    }
                                    ctx.body.data = updatedEntry;
                                    // Log detail untuk debugging
                                    strapi.log.info(`[SIAKAD Middleware] Populated KRS ${krsId || krsDocumentId} for Content Manager`, {
                                        url: url,
                                        hasMatakuliah: !!updatedEntry.matakuliah,
                                        hasJadwal: !!updatedEntry.jadwal,
                                        matakuliah: updatedEntry.matakuliah,
                                        jadwal: updatedEntry.jadwal,
                                        originalEntry: {
                                            hasMatakuliah: !!entry.matakuliah,
                                            hasJadwal: !!entry.jadwal,
                                            matakuliah: entry.matakuliah,
                                            jadwal: entry.jadwal,
                                        },
                                        populated: {
                                            hasMatakuliah: !!populated.matakuliah,
                                            hasJadwal: !!populated.jadwal,
                                        },
                                    });
                                }
                            }
                            catch (err) {
                                strapi.log.warn(`[SIAKAD Middleware] Error populating KRS ${krsId || krsDocumentId}:`, err.message);
                            }
                        }
                    }
                    // Jika response adalah array of KRS entries (list view: bisa results atau data)
                    const listData = Array.isArray(ctx.body.results) ? ctx.body.results : Array.isArray(ctx.body.data) ? ctx.body.data : null;
                    if (listData) {
                        const populatedEntries = await Promise.all(listData.map(async (entry) => {
                            const krsId = entry.id;
                            const krsDocumentId = entry.documentId;
                            if (krsId || krsDocumentId) {
                                try {
                                    let populated = null;
                                    if (krsId) {
                                        populated = await strapi.db.query('plugin::siakad.krs').findOne({
                                            where: { id: krsId },
                                            populate: ['matakuliah', 'jadwal', 'mahasiswa', 'approvedBy'],
                                        });
                                    }
                                    if (!populated && krsDocumentId) {
                                        populated = await strapi.db.query('plugin::siakad.krs').findOne({
                                            where: { documentId: krsDocumentId },
                                            populate: ['matakuliah', 'jadwal', 'mahasiswa', 'approvedBy'],
                                        });
                                    }
                                    if (populated) {
                                        // Helper: ambil displayName untuk list view (agar tampil nama, bukan documentId)
                                        const withDisplayName = async (rel, type) => {
                                            if (!rel)
                                                return rel;
                                            const id = typeof rel === 'object' ? rel.id : rel;
                                            if (!id)
                                                return rel;
                                            const uid = type === 'dosen' ? 'plugin::siakad.dosen' : `plugin::siakad.${type}`;
                                            const doc = await strapi.db.query(uid).findOne({ where: { id } });
                                            if (!doc)
                                                return typeof rel === 'object' ? rel : { id: rel, documentId: undefined };
                                            const d = doc;
                                            let displayName = d.displayName;
                                            if (!displayName) {
                                                if (type === 'matakuliah')
                                                    displayName = (d.kode && d.nama) ? `${d.kode} - ${d.nama}` : d.nama || d.kode;
                                                else if (type === 'jadwal') {
                                                    const parts = [];
                                                    if (d.hari)
                                                        parts.push(String(d.hari).charAt(0).toUpperCase() + String(d.hari).slice(1));
                                                    if (d.jamMulai != null && d.jamSelesai != null)
                                                        parts.push(`${d.jamMulai}-${d.jamSelesai}`);
                                                    if (d.ruangan)
                                                        parts.push(`R. ${d.ruangan}`);
                                                    displayName = parts.length ? parts.join(' | ') : `Jadwal #${id}`;
                                                }
                                                else if (type === 'mahasiswa')
                                                    displayName = (d.nim && d.nama) ? `${d.nim} - ${d.nama}` : d.nama || d.nim;
                                                else if (type === 'dosen')
                                                    displayName = (d.nidn && d.nama) ? `${d.nidn} - ${d.nama}` : d.nama || d.nidn;
                                            }
                                            return {
                                                id: doc.id,
                                                documentId: doc.documentId,
                                                displayName: displayName != null ? String(displayName) : undefined,
                                            };
                                        };
                                        let matakuliahRel = entry.matakuliah;
                                        let jadwalRel = entry.jadwal;
                                        let mahasiswaRel = entry.mahasiswa;
                                        let approvedByRel = entry.approvedBy;
                                        if (populated.matakuliah) {
                                            const id = typeof populated.matakuliah === 'object' ? populated.matakuliah.id : populated.matakuliah;
                                            matakuliahRel = await withDisplayName(id ? { id } : populated.matakuliah, 'matakuliah');
                                        }
                                        if (populated.jadwal) {
                                            const id = typeof populated.jadwal === 'object' ? populated.jadwal.id : populated.jadwal;
                                            jadwalRel = await withDisplayName(id ? { id } : populated.jadwal, 'jadwal');
                                        }
                                        if (populated.mahasiswa) {
                                            const id = typeof populated.mahasiswa === 'object' ? populated.mahasiswa.id : populated.mahasiswa;
                                            mahasiswaRel = await withDisplayName(id ? { id } : populated.mahasiswa, 'mahasiswa');
                                        }
                                        if (populated.approvedBy) {
                                            const id = typeof populated.approvedBy === 'object' ? populated.approvedBy.id : populated.approvedBy;
                                            approvedByRel = await withDisplayName(id ? { id } : populated.approvedBy, 'dosen');
                                        }
                                        return {
                                            ...entry,
                                            matakuliah: matakuliahRel,
                                            jadwal: jadwalRel,
                                            mahasiswa: mahasiswaRel,
                                            approvedBy: approvedByRel,
                                            // createdAt tetap nilai asli (ISO) agar admin bisa render tanggal dengan benar
                                        };
                                    }
                                }
                                catch (err) {
                                    strapi.log.warn(`[SIAKAD Middleware] Error populating KRS ${krsId || krsDocumentId}:`, err.message);
                                }
                            }
                            return { ...entry };
                        }));
                        if (Array.isArray(ctx.body.results)) {
                            ctx.body.results = populatedEntries;
                        }
                        else {
                            ctx.body.data = populatedEntries;
                        }
                    }
                }
            }
            else {
                await next();
            }
        });
        strapi.log.info('[SIAKAD] Middleware untuk populate Content Manager API registered');
    }
    catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        strapi.log.warn(`[SIAKAD] Error registering Content Manager middleware: ${errorMsg}`);
    }
    // ==================== MCP TOOLS REGISTRATION ====================
    // Register tools to allow AI interaction via Model Context Protocol
    try {
        const mcpPlugin = strapi.plugin('mcp');
        const mcpCustomService = mcpPlugin === null || mcpPlugin === void 0 ? void 0 : mcpPlugin.service('custom');
        if (mcpCustomService) {
            const { z } = require('zod');
            // Tool: Query (Find Many)
            mcpCustomService.registerTool({
                name: 'siakad_query',
                description: 'Search and retrieve entries from SIAKAD or CMS data.',
                argsSchema: z.object({
                    contentType: z.string().describe('UID of the content type (e.g., plugin::siakad.mahasiswa)'),
                    filters: z.record(z.any()).optional().describe('Standard Strapi filters object'),
                    populate: z.array(z.string()).optional().describe('Relations to populate'),
                    limit: z.number().optional().default(10).describe('Maximum results to return')
                }),
                callback: async (args) => {
                    const { contentType, filters, populate, limit } = args;
                    const result = await strapi.db.query(contentType).findMany({
                        where: filters,
                        populate,
                        limit
                    });
                    return {
                        content: [{ type: 'text', text: JSON.stringify(result) }]
                    };
                }
            });
            // Tool: Create Mahasiswa
            mcpCustomService.registerTool({
                name: 'siakad_create_mahasiswa',
                description: 'Create a new student (mahasiswa) entry with specific fields.',
                argsSchema: z.object({
                    nim: z.string().describe('Nomor Induk Mahasiswa'),
                    nama: z.string().describe('Nama Lengkap Mahasiswa'),
                    email: z.string().describe('Email Mahasiswa'),
                    telepon: z.string().optional().describe('Nomor Handphone / WhatsApp'),
                    tanggalLahir: z.string().optional().describe('Tanggal Lahir (YYYY-MM-DD)'),
                    tempatLahir: z.string().optional().describe('Kota tempat lahir'),
                    jenisKelamin: z.enum(['L', 'P']).optional().default('L').describe('Jenis Kelamin (L/P)'),
                    alamat: z.string().optional().describe('Alamat lengkap domisili'),
                    tahunMasuk: z.number().describe('Tahun angkatan (2020-2100)'),
                    semester: z.number().optional().default(1).describe('Semester saat ini'),
                    programId: z.string().optional().describe('Document ID of the Program Studi'),
                    statusMahasiswa: z.enum(['aktif', 'cuti', 'do', 'lulus', 'mengundurkan_diri']).optional().default('aktif'),
                }),
                callback: async (args) => {
                    const { nim, nama, email, programId, ...rest } = args;
                    // 1. Manage User Account
                    let usersPermRole = await strapi.db.query('plugin::users-permissions.role').findOne({
                        where: { name: 'Mahasiswa' }
                    });
                    let user = await strapi.db.query('plugin::users-permissions.user').findOne({
                        where: { $or: [{ username: nim }, { email }] }
                    });
                    if (!user) {
                        user = await strapi.service('plugin::users-permissions.user').add({
                            username: nim,
                            email: email,
                            password: nim, // Password is exactly the NIM
                            role: usersPermRole === null || usersPermRole === void 0 ? void 0 : usersPermRole.id,
                            confirmed: true,
                        });
                        strapi.log.info(`[SIAKAD] Created user for Mahasiswa: ${nim}`);
                    }
                    // 2. Create Mahasiswa Entry
                    const data = {
                        nim,
                        nama,
                        email,
                        displayName: `${nim} - ${nama}`,
                        user: user.id,
                        ...rest
                    };
                    if (programId)
                        data.program = programId;
                    const result = await strapi.documents('plugin::siakad.mahasiswa').create({
                        data,
                        status: 'published'
                    });
                    return {
                        content: [{ type: 'text', text: JSON.stringify(result) }]
                    };
                }
            });
            // Tool: Create Dosen
            mcpCustomService.registerTool({
                name: 'siakad_create_dosen',
                description: 'Create a new lecturer (dosen) entry.',
                argsSchema: z.object({
                    nidn: z.string().describe('NIDN atau NIP Dosen'),
                    nama: z.string().describe('Nama Lengkap Dosen (Tanpa gelar)'),
                    email: z.string().describe('Email Dosen'),
                    gelarDepan: z.string().optional().describe('Gelar di depan nama'),
                    gelarBelakang: z.string().optional().describe('Gelar di belakang nama'),
                    statusDosen: z.enum(['aktif', 'cuti', 'pensiun', 'non_aktif']).optional().default('aktif'),
                }),
                callback: async (args) => {
                    const { nidn, nama, email, ...rest } = args;
                    // 1. Manage User Account
                    let usersPermRole = await strapi.db.query('plugin::users-permissions.role').findOne({
                        where: { name: 'Dosen' }
                    });
                    let user = await strapi.db.query('plugin::users-permissions.user').findOne({
                        where: { $or: [{ username: nidn }, { email }] }
                    });
                    if (!user) {
                        user = await strapi.service('plugin::users-permissions.user').add({
                            username: nidn,
                            email: email,
                            password: `${nidn}@Siakad2024`, // Default password
                            role: usersPermRole === null || usersPermRole === void 0 ? void 0 : usersPermRole.id,
                            confirmed: true,
                        });
                        strapi.log.info(`[SIAKAD] Created user for Dosen: ${nidn}`);
                    }
                    // 2. Create Dosen Entry
                    const result = await strapi.documents('plugin::siakad.dosen').create({
                        data: {
                            nidn,
                            nama,
                            email,
                            displayName: `${nidn} - ${nama}`,
                            user: user.id,
                            ...rest
                        },
                        status: 'published'
                    });
                    return {
                        content: [{ type: 'text', text: JSON.stringify(result) }]
                    };
                }
            });
            // Tool: Create Mata Kuliah
            mcpCustomService.registerTool({
                name: 'siakad_create_matakuliah',
                description: 'Create a new course (mata kuliah) entry.',
                argsSchema: z.object({
                    kode: z.string().describe('Kode Mata Kuliah (contoh: MK001)'),
                    nama: z.string().describe('Nama Mata Kuliah'),
                    sks: z.number().min(1).max(6).describe('Jumlah SKS'),
                    semester: z.number().min(1).max(8).describe('Semester penawaran'),
                    jenis: z.enum(['wajib', 'pilihan', 'praktikum', 'tugas_akhir']).optional().default('wajib'),
                }),
                callback: async (args) => {
                    const { kode, nama, ...rest } = args;
                    const result = await strapi.documents('plugin::siakad.matakuliah').create({
                        data: {
                            kode,
                            nama,
                            displayName: `${kode} - ${nama}`,
                            ...rest
                        },
                        status: 'published'
                    });
                    return {
                        content: [{ type: 'text', text: JSON.stringify(result) }]
                    };
                }
            });
            // Tool: Create Entry (Generic)
            mcpCustomService.registerTool({
                name: 'siakad_create_entry',
                description: 'Create a new data entry for any content type.',
                argsSchema: z.object({
                    contentType: z.string().describe('UID of the content type'),
                    data: z.record(z.any()).describe('Data object for the new entry'),
                    status: z.enum(['published', 'draft']).optional().default('published').describe('Publishing status')
                }),
                callback: async (args) => {
                    const { contentType, data, status } = args;
                    const result = await strapi.documents(contentType).create({
                        data,
                        status: status || 'published'
                    });
                    return {
                        content: [{ type: 'text', text: JSON.stringify(result) }]
                    };
                }
            });
            strapi.log.info('[SIAKAD] MCP Write & Query Tools registered successfully');
        }
    }
    catch (err) {
        strapi.log.warn(`[SIAKAD] MCP Tool Registration skipped or failed: ${err.message}`);
    }
};
