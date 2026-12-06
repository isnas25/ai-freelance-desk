import { createServer } from 'node:http';
import { PGlite } from '@electric-sql/pglite';
import { AsyncLocalStorage } from 'node:async_hooks';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const configuredPath = process.env.DEMO_DB;
const db = await PGlite.create(configuredPath === ':memory:' ? 'memory://' :
  configuredPath || fileURLToPath(new URL('./project.pgdata', import.meta.url)));
await db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));

const context = new AsyncLocalStorage();
function query(sql, ...args) {
  let position=0;
  return (context.getStore() || db).query(sql.replace(/\?/g, () => '$'+ ++position),args);
}
const run = query;
const get = async (sql, ...args) => (await query(sql,...args)).rows[0];
const all = async (sql, ...args) => (await query(sql,...args)).rows;
const transaction = work => db.transaction(tx => context.run(tx,work));

function requireCondition(condition, message) {
  if (!condition) throw new Error(message);
}

const acceptProposal=(client,proposal)=>run('CALL accept_proposal(?,?)',client,proposal);
const paymentReport=async (from,to)=>(await get('CALL payment_report(?,?,NULL)',from,to)).report;

if (Number((await get('SELECT COUNT(*) AS total FROM client')).total)===0) await transaction(async () => {
  const freelancers=['Anika Perera','Ben Tan','Chitra Rao','Daniel Okafor','Eva Novak','Farah Ahmed','Gavin Lim','Hana Park','Ishan Silva','Jia Chen'];
  const clients=['Asha Studio','Harbour Library','Cedar Medical Logistics','Kite Retail','Orchid Energy','Maple Legal Research','Coral Learning','Nimbus Mobility','Lotus Tourism','Northstar Audio'];
  const countries=['Sri Lanka','Singapore','India','Nigeria','Czechia','Bangladesh','Malaysia','South Korea','Sri Lanka','Taiwan'];
  const skills=['Python','NLP','SQL','Data cleaning','Computer vision','Forecasting','Model evaluation','Data visualisation','Annotation','Prompt design'];
  const services=['Chatbots','Data analytics','Dashboards','Image detection','Forecasting','Document search','Text classification','Data labelling','Recommendations','Speech analysis'];
  const areas=['Generative AI','Data Analytics','Business Intelligence','Computer Vision','Predictive Modelling','Information Retrieval','Natural Language Processing','Data Engineering','Machine Learning','Speech Processing'];
  const titles=['Library enquiries chatbot','Inventory demand study','Clinic delivery dashboard','Shelf image detector','Solar output forecast','Contract search prototype','Learning feedback classifier','Road scene labelling','Tour recommendation engine','Podcast search index','Multilingual helpdesk pilot','Store demand baseline','Regional supply dashboard','Exterior defect classifier','Energy demand simulator','Policy document search'];
  const descriptions=['Answer common borrowing questions with citations.','Identify demand shifts across product groups.','Visualise delivery delays by region.','Detect empty shelf positions in sample photos.','Estimate next-day solar output from weather data.','Rank contracts by relevance to an analyst query.','Group anonymised feedback into teaching themes.','Annotate sample road objects with a quality check.','Suggest attractions using public preference tags.','Index spoken topics in licensed sample audio.','Answer FAQs in Tamil and English.','Compare statistical baselines for seasonal demand.','Publish weekly supply metrics with accessible charts.','Flag defects in sample inspection photographs.','Compare peak demand under alternative assumptions.','Search approved policy documents with citations.'];
  const reviews=['Citations made the chatbot easier to audit.','The demand estimates included clear uncertainty limits.','The team corrected the regional labels quickly.','The model report documented missed detections.','Forecast errors were explained by weather conditions.','The search demo worked on the agreed contract set.','The feedback categories were easy to review.','The annotation guide made edge cases clear.','The recommendations handled sparse interests well.','The audio index was delivered with test clips.'];
  for(let i=1;i<=10;i++){
    await run('INSERT INTO client(name,email,country) VALUES (?,?,?)',clients[i-1],'client'+i+'@example.invalid',countries[(i+1)%10]);
    await run('INSERT INTO freelancer(name,email,country,hourly_rate,experience_years,bio) VALUES (?,?,?,?,?,?)',
      freelancers[i-1],'freelancer'+i+'@example.invalid',countries[i-1],18+3*i,i%7,skills[i-1]+' specialist working on evaluated prototypes.');
    await run('INSERT INTO skill(name) VALUES (?)',skills[i-1]);
    await run('INSERT INTO ai_category(name) VALUES (?)',areas[i-1]);
    await run('INSERT INTO service(name,ai_category) VALUES (?,?)',services[i-1],i);
  }
  for(let i=1;i<=10;i++){
    await run("INSERT INTO freelancer_skill(freelancer,skill,proficiency) VALUES (?,?,'Advanced'),(?,?,'Intermediate')",i,i,i,1+i%10);
    await run('INSERT INTO freelancer_service(freelancer,service) VALUES (?,?),(?,?)',i,i,i,1+(i+1)%10);
  }
  for(let i=1;i<=titles.length;i++){
    const client=1+(i-1)%10, service=1+(i-1)%10, quote=800+100*i;
    const project=(await get("INSERT INTO project(client,service,title,description,budget,deadline) VALUES (?,?,?,?,?,CURRENT_DATE+?::integer) RETURNING id",
      client,service,titles[i-1],descriptions[i-1],quote+200,7+i)).id;
    await run('INSERT INTO project_skill VALUES (?,?),(?,?)',project,service,project,1+service%10);
    const bid=(await get('INSERT INTO proposal(project,freelancer,quote,note) VALUES (?,?,?,?) RETURNING id',
      project,1+(i+1)%10,quote,'Scope: '+descriptions[i-1])).id;
    await run('INSERT INTO proposal(project,freelancer,quote,note) VALUES (?,?,?,?)',
      project,1+(i+3)%10,quote+100,'Includes a milestone review and handover notes.');
    if(i<=12) await acceptProposal(client,bid);
    if(i<=10){
      if(i%2===0) await run("INSERT INTO payment(project,amount,recorded,method) VALUES (?,?,CURRENT_DATE-?::integer,'Card')",project,Math.floor(quote/2),10-i);
      await run("INSERT INTO payment(project,amount,recorded,method) VALUES (?,?,CURRENT_DATE-?::integer,'Bank transfer')",project,
        i<=8 ? quote-(i%2===0?Math.floor(quote/2):0) : Math.floor(quote/4),10-i);
    }
    if(i<=8){
      await run("UPDATE project SET status='Complete' WHERE id=?",project);
      await run("INSERT INTO review(project,direction,rating,comment) VALUES (?,'Client',?,?)",project,3+i%3,reviews[i-1]);
      await run("INSERT INTO review(project,direction,rating,comment) VALUES (?,'Freelancer',?,?)",project,4+i%2,
        ['Requirements were agreed before the first delivery.','The client provided accessible test data.','Feedback was timely and specific.','The scope was clarified after the first review.'][i%4]);
    }
    if(i<=10) await run('INSERT INTO dispute(project,subject,detail,status) VALUES (?,?,?,?)',project,
      ['Milestone clarification','Invoice query','Review request','Scope adjustment','Delivery date query'][i%5],
      'Support case concerning '+titles[i-1]+'.',i<7?'Resolved':'Open');
  }
});

