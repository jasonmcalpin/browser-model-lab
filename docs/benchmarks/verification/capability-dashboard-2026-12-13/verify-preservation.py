#!/usr/bin/env python3
"""Compare the dashboard publication to merged main; no model execution or rescoring."""
import hashlib
import json
import pathlib
import subprocess

ROOT = pathlib.Path(__file__).resolve().parents[4]
BASE = 'ba80c341145d04fbb9e5a4ea4e749343b16fd7f3'

def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT)

def digest(data):
    return hashlib.sha256(data).hexdigest()

old = json.loads(git('show', BASE + ':catalog/model-runtime-catalog.json'))
new_bytes = (ROOT / 'catalog/model-runtime-catalog.json').read_bytes()
new = json.loads(new_bytes)
old_profiles = {p['id']: p for p in old['profiles']}
new_profiles = {p['id']: p for p in new['profiles']}
assert len(new_profiles) == len(new['profiles']), 'Duplicate identity'
assert old_profiles.keys() == new_profiles.keys(), 'Profile identities changed'
for identity, profile in old_profiles.items():
    assert profile['currentQualification'] == new_profiles[identity]['currentQualification'], identity
for field in ['declaredModelsWithoutEvidence', 'excludedEvidence', 'activeScorerRevision', 'activeScorerRevisions']:
    assert old[field] == new[field], field + ' changed'
for identity, profile in old_profiles.items():
    for field in ['model', 'execution', 'evaluation', 'declaration']:
        assert profile[field] == new_profiles[identity][field], identity + ': ' + field
baseline_paths = sorted(p for p in git('ls-tree', '-r', '--name-only', BASE, 'docs/benchmarks/runs').decode().splitlines() if p.endswith('.json'))
current_paths = sorted(str(p.relative_to(ROOT)) for p in (ROOT / 'docs/benchmarks/runs').glob('*.json'))
assert baseline_paths == current_paths, 'Raw artifact inventory changed'
raw = hashlib.sha256()
for name in baseline_paths:
    content = (ROOT / name).read_bytes()
    assert content == git('show', BASE + ':' + name), name + ' changed'
    # Explicit byte convention: relative UTF-8 path, NUL, lowercase hex SHA-256; concatenated in path order.
    raw.update(name.encode() + b'\0' + digest(content).encode())
proof = {
    'baselineRevision': BASE,
    'generatorSourceRevision': new['sourceRevision'],
    'catalogSha256': digest(new_bytes),
    'profiles': len(new_profiles),
    'profileIdentitiesUnchanged': True,
    'allCurrentQualificationsUnchanged': True,
    'modelExecutionEvaluationDeclarationsUnchanged': True,
    'declarationsExclusionsAndActiveScorersUnchanged': True,
    'rawArtifacts': len(current_paths),
    'allHistoricalRawBytesUnchanged': True,
    'rawDigestConvention': 'sorted(relative-path UTF-8 + NUL + lowercase hex SHA256(bytes))',
    'rawArtifactsSha256': raw.hexdigest(),
}
print(json.dumps(proof, indent=2))
