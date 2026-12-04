// Netlify Function: the real Bug Syndicate backend. Serves /api/* from Postgres (Neon),
// one isolated sandbox per tester (x-sandbox header), same business rules as the simulator.
import { handleHttp } from '../../server/http';

export default async (req: Request) => handleHttp(req);

export const config = {
  path: '/api/*',
};
