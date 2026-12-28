/** What a person tells the app about themselves. It is kept in this phone's storage and never sent anywhere. */

export type Category = 'UR' | 'EWS' | 'OBC' | 'SC' | 'ST';
export type Gender = 'male' | 'female' | 'other';
export type Marital = 'single' | 'married' | 'widowed';
export type Employer = 'none' | 'central' | 'railway' | 'state' | 'psu';
export type Level = 'iti' | 'diploma' | 'degree' | 'pg' | 'phd' | 'prof';
export type Eyes = 'clear' | 'glasses' | 'lasik';

export interface Education {
  id: string;
  level: Level;
  course: string;
  subjects: string[];
  pct?: number;
  done: boolean;
  /** Month the result came, or is expected: "YYYY-MM". */
  on?: string;
  distance?: boolean;
}

export interface Experience { kind: string; years: number }

export interface Profile {
  dob?: string;
  gender?: Gender;
  category?: Category;
  pwbd?: boolean;
  marital?: Marital;
  citizen?: 'indian' | 'other';
  state?: string;
  /** Languages the person can read, write and speak. */
  languages?: string[];
  /** Passed Punjabi as a subject in Class 10. */
  punjabi10?: boolean;
  class10?: 'passed' | 'studying' | 'no';
  class12?: 'passed' | 'studying' | 'no';
  subjects12?: string[];
  pct12?: number;
  maths12?: number;
  /** Month of the Class 12 result, when still studying: "YYYY-MM". */
  on12?: string;
  education?: Education[];
  /** Has a computer certificate, or studied computers at school or college. */
  computer?: boolean;
  gate?: boolean;
  net?: boolean;
  typingEn?: number;
  typingHi?: number;
  steno?: number;
  licence?: 'none' | 'lmv' | 'hmv';
  experience?: Experience[];
  employer?: Employer;
  employerYears?: number;
  exServiceman?: boolean;
  serviceYears?: number;
  height?: number;
  chest?: number;
  weight?: number;
  eyes?: Eyes;
  attemptsCse?: number;
  attemptsRbi?: number;
}

type Options = readonly (readonly [string, string])[];

export const CATEGORIES: readonly (readonly [Category, string])[] = [['UR', 'General'], ['EWS', 'EWS'], ['OBC', 'OBC (non-creamy layer)'], ['SC', 'SC'], ['ST', 'ST']];
export const GENDERS: readonly (readonly [Gender, string])[] = [['male', 'Male'], ['female', 'Female'], ['other', 'Transgender']];
export const MARITAL: readonly (readonly [Marital, string])[] = [['single', 'Unmarried'], ['married', 'Married'], ['widowed', 'Widowed, divorced or separated']];
export const EMPLOYERS: readonly (readonly [Employer, string])[] = [['none', 'No'], ['central', 'Central government'], ['railway', 'Railways'], ['state', 'State government'], ['psu', 'Public sector company or bank']];
export const LICENCES: readonly (readonly ['none' | 'lmv' | 'hmv', string])[] = [['none', 'None'], ['lmv', 'Car (LMV)'], ['hmv', 'Heavy vehicle (HMV)']];
export const EYES: readonly (readonly [Eyes, string])[] = [['clear', 'Clear without glasses'], ['glasses', 'I wear glasses or lenses'], ['lasik', 'I have had LASIK']];

export const STATES = [
  'Andaman and Nicobar', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra, Nagar Haveli, Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha',
  'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
] as const;
export const LANGUAGES = ['Hindi', 'English', 'Punjabi', 'Urdu', 'Bengali', 'Marathi', 'Gujarati', 'Tamil', 'Telugu', 'Kannada', 'Malayalam', 'Odia', 'Assamese', 'Nepali', 'Konkani', 'Manipuri', 'Kashmiri', 'Dogri', 'Sindhi', 'Maithili', 'Santali', 'Bodo'] as const;

export const SUBJECTS_12: Options = [['physics', 'Physics'], ['chemistry', 'Chemistry'], ['maths', 'Maths'], ['biology', 'Biology'], ['computer', 'Computer Science'], ['commerce', 'Accounts or Commerce'], ['economics', 'Economics'], ['arts', 'Arts subjects'], ['agriculture', 'Agriculture'], ['vocational', 'Vocational']];

