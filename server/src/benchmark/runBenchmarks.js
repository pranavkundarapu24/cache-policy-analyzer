import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAllBenchmarks } from './benchmarkRunner.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const report = runAllBenchmarks({
  capacity: 50,
  totalRequests: 20000,
  catalogSize: 1000,
});

console.log('==============================================================');
console.log(' Team 15 — CachePolicyAnalyzer Benchmark Report');
console.log(' Story: CDN Edge Cache Serving Video Thumbnails');
console.log(
  ` Config: capacity=${report.config.capacity}, requests=${report.config.totalRequests}, catalog=${report.config.catalogSize}`
);
console.log('==============================================================\n');

for (const scenario of report.scenarios) {
  console.log(`${scenario.title}`);
  console.log(`Winner: ${scenario.winner} (Expected: ${scenario.expectedWinner})`);
  console.log(
    `Gap vs FIFO: +${scenario.gapVsFifoPercentPoints}% pts | Gap vs runner-up: +${scenario.gapVsRunnerUpPercentPoints}% pts`
  );
  console.table(
    Object.values(scenario.policies).map((p) => ({
      Policy: p.policy,
      Hits: p.hits,
      Misses: p.misses,
      'Hit Rate (%)': p.hitRate,
      Evictions: p.evictionCount,
      'Runtime (ms)': p.elapsedMs,
    }))
  );
  console.log('');
}

const outPath = path.resolve(__dirname, '../../benchmark-results.json');
fs.writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf8');
console.log(`Saved full JSON benchmark report to: ${outPath}\n`);

const tableLines = [
  `| Workload (cap = ${report.config.capacity}) | FIFO Hit Rate | LRU Hit Rate | LFU Hit Rate | Winner & Measured Gap |`,
  '| --- | --- | --- | --- | --- |',
  ...report.scenarios.map((s) => {
    const { FIFO, LRU, LFU } = s.policies;
    const gapText =
      s.gapVsFifoPercentPoints > 0
        ? `+${s.gapVsFifoPercentPoints}% pts vs. FIFO`
        : `+${s.gapVsLowestPercentPoints}% pts vs. ${s.lowestPolicy}`;
    return `| ${s.title} (\`N = ${s.totalRequests.toLocaleString()}\`) | ${FIFO.hitRate}% (${FIFO.hits.toLocaleString()} hits) | ${LRU.hitRate}% (${LRU.hits.toLocaleString()} hits) | ${LFU.hitRate}% (${LFU.hits.toLocaleString()} hits) | **${s.winner}** (${gapText}) |`;
  }),
];
const markdownTable = tableLines.join('\n');

const readmePath = path.resolve(__dirname, '../../../README.md');
if (fs.existsSync(readmePath)) {
  const startMarker = '<!-- BENCHMARK_TABLE_START -->';
  const endMarker = '<!-- BENCHMARK_TABLE_END -->';
  const readmeContent = fs.readFileSync(readmePath, 'utf8');
  const startIdx = readmeContent.indexOf(startMarker);
  const endIdx = readmeContent.indexOf(endMarker);
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    const updated =
      readmeContent.slice(0, startIdx + startMarker.length) +
      '\n' +
      markdownTable +
      '\n' +
      readmeContent.slice(endIdx);
    fs.writeFileSync(readmePath, updated, 'utf8');
    console.log(`Updated benchmark table inside: ${readmePath}\n`);
  }
}

console.log('--- Measured Benchmark Markdown Table ---');
console.log(markdownTable);

