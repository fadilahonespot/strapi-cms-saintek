/**
 * Lifecycle Hooks untuk Dosen
 * Otomatis membuat User (login) saat Dosen dibuat/dipublish, dan mengaitkannya.
 */

const DOSEN_ROLE_NAMES = ['Dosen', 'dosen'];
const DEFAULT_PASSWORD_MIN_LENGTH = 6;

// Flag untuk mencegah infinite loop saat update internal
const updatingUser = new Set<number>();

type DosenEvent = {
  result?: { id?: number; documentId?: string; user?: { id?: number }; nidn?: string; email?: string; nama?: string };
  params?: { data?: Record<string, unknown>; where?: Record<string, unknown> };
  state?: Map<unknown, unknown>;
};

function getDosenData(event: DosenEvent) {
  const { result, params } = event;
  if (!result?.id) return null;
  const data = params?.data ?? result;
  const nidn = (data?.nidn ?? result?.nidn) as string | undefined;
  const email = (data?.email ?? result?.email) as string | undefined;
  const nama = (data?.nama ?? result?.nama) as string | undefined;
  return { id: result.id, documentId: result.documentId, nidn, email, nama, user: result?.user };
}

/**
 * Update displayName untuk Dosen dengan format "NIDN - Nama"
 */
async function updateDisplayName(dosenId: number, nidn?: string, nama?: string, skipLifecycle = false) {
  if (updatingUser.has(dosenId)) {
    return; // Skip jika sedang update user
  }

  try {
    // Ambil data lengkap jika nidn/nama tidak diberikan
    let dosenNidn = nidn;
    let dosenNama = nama;
    
    if (!dosenNidn || !dosenNama) {
      const dosen = await strapi.db.query('plugin::siakad.dosen').findOne({
        where: { id: dosenId },
      });
      if (dosen) {
        dosenNidn = dosenNidn || (dosen as any).nidn;
        dosenNama = dosenNama || (dosen as any).nama;
      }
    }

    if (dosenNidn && dosenNama) {
      const displayName = `${dosenNidn} - ${dosenNama}`;
      
      if (skipLifecycle) {
        strapi.db.lifecycles.disable();
      }
      try {
        await strapi.db.query('plugin::siakad.dosen').update({
          where: { id: dosenId },
          data: { displayName },
        });
      } finally {
        if (skipLifecycle) {
          strapi.db.lifecycles.enable();
        }
      }
    }
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    strapi.log.warn(`[siakad:dosen] Error saat update displayName: ${errorMsg}`);
  }
}