export const EXPERIENCE_KINDS: Options = [
  ['bank', 'Bank officer'], ['finance', 'Accounts, audit or finance'], ['analysis', 'Business, market or quality analysis'], ['it', 'Software or IT'], ['infosec', 'Information security'],
  ['civil', 'Civil engineering work'], ['mech', 'Mechanical engineering work'], ['elec', 'Electrical or electronics work'], ['plant', 'Plant, boiler or factory work'],
  ['law', 'Advocate or law officer'], ['nursing', 'Nursing'], ['medical', 'Doctor'], ['radiology', 'X-ray or radiography'], ['research', 'Research'], ['teaching', 'Teaching'],
  ['translation', 'Hindi-English translation'], ['hr', 'HR, counselling or psychology'], ['sales', 'Sales or marketing'], ['agri', 'Agriculture or dairy'], ['driving', 'Driving'], ['admin', 'Office or administration'], ['other', 'Other work'],
];

const ENGINEERING: Options = [
  ['civil', 'Civil'], ['mech', 'Mechanical'], ['elec', 'Electrical'], ['eee', 'Electrical and Electronics'], ['ece', 'Electronics and Communication'], ['instr', 'Instrumentation or Control'],
  ['cse', 'Computer Science'], ['it', 'Information Technology'], ['ai', 'AI, ML or Data Science'], ['infosec', 'Cyber Security'], ['chemeng', 'Chemical'], ['metal', 'Metallurgy or Materials'], ['prod', 'Production or Industrial'],
  ['auto', 'Automobile'], ['mechatr', 'Mechatronics'], ['aero', 'Aerospace or Aeronautical'], ['agrieng', 'Agricultural Engineering'], ['biotech', 'Biotechnology'], ['foodtech', 'Food or Dairy Technology'],
  ['mining', 'Mining'], ['geotech', 'Geology or Geo-technology'], ['petro', 'Petroleum'], ['envengg', 'Environmental'], ['textile', 'Textile'], ['physicsengg', 'Engineering Physics'], ['otherengg', 'Another branch'],
];
const SCIENCE: Options = [
  ['physics', 'Physics'], ['chemistry', 'Chemistry'], ['maths', 'Maths'], ['stats', 'Statistics'], ['csc', 'Computer Science or IT'], ['ai', 'Data Science or AI'], ['electronics', 'Electronics'], ['botany', 'Botany'], ['zoology', 'Zoology'],
  ['lifesci', 'Biotechnology, Microbiology or Biochemistry'], ['geology', 'Geology'], ['geophysics', 'Geophysics'], ['geography', 'Geography'], ['remote', 'Remote Sensing or GIS'], ['atmos', 'Atmospheric or Earth Science'], ['envsci', 'Environmental Science'],
  ['economics', 'Economics'], ['psychology', 'Psychology'], ['radiography', 'Radiography'], ['foodsci', 'Food Science'], ['homesci', 'Home Science'], ['othersci', 'Another subject'],
];
const ARTS: Options = [
  ['economics', 'Economics'], ['english', 'English'], ['hindi', 'Hindi'], ['punjabi', 'Punjabi'], ['sanskrit', 'Sanskrit'], ['history', 'History'], ['polsci', 'Political Science'], ['pubad', 'Public Administration'], ['sociology', 'Sociology'],
  ['psychology', 'Psychology'], ['geography', 'Geography'], ['philosophy', 'Philosophy'], ['maths', 'Maths'], ['stats', 'Statistics'], ['socialwork', 'Social Work'], ['journalism', 'Journalism'], ['otherarts', 'Another subject'],
];
const FARM: Options = [['agri', 'Agriculture'], ['horti', 'Horticulture'], ['forestry', 'Forestry'], ['fisheries', 'Fisheries'], ['dairy', 'Dairy'], ['animal', 'Animal Husbandry'], ['agribiotech', 'Agricultural Biotechnology'], ['agribusiness', 'Agri Business or Marketing'], ['soil', 'Soil Science or Agronomy'], ['agrieco', 'Agricultural Economics'], ['sericulture', 'Sericulture']];
const MANAGEMENT: Options = [['finance', 'Finance or Banking'], ['marketing', 'Marketing'], ['hr', 'HR or Personnel Management'], ['analytics', 'Business Analytics'], ['itmgmt', 'IT or Systems'], ['operations', 'Operations'], ['agribusiness', 'Agri Business'], ['general', 'General Management'], ['othermgmt', 'Another specialisation']];
const TRADES: Options = [
  ['fitter', 'Fitter'], ['electrician', 'Electrician'], ['electronics', 'Electronics Mechanic'], ['instrument', 'Instrument Mechanic'], ['wireman', 'Wireman'], ['welder', 'Welder'], ['turner', 'Turner'], ['machinist', 'Machinist'],
  ['diesel', 'Mechanic Diesel'], ['motor', 'Mechanic Motor Vehicle'], ['tractor', 'Tractor Mechanic'], ['rac', 'Refrigeration and AC'], ['millwright', 'Millwright'], ['armature', 'Armature and Coil Winder'], ['heatengine', 'Heat Engine'], ['mechatronics', 'Mechanic Mechatronics'],
  ['aocp', 'Attendant Operator (Chemical Plant)'], ['boiler', 'Boiler Attendant'], ['carpenter', 'Carpenter'], ['plumber', 'Plumber or Pipe Fitter'], ['painter', 'Painter'], ['foundry', 'Foundry, Forger or Moulder'], ['tailor', 'Tailor or Upholsterer'], ['crane', 'Crane Operator'],
  ['draughtsman', 'Draughtsman'], ['copa', 'Computer Operator (COPA)'], ['stenotrade', 'Stenographer'], ['othertrade', 'Another trade'],
];

