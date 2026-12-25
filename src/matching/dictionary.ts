export type ProfileKey =
  | 'firstName' | 'middleName' | 'lastName' | 'preferredName' | 'fullName' | 'email' | 'phoneCountryCode' | 'phone'
  | 'address' | 'city' | 'district' | 'state' | 'country' | 'postalCode' | 'location' | 'preferredLocations'
  | 'designation' | 'company' | 'totalExperience' | 'relevantExperience' | 'skills' | 'summary'
  | 'currentCtc' | 'expectedCtc' | 'noticePeriod' | 'availableFrom'
  | 'degree' | 'fieldOfStudy' | 'college' | 'graduationYear' | 'cgpa'
  | 'startDate' | 'endDate' | 'responsibilities' | 'jobLocation'
  | 'portfolio' | 'behance' | 'linkedin' | 'github' | 'dribbble' | 'resumeLink' | 'otherLink'
  | 'dateOfBirth' | 'gender' | 'nationality' | 'languages' | 'certifications' | 'achievements'
  | 'workAuth' | 'sponsorship' | 'relocate' | 'workMode' | 'resume' | 'coverLetterFile';

export interface Rule {
  key: ProfileKey;
  name: string;
  /** Whole label equals one of these after filler words are removed. */
  phrases?: string[];
  /** Label contains this. Written against normalized text. */
  pattern?: RegExp;
  not?: RegExp;
  /** HTML autocomplete tokens, the most reliable signal when a site sets them. */
  autocomplete?: string[];
  /** The pattern stays trustworthy inside a long sentence. */
  sentence?: boolean;
}

const EDUCATION_WORDS = /\b(10th|12th|tenth|twelfth|ssc|hsc|high school|secondary school|school board)\b/;

