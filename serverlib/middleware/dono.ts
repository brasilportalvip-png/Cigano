import type { Response } from 'express';
import { requireAuth, type AuthenticatedRequest } from './auth.js';

function donoEmails(): string[] {
  return String(process.env.CIGANO_DONO_EMAILS || '').toLowerCase().split(/[,;\s]+/).filter(Boolean);
}

/** Só o dono entra: admin verificado no servidor ou e-mail autorizado. */
export async function exigirDono(req: AuthenticatedRequest, res: Response): Promise<boolean> {
  const ok = await requireAuth(req, res);
  if (!ok) return false;
  const email = String(req.user?.email || '').toLowerCase();
  const dono = req.hasAdminClaim === true || req.user?.role === 'admin' || (!!email && donoEmails().includes(email));
  if (!dono) {
    res.status(403).json({ error: 'Acesso exclusivo do Cigano (dono).', code: 'DONO_REQUIRED' });
    return false;
  }
  return true;
}
