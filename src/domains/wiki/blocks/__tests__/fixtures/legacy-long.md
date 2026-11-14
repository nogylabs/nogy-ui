# Identity platform architecture

NoGira identity provides secure access across **web**, *mobile*, and `api` clients. See [the runbook](https://example.com/runbook).

## Architecture overview

- Gateway validates organisation policy
- Identity service issues short-lived tokens
  - Nested: refresh tokens rotate on every use
- Audit events publish asynchronously

1. Client starts authorization
2. Gateway evaluates policy
3. Token is issued

> Legacy quote block that must remain a quote.

| Service | Responsibility | Owner |
| --- | --- | --- |
| Identity API | Token lifecycle | Security Platform |
| Policy Engine | Access decisions | Cloud Operations |

```ts
const session = await identity.authorize(request);
```

<figure class="nogira-img-align-center">
  <img
    src="/api/wiki/attachments/att-legacy/download?variant=preview"
    width="640"
    alt="Gateway diagram"
  />
</figure>

---

## Operational readiness

Review token rotation metrics each quarter.
