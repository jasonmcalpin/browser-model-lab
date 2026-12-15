import {it,expect} from 'vitest';
import {runtimeDeadline} from './runtimeDeadline.mjs';
const times={totalMs:3600000,idleMs:1200000};
it('preserves legacy output-only deadlines when no input capability is declared',()=>{expect(runtimeDeadline({maxOutputTokens:12288,minimumTokensPerSecond:4,requestAllowanceMs:120000},24576,2048,times,3600000)).toMatchObject({totalMs:632000,preparedInputAllowanceMs:0});});
it('accounts for dense exact input and output while retaining bounded idle and total ceilings',()=>{const cap={maxOutputTokens:31744,minimumTokensPerSecond:4,minimumInputTokensPerSecond:30,requestAllowanceMs:120000};expect(runtimeDeadline(cap,24576,2048,times,3600000)).toMatchObject({totalMs:1451200,preparedInputAllowanceMs:819200,idleMs:1200000});expect(runtimeDeadline(cap,6000,12288,times,3600000).totalMs).toBe(3392000);expect(()=>runtimeDeadline(cap,24576,12288,times,3600000)).toThrow(/exceeds execution policy/);});

import engineeringPrefill from '../../experiments/engineering-lab/runtime-qwen4-prefill-ctx32768.json';
it('uses the declarative engineering prompt-processing allowance while retaining finite idle and total ceilings',()=>{
 expect(runtimeDeadline(engineeringPrefill.capacity,3923,8192,engineeringPrefill.timeouts,3600000)).toMatchObject({preparedInputAllowanceMs:392300,totalMs:2560300,idleMs:900000});
 expect(()=>runtimeDeadline(engineeringPrefill.capacity,24576,12288,engineeringPrefill.timeouts,3600000)).toThrow(/exceeds execution policy/);
});
