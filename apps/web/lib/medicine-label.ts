// Pure helpers that turn OCR text from a medicine label into form-field suggestions.
// No I/O and no framework imports, so it can be unit tested with plain node.
// Rule: only text actually present in the OCR output is reported. Nothing is invented;
// anything not found is "not_identified" and anything weak is flagged "needs verification".

export const DOSAGE_FORMS = ['Tablet', 'Capsule', 'Powder', 'Injection', 'Liquid', 'Syrup', 'Ointment', 'Cream', 'Spray', 'Bolus', 'Sachet', 'Granules', 'Oral solution', 'Eye drops', 'Other'];
export const CATEGORIES = ['antibiotic', 'antiparasitic', 'vaccine', 'vitamin', 'hormone', 'analgesic', 'supplement', 'disinfectant', 'dewormer', 'general', 'other'];

export type FieldSource = 'label' | 'suggestion' | 'not_identified';
export interface ScannedField {
  value: string;
  source: FieldSource;
  /** 0..1 */
  confidence: number;
  needs_verification: boolean;
}
export interface ScanResult {
  name: ScannedField;
  brand_name: ScannedField;
  generic_name: ScannedField;
  strength: ScannedField;
  dosage_form: ScannedField;
  category: ScannedField;
  manufacturer: ScannedField;
  batch_number: ScannedField;
  expiry_date: ScannedField; // YYYY-MM-DD
  description: ScannedField;
  warnings: string[];
}

const none = (): ScannedField => ({ value: '', source: 'not_identified', confidence: 0, needs_verification: true });
const field = (value: string, source: FieldSource, confidence: number): ScannedField => ({
  value, source, confidence, needs_verification: confidence < 0.8 || source !== 'label',
});

const FORM_WORDS: [RegExp, string][] = [
  [/\beye\s*drops?\b/i, 'Eye drops'],
  [/\boral\s*solution\b/i, 'Oral solution'],
  [/\bsolution\s*for\s*injection\b|\binjection\b|\binj\.?\b/i, 'Injection'],
  [/\btablets?\b|\btabs?\b/i, 'Tablet'],
  [/\bcapsules?\b|\bcaps\b/i, 'Capsule'],
  [/\bbolus(?:es)?\b/i, 'Bolus'],
  [/\bsyrup\b/i, 'Syrup'],
  [/\bointment\b/i, 'Ointment'],
  [/\bcream\b/i, 'Cream'],
  [/\bspray\b/i, 'Spray'],
  [/\bgranules?\b/i, 'Granules'],
  [/\bsachets?\b/i, 'Sachet'],
  [/\bpowder\b/i, 'Powder'],
  [/\bliquid\b|\bsuspension\b|\bsolution\b/i, 'Liquid'],
];

// Keyword -> category. A *suggestion*, never "read from the label".
const CATEGORY_HINTS: [RegExp, string][] = [
  [/tetracycline|penicillin|amoxicillin|ceftiofur|enrofloxacin|gentamicin|streptomycin|sulpha|sulfa|antibiotic/i, 'antibiotic'],
  [/ivermectin|albendazole|fenbendazole|levamisole|closantel|doramectin|anthelmintic|dewormer/i, 'dewormer'],
  [/vaccine/i, 'vaccine'],
  [/vitamin|multivit/i, 'vitamin'],
  [/meloxicam|ketoprofen|flunixin|analgesic/i, 'analgesic'],
  [/oxytocin|cloprostenol|hormone/i, 'hormone'],
  [/disinfect|povidone|chlorhexidine/i, 'disinfectant'],
];

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const pad = (n: number) => String(n).padStart(2, '0');

/** "08/2027", "8-27", "AUG 2027", "31/08/2027" -> YYYY-MM-DD (month-end when no day given). */
export function parseExpiry(raw: string): string | null {
  const s = raw.trim().replace(/\s+/g, ' ');
  let m = /^(\d{1,2})[\/\-. ](\d{1,2})[\/\-. ](\d{2,4})$/.exec(s);
  if (m) {
    const d = +m[1], mo = +m[2]; const y = +m[3] < 100 ? 2000 + +m[3] : +m[3];
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= lastDay(y, mo)) return `${y}-${pad(mo)}-${pad(d)}`;
    return null;
  }
  m = /^(\d{1,2})[\/\-. ](\d{2,4})$/.exec(s);
  if (m) {
    const mo = +m[1]; const y = +m[2] < 100 ? 2000 + +m[2] : +m[2];
    if (mo >= 1 && mo <= 12 && y >= 2000 && y <= 2100) return `${y}-${pad(mo)}-${pad(lastDay(y, mo))}`;
    return null;
  }
  m = /^([A-Za-z]{3,9})\.?[ \-\/]?(\d{2,4})$/.exec(s);
  if (m) {
    const mo = MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1;
    const y = +m[2] < 100 ? 2000 + +m[2] : +m[2];
    if (mo >= 1 && y >= 2000 && y <= 2100) return `${y}-${pad(mo)}-${pad(lastDay(y, mo))}`;
  }
  return null;
}

