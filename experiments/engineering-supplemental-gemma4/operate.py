#!/usr/bin/env python3
"""Separately frozen Gemma4-family addendum; reuse native controls and cleanup."""
import importlib.util,pathlib,subprocess
ROOT=pathlib.Path(__file__).resolve().parents[2]
def main():
    subprocess.run(['node','scripts/engineering-campaign.mjs','--campaign','experiments/engineering-supplemental-gemma4/campaign.json','--check'],cwd=ROOT,check=True)
    spec=importlib.util.spec_from_file_location('native_controls',ROOT/'experiments/engineering-supplemental-gguf/operate.py')
    native=importlib.util.module_from_spec(spec);spec.loader.exec_module(native)
    native.BASE=pathlib.Path(__file__).resolve().parent
    native.OUT=ROOT/'docs/benchmarks/verification/engineering-supplemental-gemma4-2026-12-17'
    native.main()
if __name__=='__main__':main()
