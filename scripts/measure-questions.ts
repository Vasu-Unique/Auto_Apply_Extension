import { readFileSync } from 'node:fs';
import { buildPlan } from '../src/matching/planner';
import { SEED_PROFILE, DEFAULT_SETTINGS } from '../src/core/profile';
const q = JSON.parse(readFileSync('/tmp/q.json','utf8'));
const p = structuredClone(SEED_PROFILE);
Object.assign(p.personal,{email:'a@b.co',phone:'9000000000',phoneCountryCode:'+91',postalCode:'638301',gender:'Male',nationality:'Indian',dateOfBirth:'2002-01-05',address:'1 Test St'});
Object.assign(p.compensation,{currentCtc:'450000',expectedCtc:'700000',noticePeriodDays:'30'});
Object.assign(p.preferences,{preferredLocations:['Bengaluru'],workAuthCountries:['India'],needsSponsorship:'yes',openToRelocate:'yes',availableFrom:'2027-02-01'});
p.experience=[{id:'1',company:'Acme',title:'UI/UX Designer',location:'Erode',startDate:'2023-06',endDate:'',current:true,responsibilities:'Design'}];
const kind=(t:string,o:any[])=>t==='textarea'?'textarea':t==='input_file'?'file':t.startsWith('multi')?'select':'text';
const fields=q.map((x:any,i:number)=>({frameId:i,field:{uid:'f',kind:kind(x.type,x.options),inputType:'text',label:x.label,placeholder:'',description:'',section:'',name:'question_'+i,htmlId:'',automationId:'',autocomplete:'',options:x.options,value:'',required:x.required,accept:'',maxLength:0,step:'',filledByUs:false}}));
const only=process.argv[2];
const plan=fields.flatMap((f:any)=>buildPlan({fields:[f],data:{profile:p,settings:DEFAULT_SETTINGS,presets:[],answers:[],resumes:[]},preset:null,job:{title:'Product Designer',company:'X',description:''},resumeId:null}));
const c:any={};
for(const i of plan){c[i.status]=(c[i.status]??0)+1; if(only.split(',').includes(i.status)) console.log(i.status.slice(0,5),'|',i.source||i.intent||'-','|',i.field.label.replace(/\s+/g,' ').slice(0,170),'=>',i.value.slice(0,40),'|',i.note.slice(0,50));}
console.log(c);
