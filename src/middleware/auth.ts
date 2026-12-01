import { Request, Response, NextFunction } from 'express';
import { count, eq } from 'drizzle-orm';
import { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { auditLogs, permissions, roles, users } from '../db/schema.ts';
import { ensureSeeded, MODULES } from '../db/seed.ts';

export type ModuleKey = (typeof MODULES)[number];
export type PermissionAction =
  | 'canCreate'
  | 'canRead'
  | 'canUpdate'
  | 'canDelete'
  | 'canApprove'
  | 'canExport';

export interface PermissionMatrix {
  [module: string]: {
    canCreate: boolean;
    canRead: boolean;
    canUpdate: boolean;
    canDelete: boolean;
    canApprove: boolean;
    canExport: boolean;
  };
}

export interface DbUserContext {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  roleId: number;
  roleCode: string;
  roleNameAr: string;
  roleNameEn: string;
  effectiveRoleCode: string;
  department: string | null;
  isActive: boolean;
}

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  dbUser?: DbUserContext;
  permissions?: PermissionMatrix;
}

export async function getOrCreateUser(decoded: DecodedIdToken) {
  await ensureSeeded();

  const existing = await db.select().from(users).where(eq(users.uid, decoded.uid));
  let roleIdToAssign: number | null = null;

  if (existing.length === 0) {
    const [{ value: userCount }] = await db.select({ value: count() }).from(users);
    const desiredCode = userCount === 0 ? 'super_admin' : 'teacher';
    const [roleRow] = await db.select().from(roles).where(eq(roles.code, desiredCode));
    if (roleRow) {
      roleIdToAssign = roleRow.id;
    } else {
      const allRoles = await db.select().from(roles);
      roleIdToAssign = allRoles[0].id;
    }
  }

  const email = decoded.email || `${decoded.uid}@edumanage.local`;
  const fullName = decoded.name || email.split('@')[0];
  const avatarUrl = decoded.picture || '';

  const [upserted] = await db
    .insert(users)
    .values({
      uid: decoded.uid,
      email,
      fullName,
      avatarUrl,
      roleId: roleIdToAssign ?? existing[0].roleId,
      lastLoginAt: new Date(),
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: {
        email,
        lastLoginAt: new Date(),
        ...(avatarUrl ? { avatarUrl } : {}),
      },
    })
    .returning();

  return upserted;
}

export async function loadRolePermissions(roleId: number): Promise<PermissionMatrix> {
  const rows = await db.select().from(permissions).where(eq(permissions.roleId, roleId));
  const matrix: PermissionMatrix = {};
  for (const row of rows) {
    matrix[row.module] = {
      canCreate: row.canCreate,
      canRead: row.canRead,
      canUpdate: row.canUpdate,
      canDelete: row.canDelete,
      canApprove: row.canApprove,
      canExport: row.canExport,
    };
  }
  return matrix;
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing bearer token' });
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.firebaseUser = decoded;

    const dbUser = await getOrCreateUser(decoded);
    if (!dbUser.isActive) {
      return res.status(403).json({ error: 'Account is deactivated. Contact administrator.' });
    }

    const [roleRow] = await db.select().from(roles).where(eq(roles.id, dbUser.roleId));
    let effectiveRole = roleRow;

    // Super Admin can safely preview exact server-side RBAC enforcement for any system role
    const previewRoleHeader = req.headers['x-preview-role'];
    if (
      roleRow.code === 'super_admin' &&
      typeof previewRoleHeader === 'string' &&
      previewRoleHeader.trim() !== '' &&
      previewRoleHeader !== 'super_admin'
    ) {
      const [previewRow] = await db
        .select()
        .from(roles)
        .where(eq(roles.code, previewRoleHeader.trim()));
      if (previewRow) {
        effectiveRole = previewRow;
      }
    }

    const matrix = await loadRolePermissions(effectiveRole.id);
    req.dbUser = {
      id: dbUser.id,
      uid: dbUser.uid,
      email: dbUser.email,
      fullName: dbUser.fullName,
      avatarUrl: dbUser.avatarUrl,
      roleId: dbUser.roleId,
      roleCode: roleRow.code,
      roleNameAr: effectiveRole.nameAr,
      roleNameEn: effectiveRole.nameEn,
      effectiveRoleCode: effectiveRole.code,
      department: dbUser.department,
      isActive: dbUser.isActive,
    };
    req.permissions = matrix;
    next();
  } catch (error) {
    console.error('Authentication error:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
  }
};

export const requirePermission = (module: ModuleKey, action: PermissionAction) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.permissions || !req.permissions[module] || !req.permissions[module][action]) {
      return res.status(403).json({
        error: 'Forbidden: Insufficient permissions for this operation',
        module,
        action,
      });
    }
    next();
  };
};

export async function logAudit(
  user: DbUserContext | undefined,
  action: string,
  module: string,
  entityId: string | number,
  details: string
) {
  try {
    await db.insert(auditLogs).values({
      userId: user?.id ?? null,
      userEmail: user?.email ?? '',
      userName: user?.fullName ?? 'System',
      action,
      module,
      entityId: String(entityId),
      details,
    });
  } catch (err) {
    console.error('Audit log insert failed:', err);
  }
}
