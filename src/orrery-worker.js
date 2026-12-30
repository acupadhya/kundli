import { run } from './orrery.js';

onmessage = ({ data: { canvas, length } }) => run(canvas, length, () => postMessage('begun'));
