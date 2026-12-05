# Security Specification — Sistem Informasi Akademik & BK Siswa

## 1. Data Invariants
1. **Default-Deny Baseline**: Every unauthenticated or unverified request (`request.auth == null` or `email_verified != true`) is denied.
2. **PII & Role Isolation**: User profiles (`users`) containing `email` and `nip` are only readable by `isAdmin()` or the owning user (`resource.data.email == request.auth.token.email`), and users cannot escalate their own `role` or `is_guru_bk`.
3. **Class & Subject Ownership**: Teachers can only read/write `absensi_wali_kelas`, `absensi_mapel`, and `nilai_mapel` for classes/subjects they are assigned to (`wali_kelas_email` / `guru_email`), while Admins retain override access.
4. **Counseling (BK) Isolation**: Only Admins or assigned Guru BK can create/update `catatan_bk_siswa`; Wali Kelas have read-only access to records for their own homeroom class (`wali_kelas_email`).
5. **Strict Field & Size Bounds**: All document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), all strings enforce explicit `.size()` limits, and `skor` is bounded `0..100`.
6. **Temporal Integrity**: `createdAt == request.time` on creation (immutable on update), `updatedAt == request.time` on both create and update.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read on `/users` -> `PERMISSION_DENIED`.
2. Unverified email token (`email_verified: false`) pretending to be admin -> `PERMISSION_DENIED`.
3. Teacher self-escalating `role: "admin"` or `is_guru_bk: true` on `/users/{id}` update -> `PERMISSION_DENIED`.
4. Shadow field injection (`isVerified: true`) on `/siswa/{id}` create -> `PERMISSION_DENIED`.
5. Oversized string (`nama_siswa` > 120 chars) on `/siswa/{id}` -> `PERMISSION_DENIED`.
6. Out-of-range score (`skor: 150` or `skor: -5`) on `/nilai_mapel/{id}` -> `PERMISSION_DENIED`.
7. Non-wali-kelas attempting to write `/absensi_wali_kelas/{id}` -> `PERMISSION_DENIED`.
8. Non-subject-teacher attempting to modify `/nilai_mapel/{id}` -> `PERMISSION_DENIED`.
9. Wali kelas attempting to mutate or delete `/catatan_bk_siswa/{id}` (read-only role) -> `PERMISSION_DENIED`.
10. Client-forged `createdAt` timestamp not equal to `request.time` -> `PERMISSION_DENIED`.
11. Poisoned document ID (`../../admin` or >128 chars) -> `PERMISSION_DENIED`.
12. Blanket `list` query by teacher on another teacher's `absensi_mapel` -> `PERMISSION_DENIED`.