async function snapshot() {
  return {
    clients: await all('SELECT * FROM client'), freelancers: await all('SELECT id,name,freelancer_rating(id)::float AS rating FROM freelancer'),
    services: await all('SELECT * FROM service'), skills: await all('SELECT * FROM skill'),
    projects: await all('SELECT p.*,p.deadline::text AS deadline,s.name AS category,ac.name AS ai_area FROM project p JOIN service s ON s.id=p.service LEFT JOIN ai_category ac ON ac.id=s.ai_category ORDER BY p.id DESC'),
    categories: await all('SELECT * FROM ai_category ORDER BY name'),
    freelancerActivity: await all('SELECT * FROM freelancer_activity ORDER BY name'),
    clientServiceActivity: await all('SELECT * FROM client_service_activity ORDER BY client,service'),
    disputes: await all('SELECT d.*,d.opened_on::text AS opened_on,p.title FROM dispute d JOIN project p ON p.id=d.project ORDER BY d.id DESC'),
    requiredSkills: await all('SELECT ps.project,s.name FROM project_skill ps JOIN skill s ON s.id=ps.skill'),
    proposals: await all('SELECT q.*,f.name,(a.proposal=q.id) AS accepted FROM proposal q JOIN freelancer f ON f.id=q.freelancer LEFT JOIN assignment a ON a.project=q.project ORDER BY q.id DESC'),
    assignments: await all('SELECT a.project,q.freelancer,p.client FROM assignment a JOIN proposal q ON q.id=a.proposal JOIN project p ON p.id=a.project'),
    balances: await all('SELECT *,outstanding_balance(project) AS balance FROM payment_summary'),
    reviews: await all('SELECT * FROM review'),
    summary: await all('SELECT * FROM project_summary ORDER BY id DESC'),
    profiles: await all("SELECT id, (SELECT STRING_AGG(s.name, ', ') FROM freelancer_skill fs JOIN skill s ON s.id=fs.skill WHERE fs.freelancer=f.id) AS skills, (SELECT STRING_AGG(s.name, ', ') FROM freelancer_service fs JOIN service s ON s.id=fs.service WHERE fs.freelancer=f.id) AS services FROM freelancer f"),
  };
}
async function change(data) {
  const id = key => {
    const value = Number(data[key]);
    requireCondition(Number.isSafeInteger(value) && value > 0, 'Choose a valid '+key+'.');
    return value;
  };
  const optional=key=>String(data[key]??'').trim()||null;
  const numeric=key=>optional(key)===null?null:Number(data[key]);
  const content = key => {
    const value = String(data[key] ?? '').trim();
    requireCondition(value.length > 0 && value.length <= 1000, 'Enter '+key+' (up to 1,000 characters).');
    return value;
  };
  switch (data.action) {
    case 'client': return run('INSERT INTO client(name,email,country) VALUES (?,?,?)',content('name'),optional('email'),optional('country'));
    case 'freelancer': return run('INSERT INTO freelancer(name,email,country,hourly_rate,experience_years,bio) VALUES (?,?,?,?,?,?)',content('name'),optional('email'),optional('country'),numeric('hourlyRate'),numeric('experienceYears'),optional('bio'));
    case 'renameClient': return run('UPDATE client SET name=? WHERE id=?',content('name'),id('client'));
    case 'renameFreelancer': return run('UPDATE freelancer SET name=? WHERE id=?',content('name'),id('freelancer'));
    case 'skill': return run('INSERT INTO skill(name) VALUES (?)',content('name'));
    case 'service': return run('INSERT INTO service(name,ai_category) VALUES (?,?)',content('name'),data.aiCategory?id('aiCategory'):null);
    case 'dispute': return run('INSERT INTO dispute(project,subject,detail) VALUES (?,?,?)',id('project'),content('subject'),content('detail'));
    case 'resolveDispute': return run("UPDATE dispute SET status='Resolved' WHERE id=?",id('dispute'));
    case 'addSkill': return run('INSERT INTO freelancer_skill(freelancer,skill,proficiency) VALUES (?,?,?)',id('freelancer'),id('skill'),data.proficiency||'Intermediate');
    case 'addService': return run('INSERT INTO freelancer_service VALUES (?,?)',id('freelancer'),id('service'));
    case 'post': {
      const {id:project} = await get('INSERT INTO project(client,service,title,description,budget,deadline) VALUES (?,?,?,?,?,?) RETURNING id',
        id('client'),id('service'),content('title'),content('description'),id('budget'),data.deadline||null);
      for (const skill of new Set(data.skills || [])) await run('INSERT INTO project_skill VALUES (?,?)',project,Number(skill));
      return;
    }
    case 'propose':
      requireCondition(await get("SELECT id FROM project WHERE id=? AND status='Open'",id('project')), 'This project is closed to proposals.');
      return run('INSERT INTO proposal(project,freelancer,quote,note) VALUES (?,?,?,?)',id('project'),id('freelancer'),id('quote'),content('note'));
    case 'accept': return acceptProposal(id('client'),id('proposal'));
    case 'complete': {
      const result=await run("UPDATE project SET status='Complete' WHERE id=? AND client=? AND status='Assigned'",id('project'),id('client'));
      requireCondition(result.affectedRows, 'Choose an assigned project you own.');
      return;
    }
    case 'pay': {
      const balance=await get('SELECT ps.outstanding FROM payment_summary ps JOIN project p ON p.id=ps.project WHERE p.id=? AND p.client=?',id('project'),id('client'));
      const amount=id('amount');
      requireCondition(balance && amount<=balance.outstanding,'Payment exceeds the outstanding balance or the project is unavailable.');
      return run('INSERT INTO payment(project,amount,method) VALUES (?,?,?)',id('project'),amount,data.method||'Bank transfer');
    }
    case 'review': {
      requireCondition(['Client','Freelancer'].includes(data.direction),'Choose a valid review direction.');
      const row=await get("SELECT p.client,q.freelancer FROM project p JOIN assignment a ON a.project=p.id JOIN proposal q ON q.id=a.proposal WHERE p.id=? AND p.status='Complete'",id('project'));
      requireCondition(row && row[data.direction.toLowerCase()]===id('actor'),'Review requires a completed assignment you participated in.');
      return run('INSERT INTO review(project,direction,rating,comment) VALUES (?,?,?,?)',id('project'),data.direction,id('rating'),content('comment'));
    }
    default: throw new Error('Unknown action.');
  }
}

