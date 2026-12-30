// Cloudflare entry: public/ is served as static assets, /api/* runs inside one
// Durable Object so that the MongoDB connection stays open between requests.
import { DurableObject } from 'cloudflare:workers';
import { handleAsNodeRequest } from 'cloudflare:node';
import app from './server.js';

export class App extends DurableObject {
  async fetch(request) {
    try { await app.ready(); } catch (e) { console.error('MongoDB:', e.message); }
    return handleAsNodeRequest(3000, request);
  }
}
export default {
  fetch(request, env) {
    return env.APP.get(env.APP.idFromName('main'), { locationHint: 'apac' }).fetch(request);
  },
};