async function ensureUserForDosen(dosenId: number, data: { nidn: string; email: string; nama?: string }, skipLifecycle = false) {
  // Wrap seluruh fungsi dengan try-catch untuk memastikan tidak ada error yang throw
  try {
    const { nidn, email, nama } = data;
    if (!email || !nidn) {
      strapi.log.warn('[siakad:dosen] ensureUserForDosen: email atau nidn kosong.');
      return;
    }

    // Cegah infinite loop
    if (updatingUser.has(dosenId)) {
      strapi.log.warn(`[siakad:dosen] Update untuk dosen ${dosenId} sedang diproses, skip.`);
      return;
    }

    updatingUser.add(dosenId);

    try {
    let roles;
    try {
      roles = await strapi.db.query('plugin::users-permissions.role').findMany({
        where: { name: { $in: DOSEN_ROLE_NAMES } },
      });
    } catch (roleErr: unknown) {
      const roleErrorMsg = roleErr instanceof Error ? roleErr.message : String(roleErr);
      strapi.log.error(`[siakad:dosen] Error saat query role: ${roleErrorMsg}`);
      return;
    }
    
    const role = roles[0];
    if (!role) {
      strapi.log.warn(
        '[siakad:dosen] Role "Dosen" tidak ditemukan. Buat role di Settings → Users & Permissions → Roles.'
      );
      return;
    }

    let existing;
    try {
      existing = await strapi.db.query('plugin::users-permissions.user').findOne({
        where: { $or: [{ email }, { username: String(nidn) }] },
      });
    } catch (findErr: unknown) {
      const findErrorMsg = findErr instanceof Error ? findErr.message : String(findErr);
      strapi.log.error(`[siakad:dosen] Error saat cari existing user: ${findErrorMsg}`);
      return;
    }
    if (existing) {
      // Disable lifecycle sementara untuk mencegah loop
      if (skipLifecycle) {
        strapi.db.lifecycles.disable();
      }
      try {
        await strapi.db.query('plugin::siakad.dosen').update({
          where: { id: dosenId },
          data: { user: existing.id },
        });
        strapi.log.info(`[siakad:dosen] Dosen ${nidn} di-link ke user yang sudah ada (${existing.id}).`);
      } catch (updateErr: unknown) {
        const updateErrorMsg = updateErr instanceof Error ? updateErr.message : String(updateErr);
        strapi.log.error(`[siakad:dosen] Error saat link dosen ke existing user: ${updateErrorMsg}`);
        // Jangan throw - biarkan proses tetap berjalan
      } finally {
        if (skipLifecycle) {
          strapi.db.lifecycles.enable();
        }
      }
      return;
    }

    let userService;
    try {
      userService = strapi.plugin('users-permissions').service('user');
    } catch (serviceErr: unknown) {
      const serviceErrorMsg = serviceErr instanceof Error ? serviceErr.message : String(serviceErr);
      strapi.log.error(`[siakad:dosen] Error saat get user service: ${serviceErrorMsg}`);
      return;
    }
    
    const rawPassword =
      String(nidn).length >= DEFAULT_PASSWORD_MIN_LENGTH
        ? String(nidn)
        : String(nidn).padEnd(DEFAULT_PASSWORD_MIN_LENGTH, '0');

    const userData: Record<string, unknown> = {
      username: String(nidn),
      email,
      password: rawPassword,
      provider: 'local',
      role: role.id,
      confirmed: true,
      blocked: false,
    };

    let newUser;
    try {
      newUser = await userService.add(userData);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      const errorStack = err instanceof Error ? err.stack : undefined;
      strapi.log.error(`[siakad:dosen] Error saat membuat user: ${errorMsg}`);
      if (errorStack) {
        strapi.log.debug(`[siakad:dosen] Stack trace: ${errorStack}`);
      }
      
      // Log error tapi jangan throw - biarkan publish tetap berhasil
      strapi.log.error(`[siakad:dosen] Gagal membuat user, tetapi publish tetap dilanjutkan. Error: ${errorMsg}`);
      return;
    }

    if (!newUser?.id) {
      strapi.log.error('[siakad:dosen] Gagal membuat user (newUser tidak memiliki id).');
      return;
    }

    // Pastikan password ter-hash dengan benar dengan edit() lagi
    // Ini penting karena userService.add() mungkin tidak hash password dengan benar di lifecycle
    try {
      await userService.edit(newUser.id, { password: rawPassword });
      strapi.log.info(`[siakad:dosen] Password di-verifikasi/di-set ulang untuk user ${newUser.id} (memastikan hash benar)`);
    } catch (pwdErr: unknown) {
      const pwdErrorMsg = pwdErr instanceof Error ? pwdErr.message : String(pwdErr);
      strapi.log.warn(`[siakad:dosen] Warning: Error saat verifikasi password: ${pwdErrorMsg}`);
      // Jangan return - user sudah dibuat
    }

    // Disable lifecycle sementara untuk mencegah loop
    if (skipLifecycle) {
      strapi.db.lifecycles.disable();
    }
    try {
      await strapi.db.query('plugin::siakad.dosen').update({
        where: { id: dosenId },
        data: { user: newUser.id },
      });
    } catch (updateErr: unknown) {
      const updateErrorMsg = updateErr instanceof Error ? updateErr.message : String(updateErr);
      strapi.log.error(`[siakad:dosen] Error saat update dosen dengan user: ${updateErrorMsg}`);
      // Jangan throw - biarkan proses tetap berjalan
    } finally {
      if (skipLifecycle) {
        strapi.db.lifecycles.enable();
      }
    }

    strapi.log.info(
      `[siakad:dosen] User otomatis dibuat untuk ${nama || nidn} (${nidn}). Login: username=${nidn}, password=${rawPassword}`
    );
    } catch (innerErr: unknown) {
      // Catch semua error di dalam try block
      const innerErrorMsg = innerErr instanceof Error ? innerErr.message : String(innerErr);
      strapi.log.error(`[siakad:dosen] Error di dalam ensureUserForDosen: ${innerErrorMsg}`);
      // Jangan throw - biarkan publish tetap berhasil
    } finally {
      // Hapus flag setelah selesai
      updatingUser.delete(dosenId);
    }
  } catch (outerErr: unknown) {
    // Catch semua error di level terluar
    const outerErrorMsg = outerErr instanceof Error ? outerErr.message : String(outerErr);
    strapi.log.error(`[siakad:dosen] Error di level terluar ensureUserForDosen: ${outerErrorMsg}`);
    // Pastikan flag dihapus meskipun ada error
    updatingUser.delete(dosenId);
    // Jangan throw - biarkan publish tetap berhasil
  }
}

/**
 * Hapus user terkait ketika dosen dihapus
 */
async function deleteUserForDosen(dosenId: number) {
  try {
    // Ambil data dosen dengan relasi user sebelum dihapus
    const dosen = await strapi.db.query('plugin::siakad.dosen').findOne({
      where: { id: dosenId },
      populate: ['user'],
    });

    if (!dosen) {
      strapi.log.warn(`[siakad:dosen] Dosen dengan id ${dosenId} tidak ditemukan.`);
      return;
    }

    // Jika dosen punya user terkait, hapus user tersebut
    if (dosen.user?.id) {
      const userId = dosen.user.id;
      try {
        await strapi.db.query('plugin::users-permissions.user').delete({
          where: { id: userId },
        });
        strapi.log.info(`[siakad:dosen] User dengan id ${userId} berhasil dihapus karena dosen ${dosenId} dihapus.`);
      } catch (deleteErr: unknown) {
        const deleteErrorMsg = deleteErr instanceof Error ? deleteErr.message : String(deleteErr);
        strapi.log.error(`[siakad:dosen] Error saat hapus user ${userId}: ${deleteErrorMsg}`);
        // Jangan throw - biarkan proses delete dosen tetap berjalan
      }
    } else {
      strapi.log.debug(`[siakad:dosen] Dosen ${dosenId} tidak punya user terkait, skip hapus user.`);
    }
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    strapi.log.error(`[siakad:dosen] Error saat deleteUserForDosen untuk dosen ${dosenId}: ${errorMsg}`);
    // Jangan throw - biarkan proses delete dosen tetap berjalan
  }
}

