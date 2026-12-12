import { Router } from 'express';
import { HttpError } from './helpers.js';

// Hard-coded demo logins (real authentication is out of scope for the prototype).
export const DEMO_LOGINS = ['ananya', 's-2', 'mentor-rao', 'mentor-iyer', 'admin'];

export function authRoutes(store) {
  const r = Router();
  r.get('/demo-users', (_req, res) => {
    res.json(DEMO_LOGINS.map((id) => store.getUser(id)).filter(Boolean));
  });
  r.post('/login', (req, res) => {
    const { userId } = req.body ?? {};
    if (!DEMO_LOGINS.includes(userId)) throw new HttpError(401, 'Unknown demo user');
    res.json(store.getUser(userId));
  });
  return r;
}
