import { Solar } from 'lunar-javascript';
export function ganzhi(month: Date) { return `${Solar.fromYmd(month.getFullYear(), month.getMonth() + 1, 1).getLunar().getYearInGanZhi()}年`; }
