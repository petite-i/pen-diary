import { Document, Packer, Paragraph, TextRun, ImageRun, HeadingLevel } from 'docx';
import sharp from 'sharp';
import { z } from 'zod';
import { rangeSchema, type DateRange, type Snapshot } from '../../shared/contracts';
import { compareEvents, matches, timeLabel, titleOf } from '../../shared/rules';
import { MediaService } from './media';
import { atomicWrite } from '../storage/store';
export function exportRecords(snapshot: Snapshot, input: DateRange[]) {
  const ranges = z.array(rangeSchema).min(1).parse(input);
  return snapshot.events.filter(event => ranges.some(range => matches(event, range))).sort(compareEvents).map(event => ({
    title: titleOf(event), dateTime: timeLabel(event), content: event.content, location: event.location,
    attachments: event.attachments
  }));
}
export async function exportWord(snapshot: Snapshot, ranges: DateRange[], media: MediaService, destination: string) {
  const records = exportRecords(snapshot, ranges);
  if (!records.length) throw new Error('所选日期范围内没有事件');
  let unavailable = 0;
  const children: Paragraph[] = [new Paragraph({ text: '日记事件', heading: HeadingLevel.TITLE })];
  for (const record of records) {
    children.push(new Paragraph({ text: record.title, heading: HeadingLevel.HEADING_1, keepNext: true }));
    children.push(new Paragraph({ children: [new TextRun({ text: record.dateTime, color: '66756C', size: 20 })], spacing: { after: 160 } }));
    for (const line of record.content.split('\n')) children.push(new Paragraph({ text: line, spacing: { after: 100, line: 320 } }));
    if (record.location) children.push(new Paragraph({ text: `地点：${record.location}`, spacing: { before: 100, after: 140 } }));
    for (const attachment of record.attachments) {
      try {
        const source = await media.bytes(attachment.id, snapshot);
        const converted = await sharp(source.bytes, { animated: false }).rotate().resize({ width: 1400, height: 1600, fit: 'inside', withoutEnlargement: true }).png().toBuffer({ resolveWithObject: true });
        const ratio = Math.min(1, 550 / converted.info.width, 650 / converted.info.height);
        children.push(new Paragraph({ children: [new ImageRun({ type: 'png', data: converted.data, transformation: { width: Math.round(converted.info.width * ratio), height: Math.round(converted.info.height * ratio) }, altText: { title: attachment.originalName, description: attachment.originalName, name: attachment.originalName } })], spacing: { before: 120, after: 180 } }));
      } catch { unavailable++; children.push(new Paragraph({ text: `附件不可用：${attachment.originalName}` })); }
    }
  }
  const document = new Document({ creator: 'Quiet Diary', title: '日记事件', styles: { default: { document: { run: { font: 'Microsoft YaHei', size: 22, color: '222222' } }, title: { run: { font: 'Microsoft YaHei', size: 36, bold: true, color: '000000' }, paragraph: { spacing: { after: 260 } } }, heading1: { run: { font: 'Microsoft YaHei', size: 28, bold: true, color: '222222' }, paragraph: { spacing: { before: 280, after: 140 }, keepNext: true } } } }, sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } }, children }] });
  await atomicWrite(destination, await Packer.toBuffer(document));
  return { count: records.length, unavailable };
}