/** Order matters: on equal scores the earlier rule wins. */
export const RULES: Rule[] = [
  { key: 'fullName', name: 'Full name', phrases: ['name', 'full name', 'legal name', 'complete name', 'name as per aadhaar'],
    pattern: /\b(full|complete|legal|candidate|applicant)( legal)? name\b|\bfirst and last name\b|\bname as per\b/,
    not: /\bif different\b|\b(company|user|file|preferred) ?name\b|\blegal (first|last)\b|\bfirst name\b(?!.*last)/, autocomplete: ['name'] },
  { key: 'firstName', name: 'First name', phrases: ['first name', 'given name', 'forename', 'fname', 'first'],
    pattern: /\b(first|given) names?\b|\bforename\b/, not: /\b(preferred|last|company)\b/, autocomplete: ['given-name'] },
  { key: 'middleName', name: 'Middle name', phrases: ['middle name', 'middle initial'], pattern: /\bmiddle name\b/, autocomplete: ['additional-name'] },
  { key: 'lastName', name: 'Last name', phrases: ['last name', 'surname', 'family name', 'lname', 'last', 'initial'],
    pattern: /\b(last|family) names?\b|\bsurname\b/, not: /\bfirst\b/, autocomplete: ['family-name'] },
  { key: 'preferredName', name: 'Preferred name', phrases: ['nickname'], pattern: /\bpreferred( first| full| last)? name\b|\bname (youd|you|you would) (go by|prefer|like us)\b/, not: /\blast\b/, autocomplete: ['nickname'] },
  { key: 'email', name: 'Email', phrases: ['email', 'email id', 'email address'], pattern: /\bemail\b/,
    not: /\b(receive|subscribe|updates|notify|alerts|may we|consent|alternate|alternative|secondary|email me)\b/, autocomplete: ['email'] },
  { key: 'phoneCountryCode', name: 'Country code', phrases: ['country code', 'dial code', 'isd code', 'country phone code', 'phone country'],
    pattern: /\b(country|dial(ing)?|isd|phone) (phone )?code\b|\bphone country\b/, autocomplete: ['tel-country-code'] },
  { key: 'phone', name: 'Phone', phrases: ['phone', 'mobile', 'contact', 'cell', 'telephone', 'whatsapp'],
    pattern: /\b(phone|mobile|contact|cell|telephone|whatsapp)( phone)? (number|no|num)\b|\b(phone|mobile|telephone)\b/,
    not: /\b(extension|ext|type|device|code|alternate|alternative|secondary|app|apps|country|receive|sms|consent|design|designing)\b/, autocomplete: ['tel', 'tel-national'] },

  { key: 'expectedCtc', name: 'Expected CTC', phrases: ['expected ctc', 'ectc', 'salary', 'compensation'], sentence: true,
    pattern: /\b(expected|desired|expectations?|target|require(d|ments?)?)\b.*\b(ctc|salary|compensation|pay|package|remuneration)\b|\b(ctc|salary|compensation|pay|package|remuneration)\b.*\b(expected|expectations?|requirements?|desired|expect)\b/,
    not: /\b(current|present|last drawn|align|aligned|comfortable|range (for|of) this|okay with)\b/ },
  { key: 'currentCtc', name: 'Current CTC', phrases: ['current ctc', 'cctc', 'present ctc', 'ctc'],
    pattern: /\b(current|present|existing|last drawn)\b.*\b(ctc|salary|compensation|pay|package|remuneration)\b/,
    not: /\b(expected|desired|expectations?|variable|fixed|bonus)\b/ },
  { key: 'noticePeriod', name: 'Notice period', phrases: ['notice period', 'np', 'notice', 'joining time'], sentence: true,
    pattern: /\bnotice period\b|\bhow (soon|early|quickly) (can|could|would) you (be able to )?(join|start)\b|\bdays to join\b/,
    not: /\b(serving|negotiable|buy ?out|last working)\b/ },
  { key: 'availableFrom', name: 'Available from', phrases: ['available from', 'joining date', 'date available', 'availability date', 'start date'],
    pattern: /\b(available|earliest|preferred|desired|possible|expected|tentative) (start|joining)( date)?\b|\bdate of joining\b|\bearliest\b.*\b(start|join)\b|\bwhen (can|could|would) you (be able to |be available to )?(start|join)\b|\bavailable (from|start)\b/, sentence: true },

  { key: 'preferredLocations', name: 'Preferred locations', phrases: ['preferred location', 'preferred locations', 'location preference', 'preferred city'],
    pattern: /\b(preferred|desired)\b.*\b(location|locations|city|cities)\b|\blocation preferences?\b/ },
  { key: 'jobLocation', name: 'Job location', phrases: ['job location', 'work location', 'office location'] },
  { key: 'location', name: 'Location', phrases: ['location', 'current location', 'location city', 'city and state', 'city state', 'city and country', 'current city and state'],
    pattern: /\bcurrent location\b|\blocation city\b|\bwhere (are|do) you (currently )?(based|located|living|live|reside)\b|\b(city|location).*\b(reside|live|based)\b/,
    not: /\b(preferred|office|willing|open|able|authori[sz]ed)\b/ },
  { key: 'city', name: 'City', phrases: ['city', 'town', 'current city', 'city town', 'home city', 'residence city'], pattern: /\b(current|home) city\b/, autocomplete: ['address-level2'] },
  { key: 'district', name: 'District', phrases: ['district'] },
  { key: 'state', name: 'State', phrases: ['state', 'state province', 'province', 'state region', 'region', 'state or province', 'address state', 'state of residence'], pattern: /\bstate( or province)? do you (currently )?(live|reside)\b/, autocomplete: ['address-level1'] },
  { key: 'country', name: 'Country', phrases: ['country', 'country of residence', 'country region', 'current country', 'country of current residence'],
    pattern: /\bcountry (of|you) (current )?(residence|reside|live)\b|\bcountry do you (currently )?(reside|live)\b|\bcountry (in which|where) you (are|currently|live|reside)\b|\bcountry\b.*\b(currently (reside|live|based|located))\b/, not: /\bcode\b/, autocomplete: ['country', 'country-name'] },
  { key: 'postalCode', name: 'Postal code', phrases: ['pin', 'pincode', 'pin code', 'zip', 'zip code', 'postal code', 'postcode'],
    pattern: /\b(pin ?code|zip ?code|postal code|postcode)\b/, autocomplete: ['postal-code'] },
  { key: 'address', name: 'Address', phrases: ['address', 'address line 1', 'street address', 'current address', 'permanent address', 'residential address', 'street', 'mailing address', 'home address'],
    pattern: /\baddress line 1\b|\bstreet address\b|\b(current|residential|home|mailing) address\b/, not: /\b(email|web|line 2)\b/, autocomplete: ['street-address', 'address-line1'] },

  { key: 'relevantExperience', name: 'Relevant experience', phrases: ['relevant experience'], pattern: /\brelevant (work |professional )?(experience|years)\b/, not: /\bdescribe\b/ },
  { key: 'totalExperience', name: 'Total experience', phrases: ['experience', 'total experience', 'work experience', 'years of experience', 'overall experience', 'experience years', 'experience months', 'yoe', 'exp', 'total exp'],
    pattern: /\b(total|overall)\b.*\b(experience|exp)\b|\b(years?|yrs?|months?)( and months?)? of\b.*\bexperience\b|\bexperience in (years?|yrs?|months?)\b|\bexperience (years?|months?)\b|\bhow (many years|much)\b.*\bexperience\b/, sentence: true,
    not: /\b(relevant|describe|at least|minimum|more than)\b/ },
  { key: 'designation', name: 'Designation', phrases: ['designation', 'job title', 'title', 'position', 'role', 'current role', 'current position', 'present designation', 'professional title', 'occupation', 'headline', 'profession', 'role title', 'position title'],
    pattern: /\b(current|present|professional|latest|most recent|existing)\b.*\b(designation|title|role|position|occupation)\b|\b(designation|job title)\b/,
    not: /\b(apply|applying|applied|desired|preferred|salary|ctc|years|company|employer)\b/, autocomplete: ['organization-title'] },
  { key: 'company', name: 'Current company', phrases: ['company', 'employer', 'organization', 'organisation', 'company name', 'employer name', 'org', 'organization name', 'organisation name'],
    pattern: /\b(current|present|latest|most recent|previous|last|existing)( or previous| or most recent)? (company|employer|organi[sz]ation)\b/,
    not: /\b(why|website|size|industry|title|role|designation|ctc|salary)\b/, autocomplete: ['organization'] },
  { key: 'responsibilities', name: 'Responsibilities', phrases: ['responsibilities', 'role description', 'job description', 'roles and responsibilities', 'key responsibilities', 'description', 'job responsibilities'] },
  { key: 'startDate', name: 'Start date', phrases: ['start date', 'from', 'from date', 'start', 'start month', 'start year', 'start date month', 'start date year', 'date started'] },
  { key: 'endDate', name: 'End date', phrases: ['end date', 'to', 'to date', 'end', 'end month', 'end year', 'end date month', 'end date year', 'date ended'] },

  { key: 'fieldOfStudy', name: 'Field of study', phrases: ['field of study', 'major', 'specialization', 'specialisation', 'discipline', 'branch', 'stream', 'course', 'subject'],
    pattern: /\bfield of study\b|\b(degree|education|graduation) (major|speciali[sz]ation|branch)\b|\bspeciali[sz]ation\b/, not: EDUCATION_WORDS },
  { key: 'graduationYear', name: 'Graduation year', phrases: ['graduation year', 'year of passing', 'passing year', 'passout year', 'year of graduation', 'batch', 'year of completion', 'graduation date'],
    pattern: /\b(graduation|passing|pass ?out|passed out|completion) (year|date)\b|\byear of (graduation|passing|completion)\b|\b(when|year)\b.*\bgraduate[ds]?\b/, not: EDUCATION_WORDS },
  { key: 'cgpa', name: 'CGPA', phrases: ['cgpa', 'gpa', 'percentage', 'grade', 'marks', 'cgpa percentage', 'percentage cgpa', 'overall result gpa', 'aggregate'], pattern: /\bc?gpa\b/, not: EDUCATION_WORDS },
  { key: 'degree', name: 'Degree', phrases: ['degree', 'qualification', 'highest qualification', 'education', 'highest education', 'education level', 'degree type', 'course name'],
    pattern: /\b(highest|current)\b.*\b(qualification|degree|education)\b|\blevel of education\b|\beducation(al)? (level|qualification)\b/, not: EDUCATION_WORDS },
  { key: 'college', name: 'College', phrases: ['college', 'university', 'school', 'institute', 'institution', 'college name', 'university name', 'school name', 'institute name', 'college university', 'school or university', 'university college', 'college institute', 'institution name'],
    pattern: /\b(college|university|institute|institution)( name)?\b/, not: new RegExp(`${EDUCATION_WORDS.source}|\\b(email|from which|hear|currently enrolled|student)\\b`) },

  { key: 'portfolio', name: 'Portfolio', phrases: ['portfolio', 'website', 'personal website', 'url', 'portfolio url', 'portfolio link', 'website url', 'portfolio website', 'work samples', 'web site', 'homepage'],
    pattern: /\bportfolio\b|\b(personal|your) (web ?site|site)\b|\blinks? to (your )?(work|design)/, not: /\b(password|passcode|other|describe|tell|project)\b/, autocomplete: ['url'] },
  { key: 'behance', name: 'Behance', phrases: ['behance'], pattern: /\bbehance\b/ },
  { key: 'dribbble', name: 'Dribbble', phrases: ['dribbble'], pattern: /\bdribb+le\b/ },
  { key: 'linkedin', name: 'LinkedIn', phrases: ['linkedin', 'linked in'], pattern: /\blinked ?in\b/, not: /\b(hear|find|found)\b/ },
  { key: 'resumeLink', name: 'Resume link', phrases: ['resume', 'cv', 'resume link', 'cv link', 'resume url', 'drive link'],
    pattern: /\b(resume|cv)\b/, not: /\b(cover letter|linked ?in|portfolio|not (on|listed)|describe|in your (resume|cv))\b/ },
  { key: 'github', name: 'GitHub', phrases: ['github', 'git hub'], pattern: /\bgit ?hub\b/ },
  { key: 'otherLink', name: 'Other link', phrases: ['other website', 'other link', 'other url', 'other links', 'additional link'], pattern: /\bother (web ?sites?|links?|urls?|portfolio)\b/ },

  { key: 'skills', name: 'Skills', phrases: ['skills', 'key skills', 'skill set', 'skillset', 'technical skills', 'primary skills', 'top skills', 'tools', 'core skills', 'skills and tools'],
    pattern: /\b(key|technical|primary|core|top|relevant|professional) skills?\b|\blist\b.*\bskills\b|\btools (do |are )?you (use|know|work with)\b/, not: /\b(ai|years|rate|rating|describe|english|communication|level)\b/ },
  { key: 'summary', name: 'Professional summary', phrases: ['summary', 'professional summary', 'profile summary', 'bio', 'about', 'about me', 'career summary'], pattern: /\b(professional|profile|career) summary\b/ },
  { key: 'languages', name: 'Languages', phrases: ['languages', 'languages known', 'known languages', 'language', 'languages spoken'], pattern: /\blanguages (known|spoken|you speak)\b/, not: /\bprogramming\b/ },
  { key: 'certifications', name: 'Certifications', phrases: ['certifications', 'certification', 'certificates', 'professional certifications', 'licenses and certifications'] },
  { key: 'achievements', name: 'Achievements', phrases: ['achievements', 'awards', 'awards and achievements', 'accomplishments', 'key achievements', 'honors and awards'] },

  { key: 'dateOfBirth', name: 'Date of birth', phrases: ['dob', 'birth date', 'birthday'], pattern: /\bdate of birth\b|\bbirth ?date\b/, autocomplete: ['bday'] },
  { key: 'gender', name: 'Gender', phrases: ['gender', 'sex', 'gender identity'], autocomplete: ['sex'] },
  { key: 'nationality', name: 'Nationality', phrases: ['nationality', 'citizenship', 'country of citizenship'] },

  { key: 'sponsorship', name: 'Visa sponsorship', phrases: ['sponsorship', 'visa sponsorship'], sentence: true, pattern: /\b(require|need|requiring)\b.*\bsponsor(ship)?\b|\b(visa|immigration|employment|work) sponsorship\b/, not: /\bwithout\b.*\bsponsor/ },
  { key: 'workAuth', name: 'Work authorization', phrases: ['work authorization', 'work authorisation'], sentence: true,
    pattern: /\b(authori[sz]ed|eligible|legal right|legally|entitled|permitted|right)\b.*\bwork\b|\bwork (authori[sz]ation|permit|eligibility)\b/,
    not: /\b(require|need|assistance|type|status|expir\w*|which|describe|basis|country of|countries|sponsor\w*)\b/ },
  { key: 'relocate', name: 'Open to relocate', phrases: ['relocation', 'relocate', 'willing to relocate', 'open to relocate'], sentence: true, pattern: /\b(relocat(e|ion|ing))\b/, not: /\b(assistance|support|package|currently (in|based|located))\b/ },
  { key: 'workMode', name: 'Work mode', phrases: ['work mode', 'preferred work mode', 'work type', 'work arrangement', 'workplace type'], pattern: /\bpreferred work (mode|type|arrangement|setup)\b/ },

  { key: 'coverLetterFile', name: 'Cover letter', phrases: ['cover letter'], pattern: /\bcover letter\b/ },
  { key: 'resume', name: 'Resume', phrases: ['resume', 'cv', 'resume cv', 'curriculum vitae'], pattern: /\bresume\b|\bcv\b|\bcurriculum vitae\b/ },
];

