'use strict';
const assert=require('assert');
const fs=require('fs');
const path=require('path');

const p=path.join(__dirname,'docs','knowledge','knowledge.json');
const raw=fs.readFileSync(p,'utf8');
assert(!raw.includes('vertexaisearch.cloud.google.com'),'knowledge.json must not contain temporary search redirect URLs');

const d=JSON.parse(raw);
assert.strictEqual(d.schema_version,'2.0','Expected schema_version 2.0');
assert(Array.isArray(d.sources)&&d.sources.length>=21,'Expected >= 21 sources');
assert(Array.isArray(d.hardware_profiles)&&d.hardware_profiles.length>=7,'Expected >= 7 hardware_profiles');
assert(Array.isArray(d.rules)&&d.rules.length>=42,'Expected >= 42 rules');

const sids=new Set();
for(const s of d.sources){
 assert(!sids.has(s.id),'Duplicate source id: '+s.id);
 sids.add(s.id);
 assert(s.url&&/^https?:\/\//.test(s.url),'Source must have valid canonical URL: '+s.id);
}

const rids=new Set();
const requiredRuleFields=['id','title','priority','source_ids','epistemic_status','efficacy','required_inputs','applies_when','candidate_operations','evaluation','exceptions','counterexample','fallback'];
for(const r of d.rules){
 assert(!rids.has(r.id),'Duplicate rule id: '+r.id);
 rids.add(r.id);
 for(const f of requiredRuleFields)assert(f in r,'Missing field '+f+' in '+r.id);
 for(const sid of r.source_ids)assert(sids.has(sid),'Unknown source_id '+sid+' in '+r.id);
}

for(const h of d.hardware_profiles){
 assert(h.id&&h.name&&h.caveat,'hardware_profile missing required fields');
 for(const sid of h.source_ids)assert(sids.has(sid),'Unknown source_id '+sid+' in '+h.id);
}

console.log(`knowledge-check passed. (sources=${d.sources.length}, hardware_profiles=${d.hardware_profiles.length}, rules=${d.rules.length})`);