export interface Course { id: string; name: string; level: Level; subjects?: Options; /** Subjects the course always has. */ fixed?: string[]; many?: boolean }

export const COURSES: Course[] = [
  { id: 'iti', name: 'ITI', level: 'iti', subjects: TRADES },
  { id: 'dipengg', name: 'Engineering diploma (3 years)', level: 'diploma', subjects: ENGINEERING },
  { id: 'gnm', name: 'Nursing diploma (GNM)', level: 'diploma', fixed: ['nursing'] },
  { id: 'dipradio', name: 'X-ray or radiography diploma', level: 'diploma', fixed: ['radiography'] },
  { id: 'dipagri', name: 'Agriculture diploma', level: 'diploma', fixed: ['agri'] },
  { id: 'dipother', name: 'Another diploma', level: 'diploma' },
  { id: 'btech', name: 'B.E. or B.Tech', level: 'degree', subjects: ENGINEERING },
  { id: 'bsc', name: 'B.Sc', level: 'degree', subjects: SCIENCE, many: true },
  { id: 'ba', name: 'B.A.', level: 'degree', subjects: ARTS, many: true },
  { id: 'bcom', name: 'B.Com', level: 'degree', fixed: ['commerce'] },
  { id: 'bba', name: 'BBA or BMS', level: 'degree', subjects: MANAGEMENT },
  { id: 'bca', name: 'BCA', level: 'degree', fixed: ['csc'] },
  { id: 'bscagri', name: 'B.Sc Agriculture and allied', level: 'degree', subjects: FARM },
  { id: 'llb', name: 'LL.B', level: 'degree', fixed: ['law'] },
  { id: 'mbbs', name: 'MBBS', level: 'degree', fixed: ['medicine'] },
  { id: 'bds', name: 'BDS', level: 'degree', fixed: ['dental'] },
  { id: 'bvsc', name: 'B.V.Sc (Veterinary)', level: 'degree', fixed: ['vet', 'animal'] },
  { id: 'bscnursing', name: 'B.Sc Nursing', level: 'degree', fixed: ['nursing'] },
  { id: 'bpharm', name: 'B.Pharm', level: 'degree', fixed: ['pharmacy'] },
  { id: 'barch', name: 'B.Arch', level: 'degree', fixed: ['architecture'] },
  { id: 'bed', name: 'B.Ed', level: 'degree', fixed: ['education'] },
  { id: 'degreeother', name: 'Another degree', level: 'degree' },
  { id: 'mtech', name: 'M.E. or M.Tech', level: 'pg', subjects: [...ENGINEERING, ['remote', 'Remote Sensing or GIS'], ['atmos', 'Atmospheric Science'], ['geology', 'Applied Geology'], ['geophysics', 'Applied Geophysics']] },
  { id: 'msc', name: 'M.Sc', level: 'pg', subjects: SCIENCE },
  { id: 'ma', name: 'M.A.', level: 'pg', subjects: ARTS },
  { id: 'mcom', name: 'M.Com', level: 'pg', fixed: ['commerce'] },
  { id: 'mba', name: 'MBA or PGDM', level: 'pg', subjects: MANAGEMENT },
  { id: 'mca', name: 'MCA', level: 'pg', fixed: ['csc'] },
  { id: 'mscagri', name: 'M.Sc Agriculture and allied', level: 'pg', subjects: FARM },
  { id: 'llm', name: 'LL.M', level: 'pg', fixed: ['law'] },
  { id: 'md', name: 'MD, MS or DNB', level: 'pg', fixed: ['medicine'] },
  { id: 'msw', name: 'Social Work (MSW)', level: 'pg', fixed: ['socialwork'] },
  { id: 'med', name: 'M.Ed', level: 'pg', fixed: ['education'] },
  { id: 'dipl', name: 'PG diploma in HR, IR or Labour Law', level: 'pg', fixed: ['hr'] },
  { id: 'diptrans', name: 'PG diploma in Translation', level: 'pg', fixed: ['translation'] },
  { id: 'pgother', name: 'Another master’s degree', level: 'pg' },
  { id: 'phd', name: 'Ph.D', level: 'phd', subjects: [...SCIENCE, ['engineering', 'Engineering'], ['agri', 'Agriculture'], ['arts', 'Arts or Social Science'], ['management', 'Management']] },
  { id: 'ca', name: 'Chartered Accountant (CA)', level: 'prof', fixed: ['ca'] },
  { id: 'cma', name: 'Cost Accountant (CMA)', level: 'prof', fixed: ['cma'] },
  { id: 'cs', name: 'Company Secretary (CS)', level: 'prof', fixed: ['cs'] },
  { id: 'cfa', name: 'CFA or FRM', level: 'prof', fixed: ['cfa'] },
  { id: 'blevel', name: 'DOEACC / NIELIT ‘B’ level', level: 'prof', fixed: ['blevel'] },
];

