/**
 * 解析 MP3/WAV 音频文件，提取元数据
 * @param {string} filePath - 音频文件路径
 * @returns {Promise<{duration: number, sampleRate: number, channels: number, format: string}>}
 */
export async function parseAudioFile(filePath) {
  const fs = await import('fs');
  const path = await import('path');
  const ext = path.extname(filePath).toLowerCase();

  if (!['.mp3', '.wav'].includes(ext)) {
    throw new Error(`Unsupported audio format: ${ext}. Only MP3 and WAV are supported.`);
  }

  if (!fs.existsSync(filePath)) {
    throw new Error(`Audio file not found: ${filePath}`);
  }

  const stats = fs.statSync(filePath);
  const fileSize = stats.size;

  // WAV 文件解析
  if (ext === '.wav') {
    const buffer = fs.readFileSync(filePath);
    return parseWavHeader(buffer, fileSize);
  }

  // MP3 文件简化元数据（不含真实编解码库时的近似估算）
  // 实际项目中可用 music-metadata 库获取准确信息
  const duration = Math.round(fileSize / (128 * 1024 / 8)); // 粗略估算：128kbps MP3
  return {
    duration,
    sampleRate: 44100,
    channels: 2,
    format: 'MP3',
    fileSize
  };
}

/**
 * 解析 WAV 文件头获取元数据
 */
function parseWavHeader(buffer, fileSize) {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);

  // RIFF 头
  const riff = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  if (riff !== 'RIFF') {
    throw new Error('Invalid WAV file: missing RIFF header');
  }

  // WAVE 头
  const wave = String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11));
  if (wave !== 'WAVE') {
    throw new Error('Invalid WAV file: missing WAVE header');
  }

  // 寻找 fmt chunk
  let offset = 12;
  let sampleRate = 0, channels = 0, bitsPerSample = 0, byteRate = 0;

  while (offset < buffer.length - 8) {
    const chunkId = String.fromCharCode(
      view.getUint8(offset),
      view.getUint8(offset + 1),
      view.getUint8(offset + 2),
      view.getUint8(offset + 3)
    );
    const chunkSize = view.getUint32(offset + 4, true);

    if (chunkId === 'fmt ') {
      channels = view.getUint16(offset + 10, true);
      sampleRate = view.getUint32(offset + 12, true);
      bitsPerSample = view.getUint16(offset + 22, true);
      byteRate = view.getUint32(offset + 16, true);
      break;
    }

    offset += 8 + chunkSize;
  }

  if (sampleRate === 0) {
    throw new Error('Invalid WAV file: missing fmt chunk');
  }

  // 计算时长（秒）
  const duration = byteRate > 0 ? Math.round(fileSize / byteRate) : 0;

  return {
    duration,
    sampleRate,
    channels,
    bitsPerSample,
    format: 'WAV',
    fileSize
  };
}

export default { parseAudioFile };