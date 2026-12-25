// All fixed Urdu sentences live here so wording stays consistent (principle 4).
import { t } from './i18n.js';

export const APP_NAME = t('common.dawaiCard');
export const APP_VERSION = '2.0.0';

export const SAFETY = {
  get askBoth() { return t('safety.askBoth'); },
  get askPharmacist() { return t('safety.askPharmacist'); },
  get askDoctor() { return t('safety.askDoctor'); },
  get notDoctor() { return t('safety.notDoctor'); },
  get noGuess() { return t('safety.noGuess'); },
  get photoNotRead() { return t('safety.photoNotRead'); },
  get barcodeNotProof() { return t('safety.barcodeNotProof'); },
  get ramadan() { return t('safety.ramadan'); },
  get missed() { return t('safety.missed'); },
  get expired() { return t('safety.expired'); },
  get emergency() { return t('safety.emergency'); },
  get readings() { return t('safety.readings'); },
  get symptoms() { return t('safety.symptoms'); },
  get cardMadeBy() { return t('safety.cardMadeBy'); },
  get noInteraction() { return t('safety.noInteraction'); },
  get privacy() { return t('safety.privacy'); },
  sharedPhone: [
    t('safety.sharedPhone'),
    t('safety.sharedPhone2'),
    t('safety.sharedPhone3'),
    t('safety.sharedPhone4'),
    t('safety.sharedPhone5'),
  ],
  get loginNote() { return t('safety.loginNote'); },
};

export const DOCTOR_QUESTIONS = [
  t('question.whatMedicine'),
  t('question.howLongShouldTaken'),
  t('question.stillNeeded'),
  t('question.whatShouldDoneIf'),
];

// Seven design principles. Project Mode shows these as badges on the screens.
export const PRINCIPLES = {
  1: { get ur() { return t('principle.1'); }, en: 'Visibility', get text() { return t('principle.1Text'); } },
  2: { get ur() { return t('principle.2'); }, en: 'Feedback', get text() { return t('principle.2Text'); } },
  3: { get ur() { return t('principle.3'); }, en: 'Affordance', get text() { return t('principle.3Text'); } },
  4: { get ur() { return t('principle.4'); }, en: 'Consistency', get text() { return t('principle.4Text'); } },
  5: { get ur() { return t('principle.5'); }, en: 'Simplicity', get text() { return t('principle.5Text'); } },
  6: { get ur() { return t('principle.6'); }, en: 'Visual hierarchy', get text() { return t('principle.6Text'); } },
  7: { get ur() { return t('principle.7'); }, en: 'Error prevention', get text() { return t('principle.7Text'); } },
};

// "یہ صفحہ کیا ہے؟" — shown and spoken from the top bar on every screen.
export const SCREEN = {
  get login() { return t('screen.login'); },
  get home() { return t('screen.home'); },
  get create1() { return t('screen.create1'); },
  get create2() { return t('screen.create2'); },
  get create3() { return t('screen.create3'); },
  get create4() { return t('screen.create4'); },
  get create5() { return t('screen.create5'); },
  get create6() { return t('screen.create6'); },
  get createReview() { return t('screen.createReview'); },
  get confirm() { return t('screen.confirm'); },
  get cards() { return t('screen.cards'); },
  get card() { return t('screen.card'); },
  get med() { return t('screen.med'); },
  get today() { return t('screen.today'); },
  get handover() { return t('screen.handover'); },
  get stopped() { return t('screen.stopped'); },
  get patientInfo() { return t('screen.patientInfo'); },
  get patient() { return t('screen.patient'); },
  get more() { return t('screen.more'); },
  get reminders() { return t('screen.reminders'); },
  get missed() { return t('screen.missed'); },
  get learn() { return t('screen.learn'); },
  get ramadan() { return t('screen.ramadan'); },
  get expiry() { return t('screen.expiry'); },
  get stock() { return t('screen.stock'); },
  get scan() { return t('screen.scan'); },
  get verify() { return t('screen.verify'); },
  get rx() { return t('screen.rx'); },
  get rxNew() { return t('screen.rxNew'); },
  get report() { return t('screen.report'); },
  get readings() { return t('screen.readings'); },
  get symptoms() { return t('screen.symptoms'); },
  get weekly() { return t('screen.weekly'); },
  get summary() { return t('screen.summary'); },
  get stickers() { return t('screen.stickers'); },
  get wallpaper() { return t('screen.wallpaper'); },
  get emergency() { return t('screen.emergency'); },
  get qr() { return t('screen.qr'); },
  get backup() { return t('screen.backup'); },
  get settings() { return t('screen.settings'); },
  get about() { return t('screen.about'); },
  get admin() { return t('screen.admin'); },
  get audioStudio() { return t('screen.audioStudio'); },
  get doctor() { return t('screen.doctor'); },
  get pharmacist() { return t('screen.pharmacist'); },
  get notFound() { return t('screen.notFound'); },
};

