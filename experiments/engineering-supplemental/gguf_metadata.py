import struct,json,pathlib
# Read GGUF metadata only; skip vocabulary arrays without decoding them.
def metadata(p):
 with open(p,'rb') as f:
  def number(fmt):return struct.unpack('<'+fmt,f.read(struct.calcsize(fmt)))[0]
  def string():return f.read(number('Q')).decode('utf-8',errors='replace')
  def value(t,keep=True):
   fmt={0:'B',1:'b',2:'H',3:'h',4:'I',5:'i',6:'f',7:'?',10:'Q',11:'q',12:'d'}
   if t in fmt:return number(fmt[t])
   if t==8:return string()
   if t==9:
    subtype,count=number('I'),number('Q')
    if subtype in fmt:f.seek(struct.calcsize(fmt[subtype])*count,1)
    else:
     for _ in range(count):value(subtype,False)
    return {'arrayType':subtype,'count':count}
   raise ValueError(t)
  if f.read(4)!=b'GGUF':raise ValueError('magic')
  version,tensors,fields=number('I'),number('Q'),number('Q');d={'version':version,'tensors':tensors}
  for _ in range(fields):
   key=string();v=value(number('I'))
   if not key.startswith('tokenizer.ggml.') or key.endswith(('bos_token_id','eos_token_id')):d[key]=v
  return d
if __name__=='__main__':
 root=pathlib.Path(__file__).resolve().parents[2];rows=[]
 paths=list((root/'.artifacts/supplemental-models').glob('*.gguf'))
 for p in paths:
  try:rows.append({'path':str(p),'metadata':metadata(p)})
  except Exception as e:rows.append({'path':str(p),'error':str(e)})
 (root/'docs/benchmarks/verification/engineering-supplemental-2026-12-16/gguf-metadata.json').write_text(json.dumps(rows,indent=2)+'\n')
 for r in rows:print(pathlib.Path(r['path']).name,{k:v for k,v in r.get('metadata',{}).items() if k.endswith('context_length') or k in ['general.architecture','general.file_type']},r.get('error',''))
