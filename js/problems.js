// The daily problems this app answers, each with the screen that answers it. Shown on the first page and under #/problems.
// [text key, icon, route]. ":p" stands for the patient that is open.
import { t } from './i18n.js';

export const PROBLEM_GROUPS = [
  { key: 'gTake', icon: 'tablet', items: [
    ['manyMeds', 'cards', 'card/:p'], ['englishNames', 'edit', 'create/1'], ['cannotRead', 'speaker', 'card/:p'], ['lookalike', 'camera', 'card/:p'],
    ['whichTime', 'sunrise', 'today/:p'], ['howMuch', 'tablet', 'card/:p'], ['food', 'food-after', 'card/:p'], ['didITake', 'tick-circle', 'today/:p'],
    ['twice', 'warning', 'today/:p'], ['forgetTime', 'bell', 'reminders'], ['wrongPress', 'undo', 'today/:p'], ['asNeeded', 'asneeded', 'today/:p'],
    ['hardPhone', 'hand', 'card/:p'], ['leaveScreen', 'lock', 'card/:p'], ['smallText', 'eye', 'settings'], ['weakInternet', 'download', ''],
  ] },
  { key: 'gHome', icon: 'family', items: [
    ['manyHelpers', 'family', 'handover/:p'], ['whoGave', 'user', 'today/:p'], ['farAway', 'chat', 'summary/:p'], ['noSmartphone', 'print', 'card/:p'],
    ['understood', 'help', 'learn/:p'], ['ramadan', 'lantern', 'ramadan/:p'], ['language', 'globe', 'settings'], ['privacy', 'backup', 'backup'],
  ] },
  { key: 'gDoctor', icon: 'stethoscope', items: [
    ['doctorAsks', 'stethoscope', 'report/:p'], ['newRx', 'rx', 'rx-new/:p'], ['stoppedStill', 'pause', 'stopped/:p'], ['lostPaper', 'photo', 'rx/:p'],
    ['readings', 'heart', 'readings/:p'], ['symptoms', 'note', 'symptoms/:p'],
  ] },
  { key: 'gSafe', icon: 'shield', items: [
    ['typingMistake', 'tick', 'confirm/:p'], ['runsOut', 'box', 'stock/:p'], ['expired', 'calendar', 'expiry'], ['looseStrips', 'tag', 'stickers/:p'],
    ['emergency', 'emergency', 'emergency/:p'],
  ] },
];
export const PROBLEMS = PROBLEM_GROUPS.flatMap((g) => g.items);
/** The six shown on the first page: the ones a visitor recognises at once. */
export const TOP_PROBLEMS = ['cannotRead', 'didITake', 'englishNames', 'food', 'runsOut', 'doctorAsks'];
export const problemText = (key) => t(`problem.${key}`);
export const problemFix = (key) => t(`problem.${key}Fix`);