// What the main signs mean — shown and spoken from the same top-bar button.
export const ICON_GUIDE = [
  { icon: 'sunrise', get label() { return t('sign.morning'); }, get text() { return t('sign.risingSunMorningMedicine'); } },
  { icon: 'sun', get label() { return t('sign.afternoon'); }, get text() { return t('sign.fullSunAfternoonMedicine'); } },
  { icon: 'sunset', get label() { return t('sign.evening'); }, get text() { return t('sign.settingSunEveningMedicine'); } },
  { icon: 'moon', get label() { return t('sign.night'); }, get text() { return t('sign.moonNightMedicine'); } },
  { icon: 'food-before', get label() { return t('sign.beforeFood'); }, get text() { return t('sign.tabletBeforePlateTake'); } },
  { icon: 'food-after', get label() { return t('sign.afterFood'); }, get text() { return t('sign.tabletAfterPlateTake'); } },
  { icon: 'tick-circle', get label() { return t('common.taken'); }, get text() { return t('sign.tickMedicineTakenWritten'); } },
  { icon: 'pause', get label() { return t('common.notNow'); }, get text() { return t('sign.pauseSignMedicineNot'); } },
  { icon: 'speaker', get label() { return t('common.listen'); }, get text() { return t('sign.speakerPressHearInstruction'); } },
  { icon: 'help', get label() { return t('sign.help'); }, get text() { return t('sign.questionMarkPressGet'); } },
  { icon: 'warning', get label() { return t('sign.careful'); }, get text() { return t('sign.triangleStopReadWhat'); } },
  { icon: 'emergency', get label() { return t('sign.emergency'); }, get text() { return t('sign.hospitalSignEmergencyInformation'); } },
];

// The learning test: every question is one of these sentences, so each can be recorded once.
export const QUIZ = {
  get morning() { return t('quiz.morning'); },
  get noon() { return t('quiz.noon'); },
  get evening() { return t('quiz.evening'); },
  get night() { return t('quiz.night'); },
  get asneeded() { return t('quiz.asneeded'); },
  get before() { return t('quiz.before'); },
  get after() { return t('quiz.after'); },
  get when() { return t('quiz.when'); },
  get food() { return t('quiz.food'); },
  get right() { return t('quiz.right'); },
};

export const ERRORS = {
  get 'qr-long'() { return t('error.qrLong'); },
  get quota() { return t('error.quota'); },
  get nodb() { return t('error.nodb'); },
  get db() { return t('error.db'); },
  get duplicate() { return t('error.duplicate'); },
  get incomplete() { return t('error.incomplete'); },
  get nocrypto() { return t('error.nocrypto'); },
  get badpass() { return t('error.badpass'); },
  get badfile() { return t('error.badfile'); },
  get newer() { return t('error.newer'); },
  get mic() { return t('error.mic'); },
  get camera() { return t('error.camera'); },
  get verify() { return t('error.verify'); },
  get short() { return t('error.short'); },
  get generic() { return t('error.generic'); },
};

export function errorText(e) {
  return ERRORS[e?.code] || ERRORS.generic;
}
