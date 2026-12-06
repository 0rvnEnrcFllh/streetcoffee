import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApiApp } from '../server';

const app = createApiApp();

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const rawUrl = req.url || '/';
  if (rawUrl.startsWith('/api/index')) {
    const urlObj = new URL(rawUrl, 'http://localhost');
    const subPath = urlObj.searchParams.get('__path');
    if (subPath !== null) {
      urlObj.searchParams.delete('__path');
      const remainingQuery = urlObj.searchParams.toString();
      req.url = `/api/${subPath}${remainingQuery ? `?${remainingQuery}` : ''}`;
    }
  }
  return app(req, res);
}
