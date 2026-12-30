import { questions, scenario } from "../harness/benchmark-cases.mjs";

const options = { seed: 521, strategy: "baseline", leg: 0 };
export const scenarios = questions.map(input => scenario(options, input));
scenarios.push(scenario({ ...options, strategy: "low-card" }, questions[0]));
