/** Everything the user stores, and everything that passes between the page and the extension UI. */

export interface EducationEntry {
  id: string;
  degree: string;
  field: string;
  college: string;
  startYear: string;
  endYear: string;
  cgpa: string;
  cgpaScale: string;
}

export interface ExperienceEntry {
  id: string;
  company: string;
  title: string;
  location: string;
  /** YYYY-MM */
  startDate: string;
  /** YYYY-MM, empty while `current` */
  endDate: string;
  current: boolean;
  responsibilities: string;
}

export type YesNo = '' | 'yes' | 'no';

export interface Profile {
  personal: {
    firstName: string;
    middleName: string;
    lastName: string;
    preferredName: string;
    email: string;
    phoneCountryCode: string;
    phone: string;
    address: string;
    city: string;
    district: string;
    state: string;
    country: string;
    postalCode: string;
    /** YYYY-MM-DD */
    dateOfBirth: string;
    gender: string;
    nationality: string;
  };
  professional: {
    designation: string;
    /** Free text such as "2.5+"; the number inside is used for ranges and number inputs. */
    totalExperience: string;
    relevantExperience: string;
    summary: string;
    careerObjective: string;
    reasonForChange: string;
    lookingFor: string;
    skills: string[];
    strengths: string[];
    languages: string[];
    certifications: string[];
    achievements: string[];
  };
  compensation: {
    currency: string;
    /** Annual amount in full units, e.g. "450000" */
    currentCtc: string;
    expectedCtc: string;
    /** Days; "0" means immediately available */
    noticePeriodDays: string;
  };
  preferences: {
    preferredLocations: string[];
    workMode: string;
    openToRelocate: YesNo;
    workAuthCountries: string[];
    needsSponsorship: YesNo;
    /** YYYY-MM-DD */
    availableFrom: string;
  };
  education: EducationEntry[];
  experience: ExperienceEntry[];
  links: {
    portfolio: string;
    behance: string;
    linkedin: string;
    github: string;
    dribbble: string;
    /** Shared link to the resume, for forms that ask for a URL instead of a file. */
    resume: string;
    other: string;
  };
}

export interface Settings {
  answersEnabled: boolean;
  /** Also fill matches the engine is only fairly sure about. */
  fillSuggested: boolean;
  attachResume: boolean;
  highlightFields: boolean;
  autoFillSavedAnswers: boolean;
}

/** A named set of values used instead of the profile's for one kind of role. */
export interface RolePreset {
  id: string;
  name: string;
  /** Comma-separated in the UI; matched against the job title and company name. */
  keywords: string[];
  designation: string;
  expectedCtc: string;
  noticePeriodDays: string;
  preferredLocations: string[];
  portfolio: string;
  resumeId: string;
}

export interface SavedAnswer {
  id: string;
  question: string;
  answer: string;
  /** Set for answers that only make sense for one employer. */
  company: string;
  updatedAt: number;
}

export interface ResumeMeta {
  id: string;
  label: string;
  fileName: string;
  mimeType: string;
  size: number;
  addedAt: number;
  primary: boolean;
}

export interface AppData {
  profile: Profile;
  settings: Settings;
  presets: RolePreset[];
  answers: SavedAnswer[];
  resumes: ResumeMeta[];
}

// ---------------------------------------------------------------------------
// Page <-> UI

export type FieldKind =
  | 'text'
  | 'textarea'
  | 'richtext'
  | 'select'
  | 'combobox'
  | 'radio'
  | 'checkbox'
  | 'checkboxGroup'
  | 'file'
  | 'unsupported';

/** Plain description of one question on the page. Never holds DOM references. */
export interface FieldDescriptor {
  uid: string;
  kind: FieldKind;
  inputType: string;
  label: string;
  placeholder: string;
  description: string;
  section: string;
  name: string;
  htmlId: string;
  automationId: string;
  autocomplete: string;
  options: string[];
  value: string;
  required: boolean;
  accept: string;
  maxLength: number;
  step: string;
  /** SmartApply put the current value there. */
  filledByUs: boolean;
}

export interface JobContext {
  title: string;
  company: string;
  description: string;
}

export interface FrameScan {
  url: string;
  fields: FieldDescriptor[];
  job: JobContext;
  /** Origins of large embedded frames, so the UI can ask for access to them. */
  childFrameOrigins: string[];
}

/** What to look for when a field offers a fixed list of options. */
export interface OptionTarget {
  /** Acceptable option texts, best first. */
  texts: string[];
  /** What to type into lists that only load matches for a search. */
  search?: string[];
  number?: { value: number; unit: NumberUnit };
}
export type NumberUnit = 'years' | 'months' | 'days' | 'money' | 'plain';

export interface FillInstruction {
  uid: string;
  text: string;
  target?: OptionTarget;
  /** For checkbox groups: tick every option that matches one of these. */
  many?: string[];
  file?: { name: string; type: string; dataUrl: string };
  overwrite: boolean;
}

export interface FillResult {
  uid: string;
  ok: boolean;
  value: string;
  reason: string;
}
