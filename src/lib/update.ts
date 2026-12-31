export type Release = { version: string; url: string; bytes: number };

export const RELEASES_API = 'https://api.github.com/repos/Varun2024/Pennary/releases/latest';
export const RELEASE_PAGE = 'https://github.com/Varun2024/Pennary/releases/latest';
const DOWNLOAD_PREFIX = 'https://github.com/Varun2024/Pennary/releases/download/';
const APK_NAME = 'Pennary.apk';
const MAX_APK_BYTES = 400 * 1024 * 1024;

function parts(version: string): [number, number, number] | null {
  const match = /^v?(\d{1,4})\.(\d{1,4})\.(\d{1,4})$/.exec(version.trim());
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}

/** Whether `latest` is a later version than `current`. Anything that is not three numbers is never newer. */
export function isNewer(latest: string, current: string): boolean {
  const a = parts(latest);
  const b = parts(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i += 1) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  }
  return false;
}

/**
 * Picks the installable file out of GitHub's "latest release" answer. The answer comes from the
 * network, so every field is checked, and the download must sit under Pennary's own releases.
 */
export function readRelease(json: unknown): Release | null {
  if (typeof json !== 'object' || json === null) return null;
  const release = json as { tag_name?: unknown; draft?: unknown; prerelease?: unknown; assets?: unknown };
  if (release.draft === true || release.prerelease === true) return null;
  if (typeof release.tag_name !== 'string' || !parts(release.tag_name) || !Array.isArray(release.assets)) return null;
  for (const item of release.assets as unknown[]) {
    if (typeof item !== 'object' || item === null) continue;
    const asset = item as { name?: unknown; browser_download_url?: unknown; size?: unknown };
    if (asset.name !== APK_NAME || typeof asset.browser_download_url !== 'string' || typeof asset.size !== 'number') continue;
    if (!asset.browser_download_url.startsWith(DOWNLOAD_PREFIX) || asset.size <= 0 || asset.size > MAX_APK_BYTES) continue;
    return { version: release.tag_name.replace(/^v/, ''), url: asset.browser_download_url, bytes: asset.size };
  }
  return null;
}
