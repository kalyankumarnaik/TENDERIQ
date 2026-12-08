import { PrivateObjectStorage } from '@tenderiq/storage';

describe('PrivateObjectStorage Signed Download Tokens', () => {
  const storage = new PrivateObjectStorage({
    driver: 'local',
    localBasePath: './storage',
    signingSecret: 'test-vault-signing-secret-32chars',
  });

  it('issues and verifies short-lived signed download tokens', async () => {
    const tokenInfo = await storage.createSignedDownloadToken('vault/org-1/gst.pdf', 120);
    expect(tokenInfo.mode).toBe('local');
    const verified = storage.verifySignedDownloadToken(tokenInfo.urlOrToken);
    expect(verified).toEqual({ key: 'vault/org-1/gst.pdf' });
  });

  it('rejects tampered or expired download tokens', async () => {
    const tokenInfo = await storage.createSignedDownloadToken('vault/org-1/pan.pdf', -10);
    expect(storage.verifySignedDownloadToken(tokenInfo.urlOrToken)).toBeNull();
    expect(storage.verifySignedDownloadToken('invalid.signature')).toBeNull();
  });
});
