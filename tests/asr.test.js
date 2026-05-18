/**
 * ASR 模块测试
 * 测试音频解析、mock降级、接口返回格式
 */

import { describe, it, expect } from 'jest';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASR_DIR = path.join(__dirname, '..', 'src', 'asr');

describe('ASR Module', () => {
  describe('audioFileParser', () => {
    it('should export parseAudioFile function', async () => {
      const { parseAudioFile } = await import(path.join(ASR_DIR, 'audioFileParser.js'));
      expect(typeof parseAudioFile).toBe('function');
    });

    it('should reject unsupported audio formats', async () => {
      const { parseAudioFile } = await import(path.join(ASR_DIR, 'audioFileParser.js'));
      await expect(parseAudioFile('/fake/file.ogg')).rejects.toThrow('Unsupported audio format');
    });

    it('should reject non-existent files', async () => {
      const { parseAudioFile } = await import(path.join(ASR_DIR, 'audioFileParser.js'));
      await expect(parseAudioFile('/fake/nonexistent.mp3')).rejects.toThrow('Audio file not found');
    });
  });

  describe('mockAsr', () => {
    it('should export MockASR and createMockASR', async () => {
      const { MockASR, createMockASR } = await import(path.join(ASR_DIR, 'mockAsr.js'));
      expect(typeof MockASR).toBe('function');
      expect(typeof createMockASR).toBe('function');
    });

    it('should return transcript with correct structure', async () => {
      const { createMockASR } = await import(path.join(ASR_DIR, 'mockAsr.js'));
      const mock = createMockASR();
      const result = await mock.transcribe('/fake/path.mp3');

      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBeGreaterThan(0);

      const firstEntry = result[0];
      expect(firstEntry).toHaveProperty('role');
      expect(firstEntry).toHaveProperty('content');
      expect(firstEntry).toHaveProperty('timestamp');
      expect(typeof firstEntry.role).toBe('string');
      expect(typeof firstEntry.content).toBe('string');
      expect(typeof firstEntry.timestamp).toBe('number');
    });

    it('should support different conversation types', async () => {
      const { createMockASR } = await import(path.join(ASR_DIR, 'mockAsr.js'));

      const standard = await createMockASR().transcribe('/fake/path.mp3');
      const postSurgery = await createMockASR({ conversationType: 'postSurgery' }).transcribe('/fake/path.mp3');
      const chronic = await createMockASR({ conversationType: 'chronic' }).transcribe('/fake/path.mp3');

      expect(standard).not.toEqual(postSurgery);
      expect(postSurgery).not.toEqual(chronic);
    });
  });

  describe('asrClient', () => {
    it('should export ASRClient class', async () => {
      const { ASRClient } = await import(path.join(ASR_DIR, 'asrClient.js'));
      expect(typeof ASRClient).toBe('function');
    });

    it('should use mock fallback when credentials are missing', async () => {
      const { ASRClient } = await import(path.join(ASR_DIR, 'asrClient.js'));
      const client = new ASRClient({ apiKey: '', apiUrl: '' });

      // Should fallback to mock
      const result = await client.transcribe('/fake/path.mp3', { duration: 60 });

      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBeGreaterThan(0);
    });

    it('should reject unsupported provider', async () => {
      const { ASRClient } = await import(path.join(ASR_DIR, 'asrClient.js'));
      const client = new ASRClient({
        provider: 'unsupported_provider',
        apiKey: 'fake-key',
        apiUrl: 'https://fake.url'
      });

      await expect(client.transcribe('/fake/path.mp3')).rejects.toThrow('Unsupported ASR provider');
    });
  });

  describe('index exports', () => {
    it('should export transcribe and createASRClient', async () => {
      const asrModule = await import(path.join(ASR_DIR, 'index.js'));
      expect(typeof asrModule.transcribe).toBe('function');
      expect(typeof asrModule.createASRClient).toBe('function');
    });

    it('should automatically use mock when no credentials', async () => {
      const { createASRClient } = await import(path.join(ASR_DIR, 'index.js'));
      const client = createASRClient({ apiKey: '', apiUrl: '' });

      const result = await client.transcribe('/fake/path.mp3');
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('end-to-end workflow', () => {
    it('should complete transcribe workflow with mock', async () => {
      const { createASRClient } = await import(path.join(ASR_DIR, 'index.js'));

      const client = createASRClient({ useMock: true });
      const result = await client.transcribe('/fake/audio.mp3');

      // Verify structure
      expect(Array.isArray(result)).toBe(true);
      result.forEach(entry => {
        expect(entry).toHaveProperty('role');
        expect(entry).toHaveProperty('content');
        expect(entry).toHaveProperty('timestamp');
      });

      // Verify conversation flow
      const roles = result.map(e => e.role);
      expect(roles).toContain('随访员');
      expect(roles).toContain('患者');
    });
  });
});