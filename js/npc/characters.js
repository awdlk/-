// ES Module 门面：浏览器代码使用命名导出，Node 后端读取同一份 characters-data.js。
import './characters-data.js';

const book = globalThis.CharacterBook;
if (!book) throw new Error('人物书加载失败');

export const characters = book.CHARACTERS;
export const characterList = book.CHARACTER_LIST;
export const resolveProfile = book.resolveProfile;
export const timelineRule = book.DEFAULT_TIMELINE_RULE;
export const ringYears = book.RING_YEARS;
export default book;