export const RULE_BY_KEY = Object.fromEntries(RULES.map((r) => [r.key, r])) as Record<ProfileKey, Rule>;

/** Questions about someone other than the applicant. */
export const OTHER_PERSON =
  /\b(father|fathers|mother|mothers|parent|parents|spouse|husband|wife|guardian|emergency|references?|referees?|referr?er|referrals?|referred|nominee|recruiter|supervisor|managers?|hiring|friend|relatives?|next of kin)\b/;

/** Things that are never part of the profile, or that only the applicant may decide. */
export const NEVER =
  /\b(captcha|otp|verification code|passwords?|username|user name|search|subscribe|newsletter|promo|coupon|aadhaar (number|no)|pan (number|no|card)|passport (number|no)|ssn|social security|bank|ifsc|credit card)\b/;

/** Legal agreements and demographic questions stay with the applicant. */
export const PERSONAL_CHOICE =
  /\b(i agree|i accept|i consent|i confirm|i certify|i acknowledge|i understand|terms|privacy|consent|declaration|hereby|gdpr|data processing|acknowledge|race|ethnicity|ethnic|hispanic|latino|veteran|disability|disabilities|disabled|sexual orientation|transgender|lgbtq\w*|pronouns?|religion|caste|marital|criminal|convicted)\b/;
