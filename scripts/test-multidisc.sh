#!/bin/bash
API="http://localhost:3000/api/courses/finder"
test_profile() {
  local name="$1"; local payload="$2"
  echo "=== $name ==="
  curl -s -X POST "$API" -H "Content-Type: application/json" -d "$payload" --max-time 45 2>/dev/null > /tmp/test-multi.json
  node -e "
const d=JSON.parse(require('fs').readFileSync('/tmp/test-multi.json','utf8'));
if(d.error){console.log('  ERROR:',d.error);process.exit(0)}
const recs=d.recommendations||[];
const paths=d.careerPaths||[];
const fields=[...new Set(recs.map(r=>r.field))];
console.log('  courses:',recs.length,'| fields:',fields.slice(0,4).join(', '));
console.log('  top courses:');
recs.slice(0,3).forEach((r,i)=>console.log('    #'+(i+1),'score='+r.score,r.title,'|',r.field));
console.log('  career paths:');
paths.slice(0,3).forEach((p,i)=>console.log('    #'+(i+1),'rel='+p.relevance,p.career.name,'| specs:',p.specializations.slice(0,2).join(',')||'-'));
" 2>&1
}
test_profile "MBBS student" '{"currentEducation":"UG","stream":"Medicine","academicBackground":"undergraduate","degree":"MBBS","specialization":"General Medicine","favoriteSubjects":["Anatomy","Human Physiology","Pathology"],"skills":["Anatomy","Patient Care","Clinical Research"],"desiredSkills":["Medical AI","Bioinformatics"],"careerFields":["Healthcare & Medicine","Research & Development"],"interests":["Healthcare and Biotechnology"],"budget":"any","preferredDuration":"any","careerGoals":["Doctor","Research Scientist"],"mode":"Full-time"}'
test_profile "B.Com student" '{"currentEducation":"UG","stream":"Commerce","academicBackground":"undergraduate","degree":"B.Com","specialization":"Accounting & Finance","favoriteSubjects":["Accountancy","Economics","Business Studies"],"skills":["Accounting","Financial Analysis","Taxation"],"desiredSkills":["Financial Modelling","FinTech"],"careerFields":["Finance & Banking","Business & Management"],"interests":["Finance and Business Technology","Business"],"budget":"any","preferredDuration":"any","careerGoals":["Chartered Accountant","Financial Analyst"],"mode":"Full-time"}'
test_profile "LLB student" '{"currentEducation":"UG","stream":"Law","academicBackground":"undergraduate","degree":"LLB","specialization":"Corporate Law","favoriteSubjects":["Political Science","English","History"],"skills":["Legal Research","Corporate Law","Legal Drafting"],"desiredSkills":["Cyber Law","Intellectual Property Rights"],"careerFields":["Law & Legal Services","Government & Public Services"],"interests":["Law"],"budget":"any","preferredDuration":"any","careerGoals":["Lawyer","Corporate Lawyer"],"mode":"Full-time"}'
test_profile "B.Tech Mechanical" '{"currentEducation":"UG","stream":"Engineering","academicBackground":"undergraduate","degree":"B.Tech","specialization":"Mechanical","favoriteSubjects":["Mathematics","Physics"],"skills":["AutoCAD","SolidWorks","MATLAB","Mechanical Engineering"],"desiredSkills":["Robotics","Renewable Energy"],"careerFields":["Engineering"],"interests":["Engineering","Robotics and Engineering"],"budget":"any","preferredDuration":"any","careerGoals":["Mechanical Engineer"],"mode":"Full-time"}'
test_profile "BA Psychology" '{"currentEducation":"UG","stream":"Arts/Humanities","academicBackground":"undergraduate","degree":"BA","specialization":"Psychology","favoriteSubjects":["Psychology","Sociology","English"],"skills":["Psychology","Communication","Research"],"desiredSkills":["Counselling","Creative Writing"],"careerFields":["Psychology & Counselling","Media & Communication"],"interests":["Psychology","Arts & Humanities"],"budget":"any","preferredDuration":"any","careerGoals":["Psychologist","Counsellor"],"mode":"Full-time"}'
