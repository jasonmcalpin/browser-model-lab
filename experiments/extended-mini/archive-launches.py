#!/usr/bin/env python3
"""Archive completed existing launcher evidence by operator window; never start models."""
import datetime, gzip, hashlib, json, pathlib, argparse
ROOT=pathlib.Path(__file__).resolve().parents[2]
SOURCE=ROOT.parent/'experiments/qwen4-mini/evidence'
parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--evidence-directory',default='docs/benchmarks/verification/extended-mini-2026-12-11');parser.add_argument('--configuration-prefix',default='extended-');parser.add_argument('--scopes',nargs='+',default=['smoke','matrix','smoke-final','matrix-extended']);parser.add_argument('--interrupted-end',help='Explicit archive window end for one confirmed-stopped interrupted scope; does not mark the evaluation complete');options=parser.parse_args()
if options.interrupted_end and len(options.scopes)!=1:raise SystemExit('An interrupted window must select exactly one scope')
BASE=ROOT/options.evidence_directory
for scope in options.scopes:
    directory=BASE/scope
    if not (directory/'operations.json').exists():continue
    operation=json.loads((directory/'operations.json').read_text())
    end_value=operation.get('finishedAt') or options.interrupted_end
    if not end_value:raise SystemExit(f'{scope}: operator still active or unclosed; do not archive a live telemetry stream')
    start=datetime.datetime.fromisoformat(operation['startedAt']);end=datetime.datetime.fromisoformat(end_value)
    destination=directory/'qwen4-launches';destination.mkdir(exist_ok=True)
    rows=[]
    for source in sorted(SOURCE.glob('launch-*.json')):
        try:stamp=datetime.datetime.strptime(source.stem.removeprefix('launch-'),'%Y%m%dT%H%M%S%fZ').replace(tzinfo=datetime.timezone.utc)
        except ValueError:continue
        if not start<=stamp<=end:continue
        launch=json.loads(source.read_text())
        if not launch['config']['configurationId'].startswith(options.configuration_prefix):continue
        target=destination/source.name
        if not target.exists():target.write_bytes(source.read_bytes())
        elif target.read_bytes()!=source.read_bytes():raise RuntimeError('immutable launch evidence differs')
        telemetry=source.with_name(source.name.replace('launch-','telemetry-')).with_suffix('.jsonl')
        if not telemetry.exists():raise RuntimeError('missing existing launcher telemetry')
        raw=telemetry.read_bytes();target=destination/(telemetry.name+'.gz')
        if not target.exists():target.write_bytes(gzip.compress(raw,mtime=0))
        elif gzip.decompress(target.read_bytes())!=raw:raise RuntimeError('immutable launcher telemetry differs')
        rows.append({'launch':source.name,'configurationId':launch['config']['configurationId'],
                     'telemetry':target.name,'uncompressedSha256':hashlib.sha256(raw).hexdigest()})
    (directory/'launcher-evidence-index.json').write_text(json.dumps({'scope':scope,'files':rows,**({'windowEnd':end_value,'interrupted':True} if not operation.get('finishedAt') else {})},indent=2)+'\n')
    print(scope,len(rows),'completed launches archived')