export function parseLabelText(ocr: string, ocrConfidence = 0.7, todayIso = new Date().toISOString().slice(0, 10)): ScanResult {
  const text = (ocr || '').replace(/\r/g, '');
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const warnings: string[] = [];
  const base = Math.max(0.3, Math.min(0.95, ocrConfidence));
  const res: ScanResult = {
    name: none(), brand_name: none(), generic_name: none(), strength: none(), dosage_form: none(),
    category: none(), manufacturer: none(), batch_number: none(), expiry_date: none(), description: none(), warnings,
  };

  if (lines.join('').length < 8) {
    warnings.push('Very little text could be read. Retake the photo in good light, flat and in focus.');
    return res;
  }

  for (const [re, form] of FORM_WORDS) {
    if (re.test(text)) { res.dosage_form = field(form, 'label', base); break; }
  }

  const st = /(\d+(?:[.,]\d+)?)\s?(mg|mcg|g|iu|ml|%)(?:\s?\/\s?(\d*\s?(?:ml|g|l|tablet|bolus|kg)))?/i.exec(text);
  if (st) res.strength = field(st[0].replace(/\s+/g, ' ').replace(',', '.').trim(), 'label', base * 0.95);

  const ex = /(?:exp(?:iry)?\.?(?:\s*date)?|use\s*before|best\s*before)\s*[:\-]?\s*([0-9]{1,2}[\/\-. ][0-9]{1,2}[\/\-. ][0-9]{2,4}|[0-9]{1,2}[\/\-. ][0-9]{2,4}|[A-Za-z]{3,9}\.?[ \-\/]?[0-9]{2,4})/i.exec(text);
  if (ex) {
    const iso = parseExpiry(ex[1]);
    if (iso) {
      res.expiry_date = field(iso, 'label', base * 0.95);
      if (!/\d{1,2}[\/\-. ]\d{1,2}[\/\-. ]\d{2,4}/.test(ex[1])) warnings.push('Label shows only month and year; the last day of that month was used. Please confirm.');
      if (iso < todayIso) warnings.push('The expiry date read from the label is in the past. This batch cannot be stocked.');
    } else warnings.push(`Expiry text "${ex[1]}" could not be understood.`);
  } else warnings.push('Expiry date not found on the label.');

  const bt = /(?:batch\s*(?:no\.?|number|#)?|b\.?\s*no\.?|lot(?:\s*no\.?)?)\s*[:\-.#]?\s*([A-Z0-9][A-Z0-9\-\/]{2,})/i.exec(text);
  if (bt) res.batch_number = field(bt[1].toUpperCase(), 'label', base * 0.9);

  const mf = /(?:manufactured|mfd?\.?|marketed)\s*by\s*[:\-]?\s*([^\n]{3,60})/i.exec(text);
  if (mf) res.manufacturer = field(mf[1].replace(/[|_]+/g, ' ').trim(), 'label', base * 0.8);

  const skip = /(batch|lot\b|exp|mfg|mfd|manufactur|marketed|price|mrp|store|keep|dosage|each|contains|net\s*(?:wt|vol|content)|composition|reg\b|licen[cs]e|veterinary)/i;
  const cand = lines.find(l => {
    const letters = (l.match(/[A-Za-z]/g) || []).length;
    return letters >= 4 && letters / l.length > 0.6 && l.length <= 40 && !skip.test(l);
  });
  if (cand) {
    res.name = field(cand.replace(/[^A-Za-z0-9 \-\.\/()]/g, '').trim(), 'label', base * 0.7);
    res.name.needs_verification = true;
  } else warnings.push('Medicine name could not be identified.');

  for (const [re, cat] of CATEGORY_HINTS) {
    if (re.test(text)) { res.category = field(cat, 'suggestion', 0.5); break; }
  }

  const bits: string[] = [];
  if (res.name.value) bits.push(res.name.value);
  if (res.strength.value) bits.push(res.strength.value);
  if (res.dosage_form.value) bits.push(res.dosage_form.value.toLowerCase());
  if (res.manufacturer.value) bits.push(`by ${res.manufacturer.value}`);
  if (bits.length) {
    res.description = field(`Label shows: ${bits.join(', ')}. Uses, dosage, withdrawal periods and storage need verification from the product leaflet.`, 'suggestion', 0.4);
  }

  if (base < 0.6) warnings.push('OCR confidence is low. Check every field against the physical label.');
  warnings.push('Dosage, frequency, withdrawal periods, precautions and storage are never guessed. Enter them from the leaflet.');
  return res;
}
