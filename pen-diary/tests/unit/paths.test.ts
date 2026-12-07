import { expect, test } from 'vitest';
import path from 'node:path';
import { dataPath } from '../../src/main/paths';
test('packaged data is beside executable, never cwd', () => {
  expect(dataPath(true, 'C:/移动 目录/QuietDiary.exe', 'D:/source')).toBe(path.join('C:/移动 目录', 'data'));
  expect(dataPath(false, 'C:/runtime/electron.exe', 'D:/source')).toBe(path.join('D:/source', 'dev-data'));
});
