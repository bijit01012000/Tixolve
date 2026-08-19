import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend } from 'k6/metrics';
import { getAccessToken, authHeaders } from './lib/auth.js';

// Chat/RAG path through api-gateway. NOT a throughput test — see
// load-testing/README.md. 1 VU by design: local Ollama serializes generation
// anyway, and the point here is to put realistic data through the RAG
// dashboard panels (embedding latency, retrieval hit rate, escalation rate),
// not to simulate concurrent users.

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';
const ITERATIONS = Number(__ENV.ITERATIONS || 5);
// Generous — a cold Ollama model load alone can take 30s+ on a constrained
// dev machine, on top of token-by-token CPU generation. See the "Known
// issue" note in docs/BUILD_LOG.md Phase 5: a response slower than
// ChatController's 120s SseEmitter timeout currently surfaces as a bare 403
// rather than a clean timeout error. This timeout is set below that ceiling
// so k6 reports it as a clear request timeout instead.
const REQUEST_TIMEOUT = __ENV.REQUEST_TIMEOUT || '115s';

const QUESTIONS = [
  'What is the refund window for a purchase?',
  'How long does it take to process a refund?',
  'Are digital products refundable?',
  'What happens to my refund if I am on a subscription plan?',
];

export const options = {
  scenarios: {
    ai: {
      executor: 'shared-iterations',
      vus: 1,
      iterations: ITERATIONS,
      maxDuration: '30m',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.5'], // generous — this path is expected to be slow/flaky locally, not fast
  },
};

const chatResponseDuration = new Trend('chat_response_duration', true);

export function setup() {
  return { token: getAccessToken() };
}

export default function (data) {
  const headers = authHeaders(data.token);

  let res = http.post(
    `${BASE_URL}/api/chat/conversations`,
    JSON.stringify({ title: `k6 AI load test (iter ${__ITER})` }),
    { headers, tags: { endpoint: 'create_conversation' } },
  );
  check(res, { 'create conversation: 200/201': (r) => r.status === 200 || r.status === 201 });
  if (res.status >= 300) return;

  const conversationId = res.json('id');
  const question = QUESTIONS[__ITER % QUESTIONS.length];

  res = http.post(
    `${BASE_URL}/api/chat/conversations/${conversationId}/messages`,
    JSON.stringify({ content: question }),
    { headers, tags: { endpoint: 'send_message' }, timeout: REQUEST_TIMEOUT },
  );
  check(res, { 'chat response: 200': (r) => r.status === 200 });
  chatResponseDuration.add(res.timings.duration);

  // Deliberate think time — this is meant to look like occasional real usage
  // against a shared local Ollama instance, not a burst.
  sleep(5);
}
