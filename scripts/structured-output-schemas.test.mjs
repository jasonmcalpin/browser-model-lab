import test from 'node:test';import assert from 'node:assert/strict';import{readFileSync}from'node:fs';import{createHash}from'node:crypto';import{Ajv2020}from'ajv/dist/2020.js';
const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const selection=read('experiments/structured-output/reference-selection.json');const examples=read('experiments/knowledge-curation/validation/answers.json');
for(const selected of selection.tests)test(selected.id+' public shape admits both correct and incorrect semantic values',()=>{
 const schema=read(selected.schema),validate=new Ajv2020({strict:true,allowUnionTypes:true}).compile(schema);
 assert.equal(createHash('sha256').update(readFileSync(new URL('../'+selected.schema,import.meta.url))).digest('hex'),selected.schemaSha256);
 const example=examples.find(e=>e.id===selected.id);
 for(const answer of [...example.answers,...example.invalid])assert.ok(validate(answer),JSON.stringify(validate.errors));
 const serialized=JSON.stringify(schema);assert.ok(!serialized.includes('"enum"')&&!serialized.includes('"const"')&&!serialized.includes('"default"'));
 assert.ok(!validate({unexpected:'shape'}));
});
