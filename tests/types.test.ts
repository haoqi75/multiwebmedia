import { describe, expect, test } from 'bun:test';
import {
  detectKind,
  normalizeMediaUrl,
  proxiedStreamUrl,
  titleFromUrl,
} from '../client/src/types';

describe('client media type helpers', () => {
  test('detects audio and video kinds from MIME types and extensions', () => {
    expect(detectKind('song.flac')).toBe('audio');
    expect(detectKind('clip.mkv')).toBe('video');
    expect(detectKind('anything', 'audio/mpeg')).toBe('audio');
    expect(detectKind('anything', 'video/mp4')).toBe('video');
    expect(detectKind('no-extension')).toBe('video');
  });

  test('normalizes media URLs and rejects unsupported schemes', () => {
    expect(normalizeMediaUrl(' https://example.com/a.mp4 ')).toBe('https://example.com/a.mp4');
    expect(normalizeMediaUrl('example.com/a.mp4')).toBe('https://example.com/a.mp4');
    expect(normalizeMediaUrl('ftp://example.com/a.mp4')).toBeNull();
    expect(normalizeMediaUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeMediaUrl('   ')).toBeNull();
  });

  test('builds proxied stream URLs with encoded origin', () => {
    expect(proxiedStreamUrl('https://example.com/a.mp4?x=1&y=2')).toBe(
      `/api/stream?url=${encodeURIComponent('https://example.com/a.mp4?x=1&y=2')}`,
    );
  });

  test('derives a decoded title from a URL path', () => {
    expect(titleFromUrl('https://example.com/videos/%E6%B5%8B%E8%AF%95.mp4')).toBe('测试.mp4');
    expect(titleFromUrl('https://example.com/')).toBe('https://example.com/');
  });
});
