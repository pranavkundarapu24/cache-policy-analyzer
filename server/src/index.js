import { createApp } from './app.js';

const PORT = Number(process.env.PORT) || 5001;
const app = createApp();

app.listen(PORT, () => {
  console.log(`Team 15 CachePolicyAnalyzer API listening on http://localhost:${PORT}`);
});
