import { Request, Response, NextFunction } from 'express'
import { supabaseAdmin } from '../services/supabase'

export interface AuthRequest extends Request {
  user?: {
    id: string
    email: string
    role: string
  }
}

export const authenticate = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '')
    if (!token) return res.status(401).json({ error: 'No token provided' })

    // Supabase verifica el JWT automáticamente
    const { data: { user }, error } = await supabaseAdmin.auth.getUser(token)

    if (error || !user) return res.status(401).json({ error: 'Invalid token' })

    // Obtener perfil con el rol
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('id, email, role, is_active')
      .eq('id', user.id)
      .single()

    if (!profile || !profile.is_active) return res.status(401).json({ error: 'Account disabled' })

    req.user = { id: profile.id, email: profile.email, role: profile.role }
    next()
  } catch {
    res.status(401).json({ error: 'Authentication failed' })
  }
}

export const authorize = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' })
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'Forbidden' })
    next()
  }
}
