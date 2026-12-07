import { contextBridge, ipcRenderer } from 'electron';
contextBridge.exposeInMainWorld('diary', {
  location: () => ipcRenderer.invoke('app:location'),
  setDirty: (dirty: boolean) => ipcRenderer.send('app:dirty', dirty),
  selectMedia: () => ipcRenderer.invoke('media:select'),
  discardMedia: (ids: string[]) => ipcRenderer.invoke('media:discard', ids),
  exportWord: (ranges: unknown) => ipcRenderer.invoke('export:word', ranges),
  openFolder: () => ipcRenderer.invoke('app:open'),
  snapshot: () => ipcRenderer.invoke('data:snapshot'),
  save: (input: unknown) => ipcRenderer.invoke('events:save', input),
  deleteEvent: (id: string) => ipcRenderer.invoke('events:delete', id),
  updateTag: (input: unknown) => ipcRenderer.invoke('tags:update', input),
  deleteTag: (id: string) => ipcRenderer.invoke('tags:delete', id)
});
