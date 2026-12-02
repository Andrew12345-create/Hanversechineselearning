/* Minimal static server for visual checks only. The real local-server.js mounts
   functions/server.js, which refuses to boot without DATABASE_URL; rendering the
   static pages needs none of that. */
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const app = express();
app.use(express.static(root, { extensions: ['html'] }));
app.listen(3100, () => console.log('static preview on http://localhost:3100'));