export const LEVELS: readonly (readonly [Level, string])[] = [['iti', 'ITI'], ['diploma', 'Diploma'], ['degree', 'Bachelor’s degree'], ['pg', 'Master’s or PG diploma'], ['phd', 'Ph.D'], ['prof', 'CA, CS, CMA or similar']];

export const courseById = (id: string) => COURSES.find((c) => c.id === id);

/** Every subject an entry counts for: the ones chosen and the ones the course always has. */
export const subjectsOf = (e: Education) => [...(courseById(e.course)?.fixed ?? []), ...e.subjects];

const SUBJECT_NAMES = new Map<string, string>([...TRADES, ...FARM, ...MANAGEMENT, ...ARTS, ...SCIENCE, ...ENGINEERING].map(([id, name]) => [id, name]));

export const subjectName = (id: string) => SUBJECT_NAMES.get(id);

export function educationName(e: Education): string {
  const c = courseById(e.course);
  const own = e.subjects.map((s) => c?.subjects?.find(([id]) => id === s)?.[1] ?? SUBJECT_NAMES.get(s) ?? s);
  return own.length ? `${c?.name ?? 'Course'} (${own.join(', ')})` : c?.name ?? 'Course';
}

/** The app can start suggesting once these are known. */
export function isReady(p?: Profile): p is Profile {
  return !!p?.dob && !!p.gender && !!p.category && !!p.class10 && (p.class10 !== 'passed' || !!p.class12) && (p.class12 !== 'passed' || !!p.education);
}

export function ageOn(dob: string, day: string): { years: number; months: number } {
  const [y, m, d] = dob.split('-').map(Number);
  const [Y, M, D] = day.split('-').map(Number);
  let months = (Y - y) * 12 + (M - m);
  if (D < d) months--;
  return { years: Math.floor(months / 12), months: ((months % 12) + 12) % 12 };
}

/** Checks a date of birth typed as three numbers. */
export function makeDob(d: string, m: string, y: string, today: string): string | undefined {
  const [D, M, Y] = [d, m, y].map((x) => (/^\d+$/.test(x.trim()) ? Number(x) : NaN));
  if (!(Y >= 1940) || !(M >= 1 && M <= 12) || !(D >= 1 && D <= new Date(Y, M, 0).getDate())) return undefined;
  const dob = `${Y}-${String(M).padStart(2, '0')}-${String(D).padStart(2, '0')}`;
  return ageOn(dob, today).years >= 10 ? dob : undefined;
}
