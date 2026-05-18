/**
 * API/CLI模块测试
 */

import { describe, it, expect } from 'jest';
import { parseArgs } from '../src/api/cli.js';

describe('CLI参数解析', () => {
  it('应正确解析--audio参数', () => {
    const args = ['node', 'cli.js', '--audio', 'test.mp3'];
    const result = parseArgs(args);
    expect(result.audio).toBe('test.mp3');
  });

  it('应正确解析--emr-json参数', () => {
    const args = ['node', 'cli.js', '--emr-json', '{"patient_id":"P001"}'];
    const result = parseArgs(args);
    expect(result.emrJson).toBe('{"patient_id":"P001"}');
  });

  it('应正确解析--output参数', () => {
    const args = ['node', 'cli.js', '--audio', 'test.mp3', '--output', './output'];
    const result = parseArgs(args);
    expect(result.output).toBe('./output');
  });

  it('应正确解析--verbose参数', () => {
    const args = ['node', 'cli.js', '--audio', 'test.mp3', '--verbose'];
    const result = parseArgs(args);
    expect(result.verbose).toBe(true);
  });

  it('应正确解析短参数-a', () => {
    const args = ['node', 'cli.js', '-a', 'test.mp3'];
    const result = parseArgs(args);
    expect(result.audio).toBe('test.mp3');
  });
});

describe('输入验证', () => {
  it('缺少--audio时应报错', () => {
    const args = ['node', 'cli.js'];
    const result = parseArgs(args);
    expect(result.audio).toBe(null);
    expect(result.interactive).toBe(false);
  });

  it('应启用交互模式--interactive', () => {
    const args = ['node', 'cli.js', '--interactive'];
    const result = parseArgs(args);
    expect(result.interactive).toBe(true);
  });
});