const html = readFileSync(new URL('./index.html',import.meta.url));
createServer(async (req,res) => {
  const json = (status,body) => {
    res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});
    res.end(JSON.stringify(body));
  };
  try {
    const url=new URL(req.url,'http://localhost');
    if (req.method==='GET' && url.pathname==='/') {
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
      return res.end(html);
    }
    if (req.method==='GET' && url.pathname==='/data') return json(200,await transaction(snapshot));
    if (req.method==='GET' && url.pathname==='/report') {
      const from=url.searchParams.get('from');
      const to=url.searchParams.get('to');
      requireCondition(/^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) && from<=to,'Enter a valid date range.');
      return json(200,await paymentReport(from,to));
    }
    if (req.method==='POST' && url.pathname==='/change') {
      let body='';
      for await (const chunk of req) {
        body += chunk;
        requireCondition(body.length<=16000,'Request is too large.');
      }
      return json(200,await transaction(async ()=>{
        await change(JSON.parse(body));
        return snapshot();
      }));
    }
    return json(404,{error:'Page not found.'});
  } catch(error) {
    return json(400,{error:error.message});
  }
}).listen(Number(process.env.PORT || 8787),'127.0.0.1',()=>console.log('Open http://127.0.0.1:'+(process.env.PORT || 8787)));



