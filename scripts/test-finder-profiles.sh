#!/bin/bash
# Test 10 student profiles (Part 13)
API="http://localhost:3000/api/courses/finder"

test_profile() {
  local name="$1"; local payload="$2"
  echo "=== $name ==="
  curl -s -X POST "$API" -H "Content-Type: application/json" -d "$payload" --max-time 45 2>/dev/null > /tmp/test-profile.json
  node -e "
const d=JSON.parse(require('fs').readFileSync('/tmp/test-profile.json','utf8'));
if(d.error){console.log('  ERROR:',d.error);process.exit(0)}
const recs=d.recommendations||[];
console.log('  scanned:',d.totalCoursesScanned,'| recs:',recs.length);
const fields=[...new Set(recs.map(r=>r.field))];
const levels=[...new Set(recs.map(r=>r.level))];
console.log('  fields:',fields.join(', '));
console.log('  levels:',levels.join(', '));
const eligCounts=recs.reduce((a,r)=>{a[r.eligibilityStatus]=(a[r.eligibilityStatus]||0)+1;return a},{});
console.log('  eligibility:',JSON.stringify(eligCounts));
// Check for duplicate titles
const titles=recs.map(r=>r.title);
const dupes=titles.filter((t,i)=>titles.indexOf(t)!==i);
console.log('  duplicate titles:',dupes.length===0?'NONE':dupes.join(', '));
recs.slice(0,3).forEach((r,i)=>console.log('    #'+(i+1),'score='+r.score,r.title,'| '+r.field+' | '+r.eligibilityStatus));
" 2>&1
}

test_profile "1. Class 10 student" '{"currentEducation":"10th","stream":"Science","streamSubcategory":"PCM","favoriteSubjects":["Mathematics","Science"],"skills":["Problem Solving"],"interests":["Engineering","Computer Science"],"budget":"under-5L","preferredDuration":"3-4","careerGoals":["Mechanical Engineer"],"mode":"Full-time"}'

test_profile "2. Class 12 PCM student" '{"currentEducation":"12th","stream":"Science","streamSubcategory":"PCM","favoriteSubjects":["Mathematics","Physics","Computer Science"],"skills":["Python","Programming"],"interests":["AI and Advanced Computing"],"topInterests":["AI and Advanced Computing"],"budget":"5-10L","preferredDuration":"3-4","careerGoals":["AI Engineer","Software Engineer"],"mode":"Full-time"}'

test_profile "3. Class 12 PCB student" '{"currentEducation":"12th","stream":"Science","streamSubcategory":"PCB","favoriteSubjects":["Biology","Chemistry","Physics"],"skills":["Analytical Thinking"],"interests":["Healthcare and Biotechnology"],"budget":"10-20L","preferredDuration":"3-4","careerGoals":["Doctor"],"mode":"Full-time"}'

test_profile "4. Commerce student" '{"currentEducation":"12th","stream":"Commerce","streamSubcategory":"With Mathematics","favoriteSubjects":["Accountancy","Economics","Business Studies"],"skills":["Data Analysis","Communication"],"interests":["Finance and Business Technology","Business"],"budget":"5-10L","preferredDuration":"3-4","careerGoals":["Chartered Accountant","Business Analyst"],"mode":"Full-time"}'

test_profile "5. Humanities student" '{"currentEducation":"12th","stream":"Arts/Humanities","streamSubcategory":"Liberal Arts","favoriteSubjects":["History","Political Science","English"],"skills":["Writing","Communication","Creativity"],"interests":["Law","Journalism","Arts & Humanities"],"budget":"under-5L","preferredDuration":"3-4","careerGoals":["Lawyer","Journalist"],"mode":"Full-time"}'

test_profile "6. CS undergraduate" '{"currentEducation":"UG","stream":"Computer Science and IT","favoriteSubjects":["Computer Science","Mathematics","Data Science"],"skills":["Python","Java","Machine Learning","SQL"],"skillLevels":{"Python":"advanced","Java":"intermediate"},"interests":["AI and Advanced Computing","Machine Learning"],"topInterests":["Machine Learning"],"budget":"10-20L","preferredDuration":"1-2","careerGoals":["Data Scientist","ML Engineer"],"mode":"Full-time"}'

test_profile "7. Engineering graduate" '{"currentEducation":"UG","stream":"Engineering","streamSubcategory":"Mechanical","favoriteSubjects":["Mathematics","Physics","Mechanical"],"skills":["Problem Solving","Analytical Thinking","Project Management"],"interests":["Robotics and Engineering","Green Energy and Sustainability"],"budget":"10-20L","preferredDuration":"1-2","careerGoals":["Mechanical Engineer","Research Scientist"],"mode":"Full-time"}'

test_profile "8. Medical graduate" '{"currentEducation":"UG","stream":"Medicine","streamSubcategory":"Medical","favoriteSubjects":["Biology","Chemistry","Anatomy"],"skills":["Research","Analytical Thinking"],"interests":["Healthcare and Biotechnology","Medicine"],"budget":"20L+","preferredDuration":"3-4","careerGoals":["Doctor","Researcher"],"mode":"Full-time"}'

test_profile "9. Postgraduate student" '{"currentEducation":"PG","stream":"Computer Science and IT","favoriteSubjects":["Data Science","Statistics","Mathematics"],"skills":["Machine Learning","Data Analysis","Python"],"interests":["AI and Advanced Computing","Data Science"],"budget":"20L+","preferredDuration":"1-2","careerGoals":["AI Researcher","Data Scientist"],"mode":"Online"}'

test_profile "10. Working professional" '{"currentEducation":"Working","stream":"Commerce","favoriteSubjects":["Economics","Business Studies"],"skills":["Leadership","Financial Analysis","Project Management"],"interests":["Business","Finance and Business Technology"],"budget":"20L+","preferredDuration":"1-2","careerGoals":["Product Manager","Entrepreneur"],"mode":"Online"}'
