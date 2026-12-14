import {validateStructuredOutput,type JsonRecord,type StructuredOutputRequest} from 'arcanai';
import {key,type TestCard} from './core.mjs';
/** Plans select execution conditions. Existing cards and semantic rules remain authoritative. */
export interface StructuredOutputSelection {
  mode: StructuredOutputRequest['mode'];
  schemas: Record<string,JsonRecord>;
}
export function outputForTest(selection:StructuredOutputSelection|undefined,card:TestCard):StructuredOutputRequest|undefined {
  if(!selection)return undefined;
  const schema=selection.schemas[key(card)];
  if(!schema)throw new Error(`UNSUPPORTED_EVALUATION: missing output schema for ${key(card)}`);
  return validateStructuredOutput({mode:selection.mode,schema});
}
