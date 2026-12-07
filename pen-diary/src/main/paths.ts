import path from 'node:path';
export function dataPath(packaged: boolean, executable: string, project: string) {
  return packaged ? path.join(path.dirname(executable), 'data') : path.join(project, 'dev-data');
}