export default {
  async beforeCreate(event: DosenEvent) {
    const { params } = event;
    const data = params?.data ?? {};
    const nidn = data?.nidn as string | undefined;
    const nama = data?.nama as string | undefined;
    
    if (nidn && nama) {
      (data as any).displayName = `${nidn} - ${nama}`;
    }
  },

  async beforeUpdate(event: DosenEvent) {
    const { params } = event;
    const data = params?.data ?? {};
    const nidn = data?.nidn as string | undefined;
    const nama = data?.nama as string | undefined;
    
    // Jika nidn atau nama diupdate, update juga displayName
    if (nidn !== undefined || nama !== undefined) {
      const result = event.result;
      const finalNidn = nidn ?? (result as any)?.nidn;
      const finalNama = nama ?? (result as any)?.nama;
      
      if (finalNidn && finalNama) {
        (data as any).displayName = `${finalNidn} - ${finalNama}`;
      }
    }
  },

  async afterCreate(event: DosenEvent) {
    const payload = getDosenData(event);
    if (!payload || payload.user?.id) return;
    if (!payload.nidn || !payload.email) {
      strapi.log.warn('[siakad:dosen] afterCreate: email atau nidn kosong, skip buat user.');
      return;
    }
    
    // Update displayName jika belum diisi
    if (payload.nidn && payload.nama) {
      await updateDisplayName(payload.id, payload.nidn, payload.nama, true);
    }
    
    try {
      await ensureUserForDosen(payload.id, {
        nidn: payload.nidn,
        email: payload.email,
        nama: payload.nama,
      }, true); // Skip lifecycle untuk mencegah loop
    } catch (err: unknown) {
      strapi.log.error('[siakad:dosen] Error saat buat user:', err instanceof Error ? err.message : err);
    }
  },

  async afterUpdate(event: DosenEvent) {
    const { result, params } = event;
    if (!result?.id) return;
    
    // Skip jika ini adalah update internal (hanya mengubah field user)
    if (updatingUser.has(result.id)) {
      return;
    }
    
    // Update displayName jika nidn atau nama diupdate
    const data = params?.data ?? {};
    const nidn = (data?.nidn ?? result?.nidn) as string | undefined;
    const nama = (data?.nama ?? result?.nama) as string | undefined;
    
    if (nidn !== undefined || nama !== undefined) {
      await updateDisplayName(result.id, nidn, nama, true);
    }
    
    // Skip jika sudah punya user
    if (result.user?.id) return;
    
    // Skip jika update hanya untuk field lain (bukan nidn/email)
    const isUpdatingUserFields = data.nidn !== undefined || data.email !== undefined || data.nama !== undefined;
    if (!isUpdatingUserFields && result.user) {
      return;
    }
    
    const email = (data?.email ?? result?.email) as string | undefined;
    
    if (!nidn || !email) return;
    
    try {
      await ensureUserForDosen(result.id, { nidn, email, nama }, true); // Skip lifecycle untuk mencegah loop
    } catch (err: unknown) {
      strapi.log.error('[siakad:dosen] afterUpdate: Error saat buat user:', err instanceof Error ? err.message : err);
    }
  },

  async beforeDelete(event: DosenEvent) {
    const { params } = event;
    if (!params?.where) return;

    try {
      // Ambil id dosen yang akan dihapus
      const where = params.where as Record<string, unknown>;
      
      // Cek apakah single delete berdasarkan id
      if (where.id !== undefined) {
        if (typeof where.id === 'number') {
          // Single delete
          await deleteUserForDosen(where.id);
        } else if (typeof where.id === 'object' && where.id !== null) {
          // Bulk delete dengan $in
          const idObj = where.id as { $in?: number[] };
          if ('$in' in idObj && Array.isArray(idObj.$in)) {
            for (const dosenId of idObj.$in) {
              await deleteUserForDosen(dosenId);
            }
          }
        }
      } else {
        // Complex query atau kondisi lain - perlu ambil dosen dulu
        const dosens = await strapi.db.query('plugin::siakad.dosen').findMany({
          where: where,
          populate: ['user'],
        });
        
        for (const dosen of dosens) {
          if (dosen.id) {
            await deleteUserForDosen(dosen.id);
          }
        }
      }
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      strapi.log.error(`[siakad:dosen] beforeDelete: Error saat hapus user terkait: ${errorMsg}`);
      // Jangan throw - biarkan proses delete dosen tetap berjalan
    }
  },
};
