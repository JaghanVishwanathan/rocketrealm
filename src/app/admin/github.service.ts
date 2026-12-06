import { Injectable, signal } from '@angular/core';
import { SITE } from '../site.config';
import { Photo } from '../core/photo';

const API = 'https://api.github.com';
const KEY = 'rocketrealm-admin-token';
export const DATA_PATH = 'src/assets/data/photos.json';

export class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}
/** One entry of the commit tree. `sha: null` deletes the path. */
export interface TreeChange { path: string; sha: string | null; }

/**
 * Talks to the GitHub REST API with the owner's fine-grained token.
 * The token lives only in this browser's localStorage. Every write is one atomic commit to main,
 * which triggers the deploy workflow.
 */
@Injectable({ providedIn: 'root' })
export class GitHubService {
  private readonly cfg = SITE.admin;
  private readonly repoPath = `/repos/${this.cfg.owner}/${this.cfg.repo}`;
  readonly token = signal(localStorage.getItem(KEY) ?? '');
  readonly repoUrl = `https://github.com/${this.cfg.owner}/${this.cfg.repo}`;

  private async req<T>(path: string, opts: { method?: string; body?: unknown; raw?: boolean; token?: string } = {}): Promise<T> {
    const r = await fetch(API + path, {
      method: opts.method ?? 'GET',
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${opts.token ?? this.token()}`,
        Accept: opts.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(opts.body ? { 'Content-Type': 'application/json' } : {})
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined
    });
    if (!r.ok) {
      let msg = r.statusText;
      try { msg = (await r.json()).message || msg; } catch { /* not JSON */ }
      throw new ApiError(r.status, msg);
    }
    return (opts.raw ? r.text() : r.json()) as Promise<T>;
  }

  /**
   * The owner check. A token passes only if it belongs to the site owner's GitHub account
   * and that account can push to the site repository. Returns the login.
   */
  async verify(token: string): Promise<string> {
    let user: { login: string };
    try { user = await this.req('/user', { token }); }
    catch (e) { throw new Error(e instanceof ApiError && e.status === 401 ? 'GitHub did not accept this token (expired or mistyped?).' : 'Could not reach GitHub.'); }
    if (user.login.toLowerCase() !== this.cfg.owner.toLowerCase()) throw new Error(`This token belongs to @${user.login}, not the site owner.`);
    const repo = await this.req<{ permissions?: { push?: boolean } }>(this.repoPath, { token })
      .catch(() => { throw new Error(`This token has no access to ${this.cfg.repo}. Give it access to that repository.`); });
    if (!repo.permissions?.push) throw new Error(`@${user.login} cannot write to ${this.cfg.repo}.`);
    return user.login;
  }
  signIn(token: string) { localStorage.setItem(KEY, token); this.token.set(token); }
  signOut() { localStorage.removeItem(KEY); this.token.set(''); }

  /** The photo list as it is on GitHub right now (not the possibly older deployed copy). */
  async readPhotos(ref = this.cfg.branch): Promise<Photo[]> {
    const txt = await this.req<string>(`${this.repoPath}/contents/${DATA_PATH}?ref=${encodeURIComponent(ref)}`, { raw: true });
    return JSON.parse(txt);
  }

  async uploadBlob(data: Blob): Promise<string> {
    const content = await new Promise<string>((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(String(fr.result).split(',')[1]); fr.onerror = () => rej(fr.error);
      fr.readAsDataURL(data);
    });
    return (await this.req<{ sha: string }>(`${this.repoPath}/git/blobs`, { method: 'POST', body: { content, encoding: 'base64' } })).sha;
  }
  async uploadText(text: string): Promise<string> {
    return (await this.req<{ sha: string }>(`${this.repoPath}/git/blobs`, { method: 'POST', body: { content: text, encoding: 'utf-8' } })).sha;
  }

  /**
   * One atomic commit on top of the current branch head. `build` gets the photo list at that head
   * and returns the tree changes. If someone else pushed in between, it rebuilds on the new head and retries.
   */
  async commit(build: (current: Photo[]) => Promise<{ files: TreeChange[]; message: string }>): Promise<{ sha: string; url: string }> {
    const { branch } = this.cfg;
    for (let attempt = 0; ; attempt++) {
      const head = (await this.req<{ object: { sha: string } }>(`${this.repoPath}/git/ref/heads/${branch}`)).object.sha;
      const base = await this.req<{ tree: { sha: string } }>(`${this.repoPath}/git/commits/${head}`);
      const { files, message } = await build(await this.readPhotos(head));
      const tree = await this.req<{ sha: string }>(`${this.repoPath}/git/trees`, {
        method: 'POST',
        body: { base_tree: base.tree.sha, tree: files.map(f => ({ path: f.path, mode: '100644', type: 'blob', sha: f.sha })) }
      });
      const commit = await this.req<{ sha: string; html_url: string }>(`${this.repoPath}/git/commits`, {
        method: 'POST', body: { message, tree: tree.sha, parents: [head] }
      });
      try {
        await this.req(`${this.repoPath}/git/refs/heads/${branch}`, { method: 'PATCH', body: { sha: commit.sha, force: false } });
        return { sha: commit.sha, url: commit.html_url };
      } catch (e) {
        if (e instanceof ApiError && e.status === 422 && attempt < 2) continue;   // branch moved: rebuild on the new head
        if (e instanceof ApiError && e.status === 403) throw new Error('This token cannot write files. Give it "Contents: Read and write" permission.');
        throw e;
      }
    }
  }
}
